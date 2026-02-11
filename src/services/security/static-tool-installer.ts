// kilocode_change - new file
import * as path from "path"
import * as os from "os"
import * as fs from "fs/promises"
import { mkdtemp } from "fs/promises"
import { tmpdir } from "os"
import { runCommand, isCommandAvailable } from "./scanners/command-utils"
import { createWriteStream } from "fs"
import { pipeline } from "stream/promises"
import * as https from "https"

export type ToolId = "semgrep" | "gitleaks" | "trivy" | "joern"

export interface ToolInstallResult {
	id: ToolId
	displayName: string
	available: boolean
	installed: boolean
	method?: "package-manager" | "download" | "already"
	error?: string
}

interface ToolDefinition {
	id: ToolId
	displayName: string
	binaryName: string
	windowsBinaryName?: string
	versionArgs?: string[]
	repo: string
	packageManagers: InstallCommand[]
	assetMatchers: AssetMatchers
}

interface InstallCommand {
	manager: string
	command: string
	args: string[]
	system?: boolean
}

interface AssetMatchers {
	platform: Record<string, string[]>
	arch: Record<string, string[]>
}

interface ReleaseAsset {
	name: string
	browser_download_url: string
}

interface ReleaseInfo {
	tag_name: string
	assets: ReleaseAsset[]
}

export interface StaticToolInstallerOptions {
	workspacePath: string
	installDir?: string
	onProgress?: (message: string, progress?: number) => void
	logger?: (level: "info" | "warn" | "error" | "debug", message: string) => void
	downloadTimeoutMs?: number
	releaseTimeoutMs?: number
	allowSystemPackageManagers?: boolean
	installJoern?: boolean
}

export class StaticToolInstaller {
	private readonly workspacePath: string
	private readonly installDir: string
	private readonly binDir: string
	private readonly onProgress?: (message: string, progress?: number) => void
	private readonly logger?: (level: "info" | "warn" | "error" | "debug", message: string) => void
	private readonly downloadTimeoutMs: number
	private readonly releaseTimeoutMs: number
	private readonly allowSystemPackageManagers: boolean
	private readonly installJoern: boolean

	constructor(options: StaticToolInstallerOptions) {
		this.workspacePath = options.workspacePath
		this.installDir = options.installDir ?? path.join(os.homedir(), ".backbrain", "tools")
		this.binDir = path.join(this.installDir, "bin")
		this.onProgress = options.onProgress
		this.logger = options.logger
		this.downloadTimeoutMs = options.downloadTimeoutMs ?? 5 * 60_000
		this.releaseTimeoutMs = options.releaseTimeoutMs ?? 30_000
		this.allowSystemPackageManagers = options.allowSystemPackageManagers ?? false
		this.installJoern = options.installJoern ?? false

		this.ensurePath(this.binDir)
	}

	async ensureTools(): Promise<ToolInstallResult[]> {
		const tools = this.getToolDefinitions()
		await fs.mkdir(this.binDir, { recursive: true })

		const results: ToolInstallResult[] = []
		let index = 0

		for (const tool of tools) {
			index += 1
			const available = await this.isToolAvailable(tool)
			if (available) {
				this.log("debug", `[StaticToolInstaller] ${tool.displayName} already available`)
				results.push({
					id: tool.id,
					displayName: tool.displayName,
					available: true,
					installed: true,
					method: "already",
				})
				continue
			}

			this.reportProgress(`Installing static analysis tools (${index}/${tools.length})...`)
			this.log("info", `[StaticToolInstaller] Installing ${tool.displayName}...`)
			const installResult = await this.installTool(tool)
			results.push(installResult)
		}

		return results
	}

	async getMissingTools(): Promise<ToolDefinition[]> {
		const tools = this.getToolDefinitions()
		const missing: ToolDefinition[] = []
		for (const tool of tools) {
			const available = await this.isToolAvailable(tool)
			if (!available) {
				missing.push(tool)
			}
		}
		return missing
	}

	private async isToolAvailable(tool: ToolDefinition): Promise<boolean> {
		const binaryName = this.getBinaryName(tool)
		const available = await isCommandAvailable(binaryName, tool.versionArgs ?? ["--version"])
		if (available) {
			return true
		}

		const cachedBinary = path.join(this.binDir, binaryName)
		try {
			await fs.access(cachedBinary)
			return true
		} catch {
			return false
		}
	}

	private async installTool(tool: ToolDefinition): Promise<ToolInstallResult> {
		try {
			const packageInstalled = await this.installViaPackageManager(tool)
			if (packageInstalled) {
				return {
					id: tool.id,
					displayName: tool.displayName,
					available: true,
					installed: true,
					method: "package-manager",
				}
			}

			const downloaded = await this.installViaDownload(tool)
			if (downloaded) {
				return {
					id: tool.id,
					displayName: tool.displayName,
					available: true,
					installed: true,
					method: "download",
				}
			}

			return {
				id: tool.id,
				displayName: tool.displayName,
				available: false,
				installed: false,
				error: "Installation failed",
			}
		} catch (error) {
			this.log(
				"error",
				`[StaticToolInstaller] ${tool.displayName} install failed: ${error instanceof Error ? error.message : String(error)}`,
			)
			return {
				id: tool.id,
				displayName: tool.displayName,
				available: false,
				installed: false,
				error: error instanceof Error ? error.message : String(error),
			}
		}
	}

	private async installViaPackageManager(tool: ToolDefinition): Promise<boolean> {
		for (const command of tool.packageManagers) {
			if (command.system && !this.allowSystemPackageManagers) {
				this.log("debug", `[StaticToolInstaller] Skipping system package manager ${command.manager} (disabled)`)
				continue
			}
			const available = await isCommandAvailable(command.command, ["--version"])
			if (!available) {
				continue
			}

			try {
				this.reportProgress("Installing static analysis tools...")
				this.log("info", `[StaticToolInstaller] Installing ${tool.displayName} via ${command.manager}...`)
				const result = await runCommand(command.command, command.args, {
					cwd: this.workspacePath,
					timeoutMs: 5 * 60_000,
				})
				if (result.exitCode === 0) {
					const toolAvailable = await this.isToolAvailable(tool)
					if (toolAvailable) {
						this.log("info", `[StaticToolInstaller] ${tool.displayName} installed via ${command.manager}`)
						return true
					}
				} else {
					this.log(
						"warn",
						`[StaticToolInstaller] ${tool.displayName} install via ${command.manager} failed (exit ${result.exitCode}): ${result.stderr?.trim() || "no stderr"}`,
					)
				}
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error)
				this.log(
					"warn",
					`[StaticToolInstaller] ${tool.displayName} install via ${command.manager} failed: ${message}`,
				)
			}
		}

		return false
	}

	private async installViaDownload(tool: ToolDefinition): Promise<boolean> {
		this.reportProgress("Downloading static analysis tools...")
		this.log("info", `[StaticToolInstaller] Downloading ${tool.displayName} release...`)
		const release = await this.fetchLatestRelease(tool.repo)
		const asset = this.selectAsset(release, tool.assetMatchers)
		if (!asset) {
			this.log("warn", `[StaticToolInstaller] No compatible release asset found for ${tool.displayName}`)
			return false
		}

		const tempRoot = await mkdtemp(path.join(tmpdir(), `${tool.id}-`))
		const archivePath = path.join(tempRoot, asset.name)
		await this.downloadFile(asset.browser_download_url, archivePath)

		const extractDir = path.join(tempRoot, "extract")
		await fs.mkdir(extractDir, { recursive: true })
		await this.extractArchive(archivePath, extractDir)

		const binaryName = this.getBinaryName(tool)
		const binaryPath = await this.findBinary(extractDir, binaryName)
		if (!binaryPath) {
			this.log("warn", `[StaticToolInstaller] Could not locate ${binaryName} in ${asset.name}`)
			return false
		}

		const destination = path.join(this.binDir, binaryName)
		await fs.copyFile(binaryPath, destination)
		if (process.platform !== "win32") {
			await fs.chmod(destination, 0o755)
		}

		await fs.rm(tempRoot, { recursive: true, force: true })

		return await this.isToolAvailable(tool)
	}

	private async fetchLatestRelease(repo: string): Promise<ReleaseInfo> {
		const url = `https://api.github.com/repos/${repo}/releases/latest`
		const response = await this.fetchJson(url)
		return response as ReleaseInfo
	}

	private selectAsset(release: ReleaseInfo, matchers: AssetMatchers): ReleaseAsset | undefined {
		const platform = process.platform
		const arch = process.arch

		const platformMatchers = matchers.platform[platform] ?? []
		const archMatchers = matchers.arch[arch] ?? []

		const candidates = release.assets.filter((asset) => {
			const name = asset.name.toLowerCase()
			const platformMatch = platformMatchers.some((match) => name.includes(match))
			const archMatch = archMatchers.some((match) => name.includes(match))
			return platformMatch && archMatch
		})

		const preferred = this.pickPreferredArchive(candidates)
		if (preferred) {
			return preferred
		}

		if (candidates.length > 0) {
			return candidates[0]
		}

		return release.assets.find((asset) => asset.name.toLowerCase().endsWith(".zip"))
	}

	private pickPreferredArchive(candidates: ReleaseAsset[]): ReleaseAsset | undefined {
		const extensions = [".tar.gz", ".tgz", ".zip"]
		for (const ext of extensions) {
			const match = candidates.find((asset) => asset.name.toLowerCase().endsWith(ext))
			if (match) {
				return match
			}
		}
		return undefined
	}

	private async downloadFile(url: string, destination: string): Promise<void> {
		await new Promise<void>((resolve, reject) => {
			const request = https.get(
				url,
				{
					headers: {
						"User-Agent": "kilo-code",
						Accept: "application/octet-stream",
					},
				},
				(response) => {
					if (
						response.statusCode &&
						response.statusCode >= 300 &&
						response.statusCode < 400 &&
						response.headers.location
					) {
						this.downloadFile(response.headers.location, destination).then(resolve).catch(reject)
						return
					}

					if (response.statusCode !== 200) {
						reject(new Error(`Download failed with status ${response.statusCode}`))
						return
					}

					const totalBytes = Number(response.headers["content-length"] ?? 0)
					let downloadedBytes = 0
					let lastReportedPercent = -1

					if (totalBytes > 0) {
						this.reportProgress("Downloading security tools...", 0)
					} else {
						this.reportProgress("Downloading security tools...")
					}

					response.on("data", (chunk: Buffer) => {
						downloadedBytes += chunk.length
						if (totalBytes > 0) {
							const percent = Math.min(100, Math.floor((downloadedBytes / totalBytes) * 100))
							if (percent !== lastReportedPercent && percent % 2 === 0) {
								lastReportedPercent = percent
								this.reportProgress("Downloading security tools...", percent)
							}
						}
					})

					const fileStream = createWriteStream(destination)
					pipeline(response, fileStream)
						.then(() => resolve())
						.catch(reject)
				},
			)

			request.setTimeout(this.downloadTimeoutMs, () => {
				request.destroy(new Error(`Download timed out after ${this.downloadTimeoutMs}ms`))
			})

			request.on("error", reject)
		})
	}

	private async extractArchive(archivePath: string, destination: string): Promise<void> {
		if (archivePath.endsWith(".zip")) {
			if (process.platform === "win32") {
				await runCommand(
					"powershell",
					["-Command", `Expand-Archive -Path "${archivePath}" -DestinationPath "${destination}" -Force`],
					{
						cwd: this.workspacePath,
						timeoutMs: 2 * 60_000,
					},
				)
				return
			}

			await runCommand("unzip", ["-o", archivePath, "-d", destination], {
				cwd: this.workspacePath,
				timeoutMs: 2 * 60_000,
			})
			return
		}

		if (archivePath.endsWith(".tar.gz") || archivePath.endsWith(".tgz")) {
			await runCommand("tar", ["-xzf", archivePath, "-C", destination], {
				cwd: this.workspacePath,
				timeoutMs: 2 * 60_000,
			})
		}
	}

	private async findBinary(rootDir: string, binaryName: string): Promise<string | undefined> {
		const entries = await fs.readdir(rootDir, { withFileTypes: true })
		for (const entry of entries) {
			const entryPath = path.join(rootDir, entry.name)
			if (entry.isDirectory()) {
				const found = await this.findBinary(entryPath, binaryName)
				if (found) {
					return found
				}
			} else if (entry.isFile()) {
				if (entry.name === binaryName) {
					return entryPath
				}
			}
		}
		return undefined
	}

	private async fetchJson(url: string): Promise<unknown> {
		return new Promise((resolve, reject) => {
			const request = https.get(
				url,
				{
					headers: {
						"User-Agent": "kilo-code",
						Accept: "application/vnd.github+json",
					},
				},
				(response) => {
					if (
						response.statusCode &&
						response.statusCode >= 300 &&
						response.statusCode < 400 &&
						response.headers.location
					) {
						this.fetchJson(response.headers.location).then(resolve).catch(reject)
						return
					}

					if (response.statusCode !== 200) {
						reject(new Error(`GitHub API request failed: ${response.statusCode}`))
						return
					}

					let data = ""
					response.on("data", (chunk) => {
						data += chunk
					})
					response.on("end", () => {
						try {
							resolve(JSON.parse(data))
						} catch (error) {
							reject(error)
						}
					})
				},
			)

			request.setTimeout(this.releaseTimeoutMs, () => {
				request.destroy(new Error(`Release request timed out after ${this.releaseTimeoutMs}ms`))
			})

			request.on("error", reject)
		})
	}

	private getBinaryName(tool: ToolDefinition): string {
		if (process.platform === "win32" && tool.windowsBinaryName) {
			return tool.windowsBinaryName
		}
		return tool.binaryName
	}

	private getToolDefinitions(): ToolDefinition[] {
		const tools: ToolDefinition[] = [
			{
				id: "semgrep",
				displayName: "Semgrep",
				binaryName: "semgrep",
				windowsBinaryName: "semgrep.exe",
				versionArgs: ["--version"],
				repo: "semgrep/semgrep",
				packageManagers: this.buildPackageManagers("semgrep"),
				assetMatchers: this.buildAssetMatchers(),
			},
			{
				id: "gitleaks",
				displayName: "Gitleaks",
				binaryName: "gitleaks",
				windowsBinaryName: "gitleaks.exe",
				versionArgs: ["version"],
				repo: "gitleaks/gitleaks",
				packageManagers: this.buildPackageManagers("gitleaks"),
				assetMatchers: this.buildAssetMatchers(),
			},
			{
				id: "trivy",
				displayName: "Trivy",
				binaryName: "trivy",
				windowsBinaryName: "trivy.exe",
				versionArgs: ["--version"],
				repo: "aquasecurity/trivy",
				packageManagers: this.buildPackageManagers("trivy"),
				assetMatchers: this.buildAssetMatchers(),
			},
		]

		if (this.installJoern) {
			tools.push({
				id: "joern",
				displayName: "Joern",
				binaryName: "joern",
				windowsBinaryName: "joern.bat",
				versionArgs: ["--version"],
				repo: "joernio/joern",
				packageManagers: this.buildPackageManagers("joern"),
				assetMatchers: this.buildAssetMatchers(),
			})
		}

		return tools
	}

	private buildAssetMatchers(): AssetMatchers {
		return {
			platform: {
				darwin: ["darwin", "macos", "osx"],
				linux: ["linux", "ubuntu", "debian", "alpine", "gnu"],
				win32: ["windows", "win"],
			},
			arch: {
				x64: ["x64", "amd64", "x86_64", "64bit", "64-bit"],
				arm64: ["arm64", "aarch64"],
			},
		}
	}

	private buildPackageManagers(tool: ToolId): InstallCommand[] {
		const managers: InstallCommand[] = []

		if (tool === "semgrep") {
			managers.push({ manager: "pipx", command: "pipx", args: ["install", "semgrep"] })
			managers.push({ manager: "pip", command: "pip", args: ["install", "--user", "semgrep"] })
		}

		switch (process.platform) {
			case "darwin":
				managers.push({ manager: "brew", command: "brew", args: ["install", tool], system: true })
				break
			case "linux":
				managers.push({ manager: "apt-get", command: "apt-get", args: ["install", "-y", tool], system: true })
				managers.push({ manager: "apt", command: "apt", args: ["install", "-y", tool], system: true })
				managers.push({ manager: "dnf", command: "dnf", args: ["install", "-y", tool], system: true })
				managers.push({ manager: "yum", command: "yum", args: ["install", "-y", tool], system: true })
				managers.push({ manager: "pacman", command: "pacman", args: ["-S", "--noconfirm", tool], system: true })
				managers.push({ manager: "apk", command: "apk", args: ["add", tool], system: true })
				break
			case "win32":
				managers.push({
					manager: "winget",
					command: "winget",
					args: ["install", "--id", this.resolveWingetId(tool), "-e"],
					system: true,
				})
				managers.push({ manager: "choco", command: "choco", args: ["install", tool, "-y"], system: true })
				managers.push({ manager: "scoop", command: "scoop", args: ["install", tool], system: true })
				break
		}

		return managers
	}

	private resolveWingetId(tool: ToolId): string {
		switch (tool) {
			case "gitleaks":
				return "Gitleaks.Gitleaks"
			case "trivy":
				return "AquaSecurity.Trivy"
			case "semgrep":
				return "Semgrep.Semgrep"
			case "joern":
				return "joern.joern"
			default:
				return tool
		}
	}

	private ensurePath(directory: string): void {
		const key = process.platform === "win32" ? "Path" : "PATH"
		const current = process.env[key] ?? ""
		const segments = current.split(path.delimiter).filter(Boolean)
		if (!segments.includes(directory)) {
			process.env[key] = [directory, ...segments].join(path.delimiter)
		}
	}

	private reportProgress(message: string, progress?: number): void {
		if (this.onProgress) {
			this.onProgress(message, progress)
		}
	}

	private log(level: "info" | "warn" | "error" | "debug", message: string): void {
		if (this.logger) {
			this.logger(level, message)
			return
		}

		switch (level) {
			case "error":
				console.error(message)
				break
			case "warn":
				console.warn(message)
				break
			default:
				console.log(message)
				break
		}
	}
}
