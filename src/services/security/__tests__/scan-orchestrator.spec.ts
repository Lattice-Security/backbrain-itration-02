// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { ScanOrchestrator } from "../scan-orchestrator"
import { ScanStateManager } from "../scan-state-manager"
import { ProductProfiler } from "../product-profiler"
import { ThreatModeler } from "../threat-modeler"
import { ConfigRulesScanner } from "../config-rules-scanner"
import { AgenticSecurityScanner } from "../agentic-scanner"
import { SemgrepScanner } from "../scanners/semgrep-scanner"
import { GitleaksScanner } from "../scanners/gitleaks-scanner"
import { TrivyScanner } from "../scanners/trivy-scanner"
import { JoernScanner } from "../scanners/joern-scanner"
import type { ScanOptions, ScanProgress, ProductProfile, ScanState } from "../types"

// Mock dependencies
vi.mock("../scan-state-manager")
vi.mock("../product-profiler")
vi.mock("../threat-modeler")
vi.mock("../config-rules-scanner")
vi.mock("../agentic-scanner")
vi.mock("../scanners/semgrep-scanner")
vi.mock("../scanners/gitleaks-scanner")
vi.mock("../scanners/trivy-scanner")
vi.mock("../scanners/joern-scanner")
vi.mock("../context-curator")
vi.mock("../task-partitioner")
vi.mock("../ralph-loop")

describe("ScanOrchestrator", () => {
	let orchestrator: ScanOrchestrator
	let mockStateManager: any
	let mockProfiler: any
	let mockThreatModeler: any
	let mockConfigScanner: any
	let mockAgenticScanner: any
	let mockSemgrepScanner: any
	let mockGitleaksScanner: any
	let mockTrivyScanner: any
	let mockJoernScanner: any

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
			scan: vi.fn().mockResolvedValue([]),
		}

		mockAgenticScanner = {
			scan: vi.fn(),
		}

		mockSemgrepScanner = {
			isAvailable: vi.fn().mockResolvedValue(false),
			scan: vi.fn().mockResolvedValue([]),
		}

		mockGitleaksScanner = {
			isAvailable: vi.fn().mockResolvedValue(false),
			scan: vi.fn().mockResolvedValue([]),
		}

		mockTrivyScanner = {
			isAvailable: vi.fn().mockResolvedValue(false),
			scan: vi.fn().mockResolvedValue([]),
		}

		mockJoernScanner = {
			isAvailable: vi.fn().mockResolvedValue(false),
			scan: vi.fn().mockResolvedValue([]),
		}

		// Mock constructors
		vi.mocked(ScanStateManager).mockImplementation(() => mockStateManager)
		vi.mocked(ProductProfiler).mockImplementation(() => mockProfiler)
		vi.mocked(ThreatModeler).mockImplementation(() => mockThreatModeler)
		vi.mocked(ConfigRulesScanner).mockImplementation(() => mockConfigScanner)
		vi.mocked(AgenticSecurityScanner).mockImplementation(() => mockAgenticScanner)
		vi.mocked(SemgrepScanner).mockImplementation(() => mockSemgrepScanner)
		vi.mocked(GitleaksScanner).mockImplementation(() => mockGitleaksScanner)
		vi.mocked(TrivyScanner).mockImplementation(() => mockTrivyScanner)
		vi.mocked(JoernScanner).mockImplementation(() => mockJoernScanner)

		orchestrator = new ScanOrchestrator(workspacePath)
	})

	describe("scan", () => {
		it("logs to the provided logger when enabled", async () => {
			const logger = vi.fn()
			orchestrator = new ScanOrchestrator(workspacePath, undefined, { logger })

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

			await orchestrator.scan({
				fullScan: false,
				skipAI: true,
				installJoern: false,
			})

			expect(logger).toHaveBeenCalled()
		})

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
				installJoern: false,
			}

			const result = await orchestrator.scan(options)

			expect(result).toBeDefined()
			expect(result.issues).toHaveLength(1)
			expect(result.productProfile).toEqual(mockProfile)
			expect(result.filesScanned).toBe(3) // changed + new + impacted
			expect(mockStateManager.save).toHaveBeenCalled()
		})

		it("should run available static tools in phase 1", async () => {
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
			mockSemgrepScanner.isAvailable.mockResolvedValue(true)
			mockSemgrepScanner.scan.mockResolvedValue([
				{
					id: "semgrep-1",
					severity: "high",
					type: "semgrep",
					title: "Semgrep issue",
					description: "Semgrep description",
					file: "file1.ts",
					line: 1,
				},
			])

			mockGitleaksScanner.isAvailable.mockResolvedValue(true)
			mockGitleaksScanner.scan.mockResolvedValue([
				{
					id: "gitleaks-1",
					severity: "critical",
					type: "secret",
					title: "Secret",
					description: "Secret found",
					file: "file1.ts",
					line: 2,
				},
			])

			mockTrivyScanner.isAvailable.mockResolvedValue(true)
			mockTrivyScanner.scan.mockResolvedValue([])

			mockJoernScanner.isAvailable.mockResolvedValue(false)

			const result = await orchestrator.scan({ fullScan: false, skipAI: true, installJoern: false })

			expect(result.issues.some((issue) => issue.id === "semgrep-1")).toBe(true)
			expect(result.issues.some((issue) => issue.id === "gitleaks-1")).toBe(true)
			expect(mockSemgrepScanner.scan).toHaveBeenCalled()
			expect(mockGitleaksScanner.scan).toHaveBeenCalled()
			expect(mockTrivyScanner.scan).toHaveBeenCalled()
			expect(mockJoernScanner.scan).not.toHaveBeenCalled()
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

			await orchestrator.scan({ fullScan: false, skipAI: true, installJoern: false })

			expect(progressEvents.length).toBeGreaterThan(0)
			expect(progressEvents[0].phase).toBe("change-detection")
			expect(progressEvents.some((e) => e.phase === "static-analysis")).toBe(true)
			expect(progressEvents.some((e) => e.phase === "product-profiling")).toBe(true)
			expect(progressEvents.some((e) => e.phase === "threat-modeling")).toBe(true)
		})

		it("should use agentic mode to aggregate static and ai findings", async () => {
			mockStateManager.computeScanScope.mockResolvedValue({
				changedFiles: ["file1.ts"],
				newFiles: [],
				deletedFiles: [],
				impactedFiles: [],
			})
			mockStateManager.getFileHash.mockResolvedValue("abc123")
			mockProfiler.analyze.mockResolvedValue({
				language: "typescript",
				features: ["api"],
			})
			mockThreatModeler.generateChecklist.mockResolvedValue({
				categories: [],
				totalChecks: 0,
				estimatedTime: "0 minutes",
			})
			mockThreatModeler.proposeFlowGroups.mockResolvedValue([])
			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "static-1",
					severity: "high",
					type: "config-rules",
					title: "Static issue",
					description: "static",
					file: "file1.ts",
					line: 5,
				},
			])
			mockAgenticScanner.scan.mockResolvedValue({
				issues: [
					{
						id: "merged-1",
						severity: "critical",
						type: "sql-injection",
						title: "Merged issue",
						description: "merged output",
						file: "file1.ts",
						line: 9,
					},
				],
				metadata: {
					aiMode: "agentic",
					repoContextSummary: "repo",
					derivedAreas: ["API"],
					staticFindingsCount: 1,
					aiFindingsCount: 2,
					aggregatedFindingsCount: 1,
				},
			})

			const result = await orchestrator.scan({ fullScan: false, aiMode: "agentic" })

			expect(mockAgenticScanner.scan).toHaveBeenCalledWith({
				filesToScan: ["file1.ts"],
				changedFiles: ["file1.ts"],
				staticIssues: [
					expect.objectContaining({
						id: "static-1",
					}),
				],
				productProfile: expect.objectContaining({ language: "typescript" }),
			})
			expect(result.issues).toEqual([
				expect.objectContaining({
					id: "merged-1",
				}),
			])
			expect(result.metadata).toEqual(
				expect.objectContaining({
					aiMode: "agentic",
					staticFindingsCount: 1,
					aggregatedFindingsCount: 1,
				}),
			)
		})

		it("should fall back to static findings when agentic analysis fails", async () => {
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
			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "static-1",
					severity: "high",
					type: "config-rules",
					title: "Static issue",
					description: "static",
					file: "file1.ts",
					line: 5,
				},
			])
			mockAgenticScanner.scan.mockRejectedValue(new Error("AI failure"))

			const result = await orchestrator.scan({ fullScan: false, aiMode: "agentic" })

			expect(result.issues).toEqual([
				expect.objectContaining({
					id: "static-1",
				}),
			])
			expect(result.metadata).toEqual(
				expect.objectContaining({
					aiMode: "agentic",
					staticFindingsCount: 1,
					aiFindingsCount: 0,
					aggregatedFindingsCount: 1,
				}),
			)
		})

		it("should default to agentic ai mode when no mode is selected", async () => {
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
			mockAgenticScanner.scan.mockResolvedValue({
				issues: [],
				metadata: {
					aiMode: "agentic",
					staticFindingsCount: 0,
					aiFindingsCount: 0,
					aggregatedFindingsCount: 0,
				},
			})

			const result = await orchestrator.scan({ fullScan: false })

			expect(mockAgenticScanner.scan).toHaveBeenCalled()
			expect(result.metadata).toEqual(
				expect.objectContaining({
					aiMode: "agentic",
				}),
			)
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

			await orchestrator.scan({ fullScan: false, skipStatic: true, skipAI: true, installJoern: false })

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

		it("should auto-switch to full scan when no changes detected and no previous scan exists", async () => {
			// First call returns empty scope (no changes), second call returns full scan scope
			mockStateManager.computeScanScope
				.mockResolvedValueOnce({
					changedFiles: [],
					newFiles: [],
					deletedFiles: [],
					impactedFiles: [],
				})
				.mockResolvedValueOnce({
					changedFiles: [],
					newFiles: ["file1.ts", "file2.ts", "file3.ts"],
					deletedFiles: [],
					impactedFiles: [],
				})

			// Empty state (no previous scan)
			const emptyState: ScanState = {
				lastScanTimestamp: 0,
				fileHashes: new Map(),
				findings: new Map(),
			}

			mockStateManager.load.mockResolvedValue(emptyState)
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

			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "new-issue",
					severity: "high",
					type: "hardcoded-secret",
					title: "New Issue Found",
					description: "Found during auto-full-scan",
					file: "file1.ts",
					line: 10,
				},
			])

			const result = await orchestrator.scan({ fullScan: false, skipAI: true })

			// Should have performed a full scan and found the issue
			expect(result.issues).toHaveLength(1)
			expect(result.issues[0].id).toBe("new-issue")
			expect(result.filesScanned).toBe(3)
			expect(mockProfiler.analyze).toHaveBeenCalled()
			expect(mockConfigScanner.scan).toHaveBeenCalledWith(["file1.ts", "file2.ts", "file3.ts"])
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

	describe("checklist verification", () => {
		it("should calculate verified checklist items by check ID matching", async () => {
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

			// Checklist with specific check IDs
			mockThreatModeler.generateChecklist.mockResolvedValue({
				categories: [
					{
						name: "Authentication",
						checks: [
							{
								id: "auth-jwt-secret",
								description: "Verify JWT secret is not hardcoded",
								priority: "high",
							},
							{
								id: "auth-password-hash",
								description: "Ensure passwords are properly hashed",
								priority: "high",
							},
						],
					},
					{
						name: "Input Validation",
						checks: [
							{
								id: "input-sql-injection",
								description: "Check for SQL injection vulnerabilities",
								priority: "critical",
							},
						],
					},
				],
				totalChecks: 3,
				estimatedTime: "15 minutes",
			})

			mockThreatModeler.proposeFlowGroups.mockResolvedValue([])

			// Issues that match checklist items by ID parts
			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "issue-1",
					severity: "high",
					type: "hardcoded-jwt-secret",
					title: "JWT Secret Hardcoded",
					description: "JWT secret found in code",
					file: "file1.ts",
					line: 10,
				},
				{
					id: "issue-2",
					severity: "critical",
					type: "sql-injection",
					title: "SQL Injection Risk",
					description: "Unsanitized SQL query",
					file: "file1.ts",
					line: 20,
				},
			])

			const result = await orchestrator.scan({ fullScan: false, skipAI: true })

			// Should match 2 out of 3 checklist items
			expect(result.verificationReport.checklistItemsVerified).toBe(2)
			expect(result.verificationReport.checklistItemsTotal).toBe(3)
		})

		it("should match issues to checklist by CWE", async () => {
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

			// Checklist with CWE references
			mockThreatModeler.generateChecklist.mockResolvedValue({
				categories: [
					{
						name: "Security",
						checks: [
							{
								id: "xss-check",
								description: "Check for XSS vulnerabilities (CWE-79)",
								priority: "high",
							},
							{
								id: "csrf-check",
								description: "Verify CSRF protection (CWE-352)",
								priority: "medium",
							},
						],
					},
				],
				totalChecks: 2,
				estimatedTime: "10 minutes",
			})

			mockThreatModeler.proposeFlowGroups.mockResolvedValue([])

			// Issues with CWE that match checklist
			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "issue-1",
					severity: "high",
					type: "xss",
					title: "XSS Vulnerability",
					description: "Unescaped user input",
					file: "file1.ts",
					line: 10,
					cwe: "CWE-79",
				},
			])

			const result = await orchestrator.scan({ fullScan: false, skipAI: true })

			// Should match 1 out of 2 checklist items via CWE
			expect(result.verificationReport.checklistItemsVerified).toBe(1)
			expect(result.verificationReport.checklistItemsTotal).toBe(2)
		})

		it("should match issues to checklist by description similarity", async () => {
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

			// Checklist with descriptive checks
			mockThreatModeler.generateChecklist.mockResolvedValue({
				categories: [
					{
						name: "Data Protection",
						checks: [
							{
								id: "encrypt-data",
								description: "Ensure sensitive data is encrypted at rest",
								priority: "high",
							},
							{
								id: "secure-transport",
								description: "Verify secure transport layer encryption",
								priority: "high",
							},
						],
					},
				],
				totalChecks: 2,
				estimatedTime: "20 minutes",
			})

			mockThreatModeler.proposeFlowGroups.mockResolvedValue([])

			// Issues with similar descriptions
			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "issue-1",
					severity: "high",
					type: "unencrypted-storage",
					title: "Sensitive Data Not Encrypted",
					description: "Database stores sensitive information without encryption",
					file: "file1.ts",
					line: 10,
				},
			])

			const result = await orchestrator.scan({ fullScan: false, skipAI: true })

			// Should match 1 out of 2 checklist items via description similarity
			// (matching words: "sensitive", "encrypted")
			expect(result.verificationReport.checklistItemsVerified).toBe(1)
			expect(result.verificationReport.checklistItemsTotal).toBe(2)
		})

		it("should not double-count checklist items with multiple matching issues", async () => {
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
				categories: [
					{
						name: "Authentication",
						checks: [
							{
								id: "auth-jwt",
								description: "JWT security checks",
								priority: "high",
							},
						],
					},
				],
				totalChecks: 1,
				estimatedTime: "5 minutes",
			})

			mockThreatModeler.proposeFlowGroups.mockResolvedValue([])

			// Multiple issues matching the same checklist item
			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "issue-1",
					severity: "high",
					type: "jwt-weak-secret",
					title: "Weak JWT Secret",
					description: "JWT secret is too short",
					file: "file1.ts",
					line: 10,
				},
				{
					id: "issue-2",
					severity: "high",
					type: "jwt-no-expiry",
					title: "JWT No Expiration",
					description: "JWT tokens don't expire",
					file: "file1.ts",
					line: 20,
				},
			])

			const result = await orchestrator.scan({ fullScan: false, skipAI: true })

			// Should count the checklist item only once, even with 2 matching issues
			expect(result.verificationReport.checklistItemsVerified).toBe(1)
			expect(result.verificationReport.checklistItemsTotal).toBe(1)
		})

		it("should report zero verified items when no issues match checklist", async () => {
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
				categories: [
					{
						name: "Authentication",
						checks: [
							{
								id: "auth-oauth",
								description: "OAuth implementation security",
								priority: "high",
							},
						],
					},
				],
				totalChecks: 1,
				estimatedTime: "10 minutes",
			})

			mockThreatModeler.proposeFlowGroups.mockResolvedValue([])

			// Issues that don't match the checklist
			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "issue-1",
					severity: "low",
					type: "unused-import",
					title: "Unused Import",
					description: "Import is not used",
					file: "file1.ts",
					line: 1,
				},
			])

			const result = await orchestrator.scan({ fullScan: false, skipAI: true })

			expect(result.verificationReport.checklistItemsVerified).toBe(0)
			expect(result.verificationReport.checklistItemsTotal).toBe(1)
		})

		it("should handle empty checklist correctly", async () => {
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

			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "issue-1",
					severity: "high",
					type: "test",
					title: "Test Issue",
					description: "Test",
					file: "file1.ts",
					line: 10,
				},
			])

			const result = await orchestrator.scan({ fullScan: false, skipAI: true })

			expect(result.verificationReport.checklistItemsVerified).toBe(0)
			expect(result.verificationReport.checklistItemsTotal).toBe(0)
		})

		it("should match issues by title when check ID parts appear in title", async () => {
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
				categories: [
					{
						name: "API Security",
						checks: [
							{
								id: "api-rate-limit",
								description: "Implement rate limiting on API endpoints",
								priority: "medium",
							},
						],
					},
				],
				totalChecks: 1,
				estimatedTime: "15 minutes",
			})

			mockThreatModeler.proposeFlowGroups.mockResolvedValue([])

			// Issue with check ID parts in title
			mockConfigScanner.scan.mockResolvedValue([
				{
					id: "issue-1",
					severity: "medium",
					type: "missing-protection",
					title: "API Rate Limit Not Configured",
					description: "Endpoint lacks rate limiting",
					file: "file1.ts",
					line: 10,
				},
			])

			const result = await orchestrator.scan({ fullScan: false, skipAI: true })

			// Should match via title containing "api", "rate", "limit"
			expect(result.verificationReport.checklistItemsVerified).toBe(1)
			expect(result.verificationReport.checklistItemsTotal).toBe(1)
		})
	})
})
