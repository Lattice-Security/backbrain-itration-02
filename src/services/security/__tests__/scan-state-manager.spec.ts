// kilocode_change - new file
/**
 * Tests for ScanStateManager
 * **Validates: Requirements US-2.2, US-2.3, US-9.1, US-9.2, US-9.3, US-9.4, US-9.5**
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { promises as fs } from "fs"
import * as path from "path"
import { ScanStateManager } from "../scan-state-manager"
import type { ScanState } from "../types"
import * as fc from "fast-check"

// Mock child_process
vi.mock("child_process", () => ({ exec: vi.fn() }))

// Mock fs promises
vi.mock("fs", () => ({
	promises: {
		access: vi.fn(),
		readFile: vi.fn(),
		writeFile: vi.fn(),
		mkdir: vi.fn(),
		readdir: vi.fn(),
	},
}))

describe("ScanStateManager", () => {
	let manager: ScanStateManager
	const testWorkspace = "/test/workspace"
	const stateFilePath = path.join(testWorkspace, ".backbrain", "scan-state.json")
	const hexaChars = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "a", "b", "c", "d", "e", "f"]
	const hexaString = (minLength: number, maxLength: number) =>
		fc.array(fc.constantFrom(...hexaChars), { minLength, maxLength }).map((chars) => chars.join(""))
	const safeChars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-"
	const safeKey = fc
		.array(fc.constantFrom(...safeChars.split("")), { minLength: 1, maxLength: 50 })
		.map((chars) => chars.join(""))
		.filter((key) => !["__proto__", "constructor", "prototype"].includes(key))

	beforeEach(() => {
		manager = new ScanStateManager(testWorkspace)
		vi.resetAllMocks()
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	describe("File Hash Computation", () => {
		it("should compute file hash using git hash-object", async () => {
			const { exec } = await import("child_process")
			const mockExec = vi.mocked(exec)

			mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
				callback(null, { stdout: "abc123def456\n", stderr: "" })
				return {} as any
			})

			const hash = await manager.getFileHash("src/file1.ts")
			expect(hash).toBe("abc123def456")
		})

		it("should fall back to content hash if git fails", async () => {
			const { exec } = await import("child_process")
			const mockExec = vi.mocked(exec)

			mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
				callback(new Error("Git not available"), null)
				return {} as any
			})

			vi.mocked(fs.readFile).mockResolvedValue("file content")

			const hash = await manager.getFileHash("src/file1.ts")

			expect(hash).toBeTruthy()
			expect(typeof hash).toBe("string")
			expect(hash).not.toBe("error")
		})

		it("should return consistent hash for same file content", async () => {
			const { exec } = await import("child_process")
			const mockExec = vi.mocked(exec)

			mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
				callback(new Error("Git not available"), null)
				return {} as any
			})

			const content = "const x = 42;"
			vi.mocked(fs.readFile).mockResolvedValue(content)

			const hash1 = await manager.getFileHash("src/file1.ts")
			const hash2 = await manager.getFileHash("src/file1.ts")

			expect(hash1).toBe(hash2)
		})

		it("should return different hash for different file content", async () => {
			const { exec } = await import("child_process")
			const mockExec = vi.mocked(exec)

			mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
				callback(new Error("Git not available"), null)
				return {} as any
			})

			vi.mocked(fs.readFile).mockResolvedValueOnce("content1").mockResolvedValueOnce("content2")

			const hash1 = await manager.getFileHash("src/file1.ts")
			const hash2 = await manager.getFileHash("src/file2.ts")

			expect(hash1).not.toBe(hash2)
		})
	})

	describe("State Persistence (load/save)", () => {
		it("should load existing scan state from disk", async () => {
			const mockState = {
				lastScanTimestamp: 1234567890,
				fileHashes: {
					"src/file1.ts": "hash1",
					"src/file2.ts": "hash2",
				},
				findings: {
					"src/file1.ts": [
						{
							id: "issue1",
							severity: "high",
							type: "sql-injection",
							title: "SQL Injection",
							description: "Potential SQL injection",
							file: "src/file1.ts",
							line: 10,
						},
					],
				},
				productProfile: {
					language: "typescript",
					framework: "express",
					features: ["api"],
				},
			}

			vi.mocked(fs.access).mockResolvedValue(undefined)
			vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify(mockState))

			const state = await manager.load()

			expect(state.lastScanTimestamp).toBe(1234567890)
			expect(state.fileHashes.size).toBe(2)
			expect(state.fileHashes.get("src/file1.ts")).toBe("hash1")
			expect(state.findings.size).toBe(1)
			expect(state.findings.get("src/file1.ts")).toHaveLength(1)
			expect(state.productProfile?.language).toBe("typescript")
		})

		it("should return empty state if file does not exist", async () => {
			vi.mocked(fs.access).mockRejectedValue(new Error("File not found"))

			const state = await manager.load()

			expect(state.lastScanTimestamp).toBe(0)
			expect(state.fileHashes.size).toBe(0)
			expect(state.findings.size).toBe(0)
			expect(state.productProfile).toBeUndefined()
		})

		it("should return empty state if file is invalid JSON", async () => {
			vi.mocked(fs.access).mockResolvedValue(undefined)
			vi.mocked(fs.readFile).mockResolvedValue("invalid json")

			const state = await manager.load()

			expect(state.lastScanTimestamp).toBe(0)
			expect(state.fileHashes.size).toBe(0)
			expect(state.findings.size).toBe(0)
		})

		it("should save scan state to disk", async () => {
			const state: ScanState = {
				lastScanTimestamp: Date.now(),
				fileHashes: new Map([
					["src/file1.ts", "hash1"],
					["src/file2.ts", "hash2"],
				]),
				findings: new Map([
					[
						"src/file1.ts",
						[
							{
								id: "issue1",
								severity: "high",
								type: "sql-injection",
								title: "SQL Injection",
								description: "Potential SQL injection",
								file: "src/file1.ts",
								line: 10,
							},
						],
					],
				]),
				productProfile: {
					language: "typescript",
					framework: "express",
					features: ["api"],
				},
			}

			vi.mocked(fs.mkdir).mockResolvedValue(undefined)
			vi.mocked(fs.writeFile).mockResolvedValue(undefined)

			await manager.save(state)

			expect(fs.mkdir).toHaveBeenCalledWith(path.dirname(stateFilePath), { recursive: true })
			expect(fs.writeFile).toHaveBeenCalledWith(
				stateFilePath,
				expect.stringContaining('"lastScanTimestamp"'),
				"utf8",
			)
		})

		it("should throw error if save fails", async () => {
			const state: ScanState = {
				lastScanTimestamp: Date.now(),
				fileHashes: new Map(),
				findings: new Map(),
			}

			vi.mocked(fs.mkdir).mockResolvedValue(undefined)
			vi.mocked(fs.writeFile).mockRejectedValue(new Error("Write failed"))

			await expect(manager.save(state)).rejects.toThrow("Failed to save scan state")
		})

		it("should preserve all state fields when saving", async () => {
			const state: ScanState = {
				lastScanTimestamp: 9876543210,
				fileHashes: new Map([["test.ts", "testhash"]]),
				findings: new Map(),
				productProfile: {
					language: "python",
					features: ["web", "api"],
				},
			}

			let savedContent = ""
			vi.mocked(fs.mkdir).mockResolvedValue(undefined)
			vi.mocked(fs.writeFile).mockImplementation(async (path, data) => {
				savedContent = data as string
			})

			await manager.save(state)

			const parsed = JSON.parse(savedContent)
			expect(parsed.lastScanTimestamp).toBe(9876543210)
			expect(parsed.fileHashes).toHaveProperty("test.ts")
			expect(parsed.productProfile.language).toBe("python")
		})
	})

	describe("Incremental Scan Scope Calculation", () => {
		it("should return all files for full scan", async () => {
			vi.mocked(fs.readdir).mockResolvedValue([
				{ name: "file1.ts", isDirectory: () => false, isFile: () => true } as any,
				{ name: "file2.ts", isDirectory: () => false, isFile: () => true } as any,
			])

			const scope = await manager.computeScanScope(true)

			expect(scope.changedFiles).toEqual([])
			expect(scope.newFiles.length).toBeGreaterThan(0)
			expect(scope.deletedFiles).toEqual([])
			expect(scope.impactedFiles).toEqual([])
		})

		it("should detect new files in incremental scan", async () => {
			// Mock load to return state with no files
			vi.mocked(fs.access).mockResolvedValue(undefined)
			vi.mocked(fs.readFile).mockResolvedValue(
				JSON.stringify({
					lastScanTimestamp: Date.now() - 1000,
					fileHashes: {},
					findings: {},
				}),
			)

			// Mock file system to return one file
			vi.mocked(fs.readdir).mockResolvedValue([
				{ name: "newfile.ts", isDirectory: () => false, isFile: () => true } as any,
			])

			const { exec } = await import("child_process")
			vi.mocked(exec).mockImplementation((cmd: any, options: any, callback: any) => {
				callback(null, { stdout: "newhash\n", stderr: "" })
				return {} as any
			})

			const scope = await manager.computeScanScope(false)

			expect(scope.newFiles).toContain("newfile.ts")
			expect(scope.changedFiles).toEqual([])
			expect(scope.deletedFiles).toEqual([])
		})

		it("should detect deleted files in incremental scan", async () => {
			// Mock load to return state with existing file
			vi.mocked(fs.access).mockResolvedValue(undefined)
			vi.mocked(fs.readFile).mockResolvedValue(
				JSON.stringify({
					lastScanTimestamp: Date.now() - 1000,
					fileHashes: {
						"deleted.ts": "oldhash",
					},
					findings: {},
				}),
			)

			// Mock file system to return no files
			vi.mocked(fs.readdir).mockResolvedValue([])

			const scope = await manager.computeScanScope(false)

			expect(scope.deletedFiles).toContain("deleted.ts")
			expect(scope.newFiles).toEqual([])
			expect(scope.changedFiles).toEqual([])
		})

		it("should detect changed files in incremental scan", async () => {
			// Mock load to return state with existing file
			vi.mocked(fs.access).mockResolvedValue(undefined)
			vi.mocked(fs.readFile).mockResolvedValue(
				JSON.stringify({
					lastScanTimestamp: Date.now() - 1000,
					fileHashes: {
						"changed.ts": "oldhash",
					},
					findings: {},
				}),
			)

			// Mock file system to return the same file
			vi.mocked(fs.readdir).mockResolvedValue([
				{ name: "changed.ts", isDirectory: () => false, isFile: () => true } as any,
			])

			// Mock git to return different hash
			const { exec } = await import("child_process")
			vi.mocked(exec).mockImplementation((cmd: any, options: any, callback: any) => {
				callback(null, { stdout: "newhash\n", stderr: "" })
				return {} as any
			})

			const scope = await manager.computeScanScope(false)

			expect(scope.changedFiles).toContain("changed.ts")
			expect(scope.newFiles).toEqual([])
			expect(scope.deletedFiles).toEqual([])
		})

		it("should not report unchanged files", async () => {
			// Mock load to return state with existing file
			vi.mocked(fs.access).mockResolvedValue(undefined)
			vi.mocked(fs.readFile).mockResolvedValue(
				JSON.stringify({
					lastScanTimestamp: Date.now() - 1000,
					fileHashes: {
						"unchanged.ts": "samehash",
					},
					findings: {},
				}),
			)

			// Mock file system to return the same file
			vi.mocked(fs.readdir).mockResolvedValue([
				{ name: "unchanged.ts", isDirectory: () => false, isFile: () => true } as any,
			])

			// Mock git to return same hash
			const { exec } = await import("child_process")
			vi.mocked(exec).mockImplementation((cmd: any, options: any, callback: any) => {
				callback(null, { stdout: "samehash\n", stderr: "" })
				return {} as any
			})

			const scope = await manager.computeScanScope(false)

			expect(scope.changedFiles).toEqual([])
			expect(scope.newFiles).toEqual([])
			expect(scope.deletedFiles).toEqual([])
		})

		it("should detect impacted files that import changed files", async () => {
			// Mock load to return empty state
			vi.mocked(fs.access).mockRejectedValue(new Error("File not found"))

			// Mock file system to return two files
			vi.mocked(fs.readdir).mockResolvedValue([
				{ name: "module.ts", isDirectory: () => false, isFile: () => true } as any,
				{ name: "importer.ts", isDirectory: () => false, isFile: () => true } as any,
			])

			// Mock file content - importer imports module
			vi.mocked(fs.readFile)
				.mockResolvedValueOnce("export const x = 1") // module.ts
				.mockResolvedValueOnce('import { x } from "./module"') // importer.ts

			const { exec } = await import("child_process")
			vi.mocked(exec).mockImplementation((cmd: any, options: any, callback: any) => {
				callback(null, { stdout: "hash123\n", stderr: "" })
				return {} as any
			})

			const scope = await manager.computeScanScope(false)

			// Both files are new, and importer should be in impactedFiles
			expect(scope.newFiles).toContain("module.ts")
			expect(scope.newFiles).toContain("importer.ts")
			expect(scope.impactedFiles).toContain("importer.ts")
		})
	})

	describe("Change Detection (new, modified, deleted files)", () => {
		it("should handle mixed changes correctly", async () => {
			// Mock load to return state with some files
			vi.mocked(fs.access).mockResolvedValue(undefined)
			vi.mocked(fs.readFile).mockResolvedValue(
				JSON.stringify({
					lastScanTimestamp: Date.now() - 1000,
					fileHashes: {
						"unchanged.ts": "hash1",
						"changed.ts": "hash2",
						"deleted.ts": "hash3",
					},
					findings: {},
				}),
			)

			// Mock file system to return some files
			vi.mocked(fs.readdir).mockResolvedValue([
				{ name: "unchanged.ts", isDirectory: () => false, isFile: () => true } as any,
				{ name: "changed.ts", isDirectory: () => false, isFile: () => true } as any,
				{ name: "new.ts", isDirectory: () => false, isFile: () => true } as any,
			])

			// Mock git to return appropriate hashes
			const { exec } = await import("child_process")
			vi.mocked(exec).mockImplementation((cmd: any, options: any, callback: any) => {
				if (cmd.includes("unchanged.ts")) {
					callback(null, { stdout: "hash1\n", stderr: "" })
				} else if (cmd.includes("changed.ts")) {
					callback(null, { stdout: "newhash2\n", stderr: "" })
				} else if (cmd.includes("new.ts")) {
					callback(null, { stdout: "hash4\n", stderr: "" })
				}
				return {} as any
			})

			const scope = await manager.computeScanScope(false)

			expect(scope.changedFiles).toContain("changed.ts")
			expect(scope.newFiles).toContain("new.ts")
			expect(scope.deletedFiles).toContain("deleted.ts")
			expect(scope.changedFiles).not.toContain("unchanged.ts")
		})

		it("should exclude node_modules and other ignored directories", async () => {
			vi.mocked(fs.readdir)
				.mockResolvedValueOnce([
					{ name: "src", isDirectory: () => true, isFile: () => false } as any,
					{ name: "node_modules", isDirectory: () => true, isFile: () => false } as any,
				])
				.mockResolvedValueOnce([{ name: "file1.ts", isDirectory: () => false, isFile: () => true } as any])
				.mockResolvedValueOnce([])

			const scope = await manager.computeScanScope(true)

			// Should include files from src but not node_modules
			expect(scope.newFiles.some((f) => f.includes("node_modules"))).toBe(false)
		})

		it("should only scan files with supported extensions", async () => {
			vi.mocked(fs.readdir).mockResolvedValue([
				{ name: "code.ts", isDirectory: () => false, isFile: () => true } as any,
				{ name: "image.png", isDirectory: () => false, isFile: () => true } as any,
				{ name: "config.json", isDirectory: () => false, isFile: () => true } as any,
			])

			const scope = await manager.computeScanScope(true)

			expect(scope.newFiles).toContain("code.ts")
			expect(scope.newFiles).toContain("config.json")
			expect(scope.newFiles).not.toContain("image.png")
		})
	})

	describe("Property 1: Incremental Scan Correctness", () => {
		/**
		 * **Validates: Requirements US-9 (Incremental Scanning)**
		 *
		 * Property: For any two consecutive scans, if no files changed between scans,
		 * the scan scope must be empty.
		 *
		 * ∀ scan1, scan2: Scan where scan2.timestamp > scan1.timestamp
		 *   ∧ fileHashes(scan1) = fileHashes(scan2)
		 *   ⇒ scanScope(scan2).changedFiles = ∅
		 *     ∧ scanScope(scan2).newFiles = ∅
		 *     ∧ scanScope(scan2).deletedFiles = ∅
		 */
		it("should return empty scope when no files changed between scans", async () => {
			await fc.assert(
				fc.asyncProperty(
					fc.dictionary(safeKey, hexaString(8, 40)),
					fc.integer({ min: 1000000000, max: 9999999999 }),
					async (fileHashes: Record<string, string>, timestamp: number) => {
						const normalizedFileHashes = Object.fromEntries(
							Object.entries(fileHashes).map(([name, hash]) => [
								name.endsWith(".ts") ? name : `${name}.ts`,
								hash,
							]),
						)

						// Setup: Create a state with some files
						const state = {
							lastScanTimestamp: timestamp,
							fileHashes: normalizedFileHashes,
							findings: {},
						}

						vi.mocked(fs.access).mockResolvedValue(undefined)
						vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify(state))

						// Mock file system to return the same files
						const files = Object.keys(normalizedFileHashes).map((name) => ({
							name,
							isDirectory: () => false,
							isFile: () => true,
						}))
						vi.mocked(fs.readdir).mockResolvedValue(files as any)

						// Mock git to return the same hashes
						const { exec } = await import("child_process")
						vi.mocked(exec).mockImplementation((cmd: any, options: any, callback: any) => {
							const fileName = Object.keys(normalizedFileHashes).find((f) => cmd.includes(f))
							const hash = fileName ? normalizedFileHashes[fileName] : "defaulthash"
							callback(null, { stdout: `${hash}\n`, stderr: "" })
							return {} as any
						})

						const scope = await manager.computeScanScope(false)

						// Property: No changes should result in empty scope
						expect(scope.changedFiles).toEqual([])
						expect(scope.newFiles).toEqual([])
						expect(scope.deletedFiles).toEqual([])
					},
				),
				{ numRuns: 10 },
			)
		})

		it("should detect all new files when starting from empty state", async () => {
			await fc.assert(
				fc.asyncProperty(fc.array(safeKey, { minLength: 1, maxLength: 10 }), async (fileNames: string[]) => {
					// Setup: Empty state
					vi.mocked(fs.access).mockRejectedValue(new Error("File not found"))

					// Mock file system to return files
					const files = fileNames.map((name) => ({
						name: name.endsWith(".ts") ? name : `${name}.ts`,
						isDirectory: () => false,
						isFile: () => true,
					}))
					vi.mocked(fs.readdir).mockResolvedValue(files as any)

					const { exec } = await import("child_process")
					vi.mocked(exec).mockImplementation((cmd: any, options: any, callback: any) => {
						callback(null, { stdout: "newhash\n", stderr: "" })
						return {} as any
					})

					const scope = await manager.computeScanScope(false)

					// Property: All files should be detected as new
					expect(scope.newFiles.length).toBeGreaterThan(0)
					expect(scope.changedFiles).toEqual([])
					expect(scope.deletedFiles).toEqual([])
				}),
				{ numRuns: 10 },
			)
		})
	})

	describe("Property 6: State Persistence", () => {
		/**
		 * **Validates: Requirements US-2 (Security Issue Discovery)**
		 *
		 * Property: Scan state saved to disk must be recoverable and identical.
		 *
		 * ∀ state: ScanState
		 *   save(state) ⇒ load() = state
		 */
		it("should save and load state identically", async () => {
			await fc.assert(
				fc.asyncProperty(
					fc.record({
						lastScanTimestamp: fc.integer({ min: 0, max: 9999999999 }),
						fileHashes: fc.dictionary(safeKey, hexaString(8, 40)),
						findings: fc.dictionary(
							safeKey,
							fc.array(
								fc.record({
									id: safeKey,
									severity: fc.constantFrom("critical", "high", "medium", "low"),
									type: safeKey,
									title: safeKey,
									description: fc.string({ minLength: 1, maxLength: 100 }),
									file: safeKey,
									line: fc.integer({ min: 1, max: 10000 }),
								}),
								{ maxLength: 5 },
							),
						),
					}),
					async (stateData: {
						lastScanTimestamp: number
						fileHashes: Record<string, string>
						findings: Record<string, any[]>
					}) => {
						const originalState: ScanState = {
							lastScanTimestamp: stateData.lastScanTimestamp,
							fileHashes: new Map(Object.entries(stateData.fileHashes)),
							findings: new Map(Object.entries(stateData.findings)),
							productProfile: {
								language: "typescript",
								features: ["api"],
							},
						}

						let savedData: string = ""

						vi.mocked(fs.mkdir).mockResolvedValue(undefined)
						vi.mocked(fs.writeFile).mockImplementation(async (path, data) => {
							savedData = data as string
						})

						// Save state
						await manager.save(originalState)

						// Mock load to return saved data
						vi.mocked(fs.access).mockResolvedValue(undefined)
						vi.mocked(fs.readFile).mockResolvedValue(savedData)

						// Load state
						const loadedState = await manager.load()

						// Property: Saved state should equal loaded state
						expect(loadedState.lastScanTimestamp).toBe(originalState.lastScanTimestamp)
						expect(loadedState.fileHashes.size).toBe(originalState.fileHashes.size)
						expect(loadedState.findings.size).toBe(originalState.findings.size)

						// Verify all file hashes match
						for (const [file, hash] of originalState.fileHashes) {
							expect(loadedState.fileHashes.get(file)).toBe(hash)
						}

						// Verify all findings match
						for (const [file, issues] of originalState.findings) {
							const loadedIssues = loadedState.findings.get(file)
							expect(loadedIssues).toBeDefined()
							expect(loadedIssues?.length).toBe(issues.length)
						}
					},
				),
				{ numRuns: 20 },
			)
		})

		it("should handle empty state persistence", async () => {
			const emptyState: ScanState = {
				lastScanTimestamp: 0,
				fileHashes: new Map(),
				findings: new Map(),
			}

			let savedData: string = ""

			vi.mocked(fs.mkdir).mockResolvedValue(undefined)
			vi.mocked(fs.writeFile).mockImplementation(async (path, data) => {
				savedData = data as string
			})

			await manager.save(emptyState)

			vi.mocked(fs.access).mockResolvedValue(undefined)
			vi.mocked(fs.readFile).mockResolvedValue(savedData)

			const loadedState = await manager.load()

			expect(loadedState.lastScanTimestamp).toBe(0)
			expect(loadedState.fileHashes.size).toBe(0)
			expect(loadedState.findings.size).toBe(0)
		})

		it("should preserve product profile through save/load cycle", async () => {
			await fc.assert(
				fc.asyncProperty(
					fc.record({
						language: fc.constantFrom("typescript", "javascript", "python", "go", "rust"),
						framework: fc.option(
							fc.constantFrom("nextjs", "express", "nestjs", "react", "vue", "angular"),
							{
								nil: undefined,
							},
						),
						features: fc.array(fc.string({ minLength: 1, maxLength: 20 }), { maxLength: 5 }),
					}),
					async (profile: { language: string; framework?: string; features: string[] }) => {
						const state: ScanState = {
							lastScanTimestamp: Date.now(),
							fileHashes: new Map(),
							findings: new Map(),
							productProfile: profile as any,
						}

						let savedData: string = ""

						vi.mocked(fs.mkdir).mockResolvedValue(undefined)
						vi.mocked(fs.writeFile).mockImplementation(async (path, data) => {
							savedData = data as string
						})

						await manager.save(state)

						vi.mocked(fs.access).mockResolvedValue(undefined)
						vi.mocked(fs.readFile).mockResolvedValue(savedData)

						const loadedState = await manager.load()

						expect(loadedState.productProfile?.language).toBe(profile.language)
						expect(loadedState.productProfile?.framework).toBe(profile.framework)
						expect(loadedState.productProfile?.features).toEqual(profile.features)
					},
				),
				{ numRuns: 15 },
			)
		})
	})
})
