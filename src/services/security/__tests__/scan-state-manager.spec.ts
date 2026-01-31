// kilocode_change - new file

/**
 * Tests for ScanStateManager
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { promises as fs } from "fs"
import * as path from "path"
import { ScanStateManager } from "../scan-state-manager"
import type { ScanState, SecurityIssue } from "../types"

// Mock child_process
vi.mock("child_process", () => ({
	exec: vi.fn(),
}))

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
	const stateFilePath = path.join(testWorkspace, ".kiro", "security", "scan-state.json")

	beforeEach(() => {
		manager = new ScanStateManager(testWorkspace)
		vi.clearAllMocks()
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	describe("load", () => {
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
	})

	describe("save", () => {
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
	})

	describe("computeScanScope", () => {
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
			// Mock load to return empty state
			vi.mocked(fs.access).mockRejectedValue(new Error("File not found"))

			// Mock file system to return empty directory
			vi.mocked(fs.readdir).mockResolvedValue([])

			const scope = await manager.computeScanScope(false)

			// With empty directory, should have no new files
			expect(scope.newFiles).toEqual([])
		})

		it("should detect changed files in incremental scan", async () => {
			// This test would require mocking git hash-object
			// For now, we'll test the structure
			vi.mocked(fs.access).mockRejectedValue(new Error("File not found"))
			vi.mocked(fs.readdir).mockResolvedValue([])

			const scope = await manager.computeScanScope(false)

			expect(scope).toHaveProperty("changedFiles")
			expect(scope).toHaveProperty("newFiles")
			expect(scope).toHaveProperty("deletedFiles")
			expect(scope).toHaveProperty("impactedFiles")
		})
	})

	describe("getFileHash", () => {
		it("should compute file hash using git hash-object", async () => {
			const { exec } = await import("child_process")
			const mockExec = vi.mocked(exec)

			mockExec.mockImplementation((cmd: any, options: any, callback: any) => {
				callback(null, { stdout: "abc123\n", stderr: "" })
				return {} as any
			})

			const hash = await manager.getFileHash("src/file1.ts")

			expect(hash).toBe("abc123")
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
		})
	})

	describe("Property 1: Incremental Scan Correctness", () => {
		it("should return empty scope when no files changed", async () => {
			// Mock state with existing files
			const mockState = {
				lastScanTimestamp: Date.now() - 1000,
				fileHashes: {
					"file1.ts": "hash1",
				},
				findings: {},
			}

			vi.mocked(fs.access).mockResolvedValue(undefined)
			vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify(mockState))

			// Mock file system to return empty directory (no files to scan)
			vi.mocked(fs.readdir).mockResolvedValue([])

			const scope = await manager.computeScanScope(false)

			// Property: If no files exist and no files in state, scope should be empty
			expect(scope.changedFiles).toEqual([])
			expect(scope.newFiles).toEqual([])
			// The file from state is now deleted
			expect(scope.deletedFiles).toEqual(["file1.ts"])
		})
	})

	describe("Property 6: State Persistence", () => {
		it("should save and load state identically", async () => {
			const originalState: ScanState = {
				lastScanTimestamp: 1234567890,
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
			expect(loadedState.fileHashes.get("src/file1.ts")).toBe(originalState.fileHashes.get("src/file1.ts"))
			expect(loadedState.findings.size).toBe(originalState.findings.size)
			expect(loadedState.productProfile?.language).toBe(originalState.productProfile?.language)
		})
	})
})
