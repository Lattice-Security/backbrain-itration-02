// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { ScanOrchestrator, ExtendedScanResult } from "../scan-orchestrator"
import { ScanStateManager } from "../scan-state-manager"
import { ProductProfiler } from "../product-profiler"
import { ThreatModeler } from "../threat-modeler"
import { ConfigRulesScanner } from "../config-rules-scanner"
import type { ScanOptions, ScanProgress, ProductProfile, ScanState } from "../types"

// Mock dependencies
vi.mock("../scan-state-manager")
vi.mock("../product-profiler")
vi.mock("../threat-modeler")
vi.mock("../config-rules-scanner")
vi.mock("../context-curator")
vi.mock("../task-partitioner")
vi.mock("../ralph-loop")

describe("ScanOrchestrator", () => {
	let orchestrator: ScanOrchestrator
	let mockStateManager: any
	let mockProfiler: any
	let mockThreatModeler: any
	let mockConfigScanner: any

	const workspacePath = "/test/workspace"

	beforeEach(() => {
		// Reset mocks
		vi.clearAllMocks()

		// Setup mock implementations
		mockStateManager = {
			computeScanScope: vi.fn(),
			getFileHash: vi.fn(),
			save: vi.fn(),
			load: vi.fn(),
		}

		mockProfiler = {
			analyze: vi.fn(),
		}

		mockThreatModeler = {
			generateChecklist: vi.fn(),
			proposeFlowGroups: vi.fn(),
		}

		mockConfigScanner = {
			scan: vi.fn(),
		}

		// Mock constructors
		vi.mocked(ScanStateManager).mockImplementation(() => mockStateManager)
		vi.mocked(ProductProfiler).mockImplementation(() => mockProfiler)
		vi.mocked(ThreatModeler).mockImplementation(() => mockThreatModeler)
		vi.mocked(ConfigRulesScanner).mockImplementation(() => mockConfigScanner)

		orchestrator = new ScanOrchestrator(workspacePath)
	})

	describe("scan", () => {
		it("should execute full scan pipeline", async () => {
			// Setup mocks
			mockStateManager.computeScanScope.mockResolvedValue({
				changedFiles: ["file1.ts"],
				newFiles: ["file2.ts"],
				deletedFiles: [],
				impactedFiles: ["file3.ts"],
			})

			mockStateManager.getFileHash.mockResolvedValue("abc123")

			const mockProfile: ProductProfile = {
				language: "typescript",
				framework: "nextjs",
				features: ["api"],
			}
			mockProfiler.analyze.mockResolvedValue(mockProfile)

			mockThreatModeler.generateChecklist.mockResolvedValue({
				categories: [],
				totalChecks: 10,
				estimatedTime: "30 minutes",
			})

			mockThreatModeler.proposeFlowGroups.mockResolvedValue([
				{
					name: "API Security",
					priority: 1,
					files: ["file1.ts"],
					checklistFocus: ["api-security"],
				},
			])

			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "test-issue-1",
					severity: "high",
					type: "hardcoded-secret",
					title: "Test Issue",
					description: "Test description",
					file: "file1.ts",
					line: 10,
				},
			])

			const options: ScanOptions = {
				fullScan: false,
				skipAI: true, // Skip AI for faster test
			}

			const result = await orchestrator.scan(options)

			expect(result).toBeDefined()
			expect(result.issues).toHaveLength(1)
			expect(result.productProfile).toEqual(mockProfile)
			expect(result.filesScanned).toBe(3) // changed + new + impacted
			expect(mockStateManager.save).toHaveBeenCalled()
		})

		it("should emit progress events during scan", async () => {
			mockStateManager.computeScanScope.mockResolvedValue({
				changedFiles: ["file1.ts"],
				newFiles: [],
				deletedFiles: [],
				impactedFiles: [],
			})

			mockStateManager.getFileHash.mockResolvedValue("abc123")

			mockProfiler.analyze.mockResolvedValue({
				language: "typescript",
				features: [],
			})

			mockThreatModeler.generateChecklist.mockResolvedValue({
				categories: [],
				totalChecks: 0,
				estimatedTime: "0 minutes",
			})

			mockThreatModeler.proposeFlowGroups.mockResolvedValue([])
			mockConfigScanner.scan.mockResolvedValue([])

			const progressEvents: ScanProgress[] = []
			orchestrator.on("progress", (progress: ScanProgress) => {
				progressEvents.push(progress)
			})

			await orchestrator.scan({ fullScan: false, skipAI: true })

			expect(progressEvents.length).toBeGreaterThan(0)
			expect(progressEvents[0].phase).toBe("change-detection")
			expect(progressEvents.some((e) => e.phase === "static-analysis")).toBe(true)
			expect(progressEvents.some((e) => e.phase === "product-profiling")).toBe(true)
			expect(progressEvents.some((e) => e.phase === "threat-modeling")).toBe(true)
		})

		it("should skip static analysis when skipStatic is true", async () => {
			mockStateManager.computeScanScope.mockResolvedValue({
				changedFiles: ["file1.ts"],
				newFiles: [],
				deletedFiles: [],
				impactedFiles: [],
			})

			mockStateManager.getFileHash.mockResolvedValue("abc123")

			mockProfiler.analyze.mockResolvedValue({
				language: "typescript",
				features: [],
			})

			mockThreatModeler.generateChecklist.mockResolvedValue({
				categories: [],
				totalChecks: 0,
				estimatedTime: "0 minutes",
			})

			mockThreatModeler.proposeFlowGroups.mockResolvedValue([])

			await orchestrator.scan({ fullScan: false, skipStatic: true, skipAI: true })

			expect(mockConfigScanner.scan).not.toHaveBeenCalled()
		})

		it("should return cached results when no changes detected", async () => {
			mockStateManager.computeScanScope.mockResolvedValue({
				changedFiles: [],
				newFiles: [],
				deletedFiles: [],
				impactedFiles: [],
			})

			const cachedState: ScanState = {
				lastScanTimestamp: Date.now(),
				fileHashes: new Map([["file1.ts", "abc123"]]),
				findings: new Map([
					[
						"file1.ts",
						[
							{
								id: "cached-issue",
								severity: "medium",
								type: "test",
								title: "Cached Issue",
								description: "From cache",
								file: "file1.ts",
								line: 5,
							},
						],
					],
				]),
				productProfile: {
					language: "typescript",
					features: [],
				},
			}

			mockStateManager.load.mockResolvedValue(cachedState)

			const result = await orchestrator.scan({ fullScan: false })

			expect(result.issues).toHaveLength(1)
			expect(result.issues[0].id).toBe("cached-issue")
			expect(mockProfiler.analyze).not.toHaveBeenCalled()
		})

		it("should deduplicate issues with same file, line, and type", async () => {
			mockStateManager.computeScanScope.mockResolvedValue({
				changedFiles: ["file1.ts"],
				newFiles: [],
				deletedFiles: [],
				impactedFiles: [],
			})

			mockStateManager.getFileHash.mockResolvedValue("abc123")

			mockProfiler.analyze.mockResolvedValue({
				language: "typescript",
				features: [],
			})

			mockThreatModeler.generateChecklist.mockResolvedValue({
				categories: [],
				totalChecks: 0,
				estimatedTime: "0 minutes",
			})

			mockThreatModeler.proposeFlowGroups.mockResolvedValue([])

			// Return duplicate issues
			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "issue-1",
					severity: "high",
					type: "hardcoded-secret",
					title: "Secret 1",
					description: "First",
					file: "file1.ts",
					line: 10,
				},
				{
					id: "issue-2",
					severity: "high",
					type: "hardcoded-secret",
					title: "Secret 2",
					description: "Duplicate",
					file: "file1.ts",
					line: 10,
				},
				{
					id: "issue-3",
					severity: "medium",
					type: "debug-mode",
					title: "Debug",
					description: "Different type",
					file: "file1.ts",
					line: 10,
				},
			])

			const result = await orchestrator.scan({ fullScan: false, skipAI: true })

			// Should deduplicate first two (same file, line, type)
			expect(result.issues).toHaveLength(2)
			expect(result.issues.some((i) => i.type === "hardcoded-secret")).toBe(true)
			expect(result.issues.some((i) => i.type === "debug-mode")).toBe(true)
		})

		it("should handle scan errors gracefully", async () => {
			mockStateManager.computeScanScope.mockRejectedValue(new Error("Git error"))

			await expect(orchestrator.scan({ fullScan: false })).rejects.toThrow("Scan failed: Git error")
		})

		it("should build verification report correctly", async () => {
			mockStateManager.computeScanScope.mockResolvedValue({
				changedFiles: ["file1.ts"],
				newFiles: [],
				deletedFiles: [],
				impactedFiles: [],
			})

			mockStateManager.getFileHash.mockResolvedValue("abc123")

			mockProfiler.analyze.mockResolvedValue({
				language: "typescript",
				features: [],
			})

			mockThreatModeler.generateChecklist.mockResolvedValue({
				categories: [],
				totalChecks: 15,
				estimatedTime: "45 minutes",
			})

			mockThreatModeler.proposeFlowGroups.mockResolvedValue([])

			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "issue-1",
					severity: "critical",
					type: "test",
					title: "Critical",
					description: "Test",
					file: "file1.ts",
					line: 1,
				},
				{
					id: "issue-2",
					severity: "high",
					type: "test",
					title: "High",
					description: "Test",
					file: "file1.ts",
					line: 2,
				},
				{
					id: "issue-3",
					severity: "medium",
					type: "test",
					title: "Medium",
					description: "Test",
					file: "file1.ts",
					line: 3,
				},
				{
					id: "issue-4",
					severity: "low",
					type: "test",
					title: "Low",
					description: "Test",
					file: "file1.ts",
					line: 4,
				},
			])

			const result = await orchestrator.scan({ fullScan: false, skipAI: true })

			expect(result.verificationReport).toEqual({
				totalIssues: 4,
				criticalIssues: 1,
				highIssues: 1,
				mediumIssues: 1,
				lowIssues: 1,
				filesScanned: 1,
				checklistItemsVerified: 0,
				checklistItemsTotal: 15,
			})
		})
	})

	describe("getState", () => {
		it("should return current scan state", async () => {
			const mockState: ScanState = {
				lastScanTimestamp: Date.now(),
				fileHashes: new Map(),
				findings: new Map(),
			}

			mockStateManager.load.mockResolvedValue(mockState)

			const state = await orchestrator.getState()

			expect(state).toEqual(mockState)
			expect(mockStateManager.load).toHaveBeenCalled()
		})
	})

	describe("clearState", () => {
		it("should clear scan state", async () => {
			await orchestrator.clearState()

			expect(mockStateManager.save).toHaveBeenCalledWith({
				lastScanTimestamp: 0,
				fileHashes: expect.any(Map),
				findings: expect.any(Map),
			})
		})
	})
})
