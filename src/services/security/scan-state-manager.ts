// kilocode_change - new file

/**
 * Scan State Manager
 *
 * Manages security scan state for incremental scanning using git plumbing commands.
 * Tracks file changes via git hash-object to enable fast incremental scans.
 */

import * as path from "path"
import { promises as fs } from "fs"
import { exec } from "child_process"
import { promisify } from "util"
import type { ScanState, ScanScope, SecurityIssue, ProductProfile } from "./types"

const execAsync = promisify(exec)

/**
 * ScanStateManager - Tracks file changes and scan state for incremental security scanning
 */
export class ScanStateManager {
	private workspacePath: string
	private stateFilePath: string
	private legacyStateFilePath: string

	constructor(workspacePath: string) {
		this.workspacePath = workspacePath
		this.stateFilePath = path.join(workspacePath, ".backbrain", "scan-state.json")
		this.legacyStateFilePath = path.join(workspacePath, ".kiro", "security", "scan-state.json")
	}

	/**
	 * Loads scan state from disk
	 * @returns The loaded scan state or a new empty state if file doesn't exist
	 */
	async load(): Promise<ScanState> {
		try {
			const resolvedPath = await this.resolveStateFilePath()
			await fs.access(resolvedPath)
			const content = await fs.readFile(resolvedPath, "utf8")
			const data = JSON.parse(content)

			// Convert fileHashes from object to Map
			const fileHashes = new Map<string, string>(this.getSafeEntries(data.fileHashes))

			// Convert findings from object to Map
			const findings = new Map<string, SecurityIssue[]>()
			if (data.findings) {
				for (const [file, issues] of this.getSafeEntries(data.findings)) {
					findings.set(file, issues as SecurityIssue[])
				}
			}

			return {
				lastScanTimestamp: data.lastScanTimestamp || 0,
				fileHashes,
				findings,
				productProfile: data.productProfile,
			}
		} catch (error) {
			// File doesn't exist or is invalid, return empty state
			return {
				lastScanTimestamp: 0,
				fileHashes: new Map(),
				findings: new Map(),
			}
		}
	}

	private getSafeEntries(value: unknown): Array<[string, any]> {
		if (!value || typeof value !== "object") {
			return []
		}

		return Object.entries(value as Record<string, any>).filter(
			([key]) => key !== "__proto__" && key !== "constructor" && key !== "prototype",
		)
	}

	/**
	 * Saves scan state to disk
	 * @param state The scan state to save
	 */
	async save(state: ScanState): Promise<void> {
		try {
			// Ensure directory exists
			const dir = path.dirname(this.stateFilePath)
			await fs.mkdir(dir, { recursive: true })

			// Convert Maps to objects for JSON serialization
			const fileHashesObject: Record<string, string> = Object.create(null)
			for (const [file, hash] of state.fileHashes) {
				fileHashesObject[file] = hash
			}

			const findingsObject: Record<string, SecurityIssue[]> = Object.create(null)
			for (const [file, issues] of state.findings) {
				findingsObject[file] = issues
			}

			const data = {
				lastScanTimestamp: state.lastScanTimestamp,
				fileHashes: fileHashesObject,
				findings: findingsObject,
				productProfile: state.productProfile,
			}

			await fs.writeFile(this.stateFilePath, JSON.stringify(data, null, 2), "utf8")
		} catch (error) {
			console.error("Error saving scan state:", error)
			throw new Error(`Failed to save scan state: ${error instanceof Error ? error.message : String(error)}`)
		}
	}

	private async resolveStateFilePath(): Promise<string> {
		const primaryExists = await this.fileExists(this.stateFilePath)
		if (primaryExists) {
			return this.stateFilePath
		}

		const legacyExists = await this.fileExists(this.legacyStateFilePath)
		if (legacyExists) {
			return this.legacyStateFilePath
		}

		return this.stateFilePath
	}

	private async fileExists(filePath: string): Promise<boolean> {
		try {
			await fs.access(filePath)
			return true
		} catch (error) {
			if (error instanceof Error && "code" in error && (error as NodeJS.ErrnoException).code === "ENOENT") {
				return false
			}
			console.warn(`[ScanStateManager] Could not access ${filePath}:`, error)
			return false
		}
	}

	/**
	 * Computes the scan scope by detecting file changes
	 * @param fullScan If true, scans all files regardless of changes
	 * @returns The scan scope with lists of changed, new, deleted, and impacted files
	 */
	async computeScanScope(fullScan: boolean): Promise<ScanScope> {
		if (fullScan) {
			// Full scan: get all files in workspace
			const allFiles = await this.getAllFiles()
			return {
				changedFiles: [],
				newFiles: allFiles,
				deletedFiles: [],
				impactedFiles: [],
			}
		}

		// Incremental scan: detect changes
		const state = await this.load()
		const currentFiles = await this.getAllFiles()
		const previousFiles = new Set(state.fileHashes.keys())

		const changedFiles: string[] = []
		const newFiles: string[] = []
		const deletedFiles: string[] = []

		// Check for new and changed files
		for (const file of currentFiles) {
			const currentHash = await this.getFileHash(file)

			if (!previousFiles.has(file)) {
				// New file
				newFiles.push(file)
			} else {
				const previousHash = state.fileHashes.get(file)
				if (currentHash !== previousHash) {
					// Changed file
					changedFiles.push(file)
				}
			}
		}

		// Check for deleted files
		const currentFileSet = new Set(currentFiles)
		for (const file of previousFiles) {
			if (!currentFileSet.has(file)) {
				deletedFiles.push(file)
			}
		}

		// Compute impacted files (files that import changed/new files)
		const modifiedFiles = [...changedFiles, ...newFiles]
		const impactedFiles = await this.getImpactedFiles(modifiedFiles, currentFiles)

		return {
			changedFiles,
			newFiles,
			deletedFiles,
			impactedFiles,
		}
	}

	/**
	 * Gets the git hash for a file using git hash-object
	 * @param filePath The file path relative to workspace root
	 * @returns The git hash of the file
	 */
	async getFileHash(filePath: string): Promise<string> {
		try {
			const absolutePath = path.join(this.workspacePath, filePath)

			// Use git hash-object to compute hash without committing
			const { stdout } = await execAsync(`git hash-object "${absolutePath}"`, {
				cwd: this.workspacePath,
			})

			return stdout.trim()
		} catch (error) {
			// If git hash-object fails, fall back to file content hash
			return this.computeContentHash(filePath)
		}
	}

	/**
	 * Gets all scannable files in the workspace
	 * @returns Array of file paths relative to workspace root
	 */
	private async getAllFiles(): Promise<string[]> {
		const files: string[] = []
		const excludePatterns = [
			"node_modules",
			".git",
			".backbrain",
			".kiro",
			".ralphy",
			"dist",
			"build",
			"out",
			"coverage",
			".turbo",
			".next",
			".vscode",
		]

		const scanExtensions = [
			".ts",
			".tsx",
			".js",
			".jsx",
			".py",
			".go",
			".rs",
			".java",
			".c",
			".cpp",
			".h",
			".hpp",
			".cs",
			".rb",
			".php",
			".swift",
			".kt",
			".scala",
			".tf",
			".hcl",
			".json",
			".yaml",
			".yml",
			".toml",
			".env",
			".config",
		]

		await this.scanDirectory("", files, excludePatterns, scanExtensions)
		return files
	}

	/**
	 * Recursively scans a directory for files
	 */
	private async scanDirectory(
		relativePath: string,
		files: string[],
		excludePatterns: string[],
		scanExtensions: string[],
	): Promise<void> {
		const absolutePath = path.join(this.workspacePath, relativePath)

		try {
			const entries = await fs.readdir(absolutePath, { withFileTypes: true })

			for (const entry of entries) {
				const entryRelativePath = path.join(relativePath, entry.name)

				// Check if excluded
				if (excludePatterns.some((pattern) => entryRelativePath.includes(pattern))) {
					continue
				}

				if (entry.isDirectory()) {
					await this.scanDirectory(entryRelativePath, files, excludePatterns, scanExtensions)
				} else if (entry.isFile()) {
					const ext = path.extname(entry.name).toLowerCase()
					const fileName = entry.name.toLowerCase()
					const isSpecialScanFile =
						fileName === "dockerfile" || fileName === "containerfile" || fileName.endsWith(".dockerfile")

					if (scanExtensions.includes(ext) || entry.name.startsWith(".env") || isSpecialScanFile) {
						files.push(entryRelativePath)
					}
				}
			}
		} catch (error) {
			// Ignore errors for inaccessible directories
			console.warn(`Could not scan directory ${relativePath}:`, error)
		}
	}

	/**
	 * Computes a content-based hash for a file (fallback when git is unavailable)
	 */
	private async computeContentHash(filePath: string): Promise<string> {
		try {
			const absolutePath = path.join(this.workspacePath, filePath)
			const content = await fs.readFile(absolutePath, "utf8")

			// Simple hash function (not cryptographic, just for change detection)
			let hash = 0
			for (let i = 0; i < content.length; i++) {
				const char = content.charCodeAt(i)
				hash = (hash << 5) - hash + char
				hash = hash & hash // Convert to 32-bit integer
			}

			return hash.toString(16)
		} catch (error) {
			console.error(`Error computing content hash for ${filePath}:`, error)
			return "error"
		}
	}

	/**
	 * Gets files that import the modified files (impacted by changes)
	 * @param modifiedFiles Files that were changed or added
	 * @param allFiles All files in the workspace
	 * @returns Files that import the modified files
	 */
	private async getImpactedFiles(modifiedFiles: string[], allFiles: string[]): Promise<string[]> {
		if (modifiedFiles.length === 0) {
			return []
		}

		const impactedFiles = new Set<string>()

		// Build a map of module names to file paths
		const moduleMap = new Map<string, string>()
		for (const file of modifiedFiles) {
			const moduleName = this.getModuleName(file)
			if (moduleName) {
				moduleMap.set(moduleName, file)
			}
		}

		// Check each file for imports of modified files
		for (const file of allFiles) {
			try {
				const absolutePath = path.join(this.workspacePath, file)
				const content = await fs.readFile(absolutePath, "utf8")

				// Check for imports of modified files
				for (const [moduleName, modifiedFile] of moduleMap) {
					if (this.importsModule(content, moduleName, file, modifiedFile)) {
						impactedFiles.add(file)
						break
					}
				}
			} catch (error) {
				// Ignore files that can't be read
			}
		}

		return Array.from(impactedFiles)
	}

	/**
	 * Gets the module name from a file path
	 */
	private getModuleName(filePath: string): string | null {
		// Remove extension and normalize path
		const withoutExt = filePath.replace(/\.(ts|tsx|js|jsx|py|go|rs)$/, "")
		return withoutExt
	}

	/**
	 * Checks if a file imports a specific module
	 */
	private importsModule(content: string, moduleName: string, importerPath: string, importedPath: string): boolean {
		// Calculate relative path from importer to imported
		const importerDir = path.dirname(importerPath)
		const relativePath = path.relative(importerDir, importedPath)
		const relativeModule = relativePath.replace(/\.(ts|tsx|js|jsx|py|go|rs)$/, "")

		// Check for various import patterns
		const patterns = [
			// ES6 imports
			new RegExp(`import\\s+.*?from\\s+['"]${this.escapeRegex(moduleName)}['"]`, "g"),
			new RegExp(`import\\s+.*?from\\s+['"]\\.\\/.*?${this.escapeRegex(path.basename(moduleName))}['"]`, "g"),
			new RegExp(`import\\s+.*?from\\s+['"]${this.escapeRegex(relativeModule)}['"]`, "g"),
			// require()
			new RegExp(`require\\(['"]${this.escapeRegex(moduleName)}['"]\\)`, "g"),
			new RegExp(`require\\(['"]\\.\\/.*?${this.escapeRegex(path.basename(moduleName))}['"]\\)`, "g"),
			// Python imports
			new RegExp(`from\\s+${this.escapeRegex(moduleName.replace(/\//g, "."))}\\s+import`, "g"),
			new RegExp(`import\\s+${this.escapeRegex(moduleName.replace(/\//g, "."))}`, "g"),
		]

		return patterns.some((pattern) => pattern.test(content))
	}

	/**
	 * Escapes special regex characters
	 */
	private escapeRegex(str: string): string {
		return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
	}
}
