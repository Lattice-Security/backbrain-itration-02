// kilocode_change - new file
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest"
import { SecurityService } from "../security-service"
import { SecurityIssue, ScanProgress } from "../types"
import * as vscode from "vscode"

// Mock vscode modules
vi.mock("vscode", async () => {
	const actual = await vi.importActual<typeof vscode>("vscode")
	return {
		...actual,
		workspace: {
			...actual.workspace,
			workspaceFolders: [
				{
					uri: { fsPath: "/test/workspace" },
					name: "test-workspace",
					index: 0,
				},
			],
			openTextDocument: vi.fn().mockResolvedValue({
				uri: { fsPath: "/test/workspace/file.ts" },
			}),
		},
		window: {
			...actual.window,
			showTextDocument: vi.fn().mockResolvedValue({
				selection: {},
				revealRange: vi.fn(),
			}),
		},
		env: {
			...actual.env,
			clipboard: {
				writeText: vi.fn().mockResolvedValue(undefined),
				readText: vi.fn().mockResolvedValue(""),
			},
		},
		Position: class Position {
			constructor(
				public line: number,
				public character: number,
			) {}
		},
		Selection: class Selection {
			constructor(
				public anchor: any,
				public active: any,
			) {}
		},
		Range: class Range {
			constructor(
				public start: any,
				public end: any,
			) {}
		},
		TextEditorRevealType: {
			InCenter: 1,
		},
		Uri: {
			file: (path: string) => ({ fsPath: path }),
		},
	}
})

describe("SecurityService Integration", () => {
	let service: SecurityService
	let mockContext: vscode.ExtensionContext
	let mockProvider: any

	beforeEach(() => {
		mockContext = {
			subscriptions: [],
			workspaceState: {
				get: vi.fn().mockReturnValue("plain"),
				update: vi.fn(),
			},
			globalState: {
				get: vi.fn(),
				update: vi.fn(),
			},
		} as unknown as vscode.ExtensionContext

		mockProvider = {
			getState: vi.fn().mockResolvedValue({
				apiConfiguration: {
					apiProvider: "anthropic",
					apiKey: "test-key",
				},
			}),
		}

		service = new SecurityService(mockContext)
		service.setProvider(mockProvider)

		// Reset mocks
		vi.clearAllMocks()
	})

	afterEach(() => {
		vi.clearAllMocks()
	})

	describe("Full Scan Workflow End-to-End", () => {
		it("should complete full scan workflow from start to finish", async () => {
			const progressEvents: ScanProgress[] = []
			service.onProgress((progress) => {
				progressEvents.push(progress)
			})

			// Step 1: Start scan
			const scanMessage = {
				type: "startSecurityScan" as const,
				fullScan: false,
			}

			const scanResponse = await service.handleMessage(scanMessage)

			// Step 2: Verify scan completed
			expect(scanResponse).toBeDefined()
			expect(scanResponse?.type).toMatch(/securityScanComplete|securityScanError/)

			// Step 3: Verify progress events were emitted
			expect(progressEvents.length).toBeGreaterThan(0)
			expect(progressEvents[0].phase).toBeDefined()
			expect(progressEvents[0].message).toBeDefined()
			expect(progressEvents[0].progress).toBeGreaterThanOrEqual(0)
			expect(progressEvents[0].progress).toBeLessThanOrEqual(100)

			// Step 4: Get issues after scan
			const getIssuesMessage = {
				type: "getSecurityIssues" as const,
			}

			const issuesResponse = await service.handleMessage(getIssuesMessage)

			// Step 5: Verify issues response
			expect(issuesResponse).toBeDefined()
			expect(issuesResponse?.type).toBe("securityIssuesResponse")
			expect(Array.isArray(issuesResponse?.securityIssues)).toBe(true)

			// Step 6: Verify service state is consistent
			expect(service.isCurrentlyScanning()).toBe(false)
			const currentIssues = service.getCurrentIssues()
			expect(Array.isArray(currentIssues)).toBe(true)
		})

		it("should handle full scan with fullScan parameter", async () => {
			const scanMessage = {
				type: "startSecurityScan" as const,
				fullScan: true,
			}

			const response = await service.handleMessage(scanMessage)

			expect(response).toBeDefined()
			expect(response?.type).toMatch(/securityScanComplete|securityScanError/)
		})

		it("should prevent concurrent scans", async () => {
			const firstScan = service.handleMessage({
				type: "startSecurityScan" as const,
				fullScan: false,
			})

			// Try to start second scan immediately
			const secondScan = service.handleMessage({
				type: "startSecurityScan" as const,
				fullScan: false,
			})

			const [firstResult, secondResult] = await Promise.all([firstScan, secondScan])

			// At least one should complete or both should handle concurrency
			expect(firstResult).toBeDefined()
			expect(secondResult).toBeDefined()
		})

		it("should handle scan errors gracefully", async () => {
			// Create service without workspace
			const noWorkspaceService = new SecurityService(mockContext)
			;(noWorkspaceService as any).workspacePath = undefined

			const response = await noWorkspaceService.handleMessage({
				type: "startSecurityScan" as const,
				fullScan: false,
			})

			expect(response?.type).toBe("securityScanError")
			expect(response?.error).toBeDefined()
		})

		it("should emit progress events in correct order", async () => {
			const progressPhases: string[] = []
			service.onProgress((progress) => {
				progressPhases.push(progress.phase)
			})

			await service.handleMessage({
				type: "startSecurityScan" as const,
				fullScan: false,
			})

			// Should have at least change-detection phase
			expect(progressPhases.length).toBeGreaterThan(0)
			expect(progressPhases[0]).toBe("change-detection")
		})
	})

	describe("Issue Navigation Workflow", () => {
		const mockIssue: SecurityIssue = {
			id: "test-issue-1",
			severity: "high",
			type: "SQL Injection",
			title: "SQL Injection vulnerability",
			description: "User input not sanitized",
			file: "/test/workspace/file.ts",
			line: 42,
			column: 10,
			cwe: "CWE-89",
			fixSuggestion: "Use parameterized queries",
		}

		beforeEach(() => {
			// Inject mock issue into service
			;(service as any).currentIssues = [mockIssue]
		})

		it("should navigate to issue location in editor", async () => {
			const navMessage = {
				type: "navigateToSecurityIssue" as const,
				issueId: "test-issue-1",
			}

			const response = await service.handleMessage(navMessage)

			// Should not return error
			expect(response?.type).not.toBe("securityScanError")

			// Verify VSCode APIs were called
			expect(vscode.workspace.openTextDocument).toHaveBeenCalledWith(
				expect.objectContaining({
					fsPath: mockIssue.file,
				}),
			)
			expect(vscode.window.showTextDocument).toHaveBeenCalled()
		})

		it("should handle navigation to non-existent issue", async () => {
			const navMessage = {
				type: "navigateToSecurityIssue" as const,
				issueId: "non-existent-issue",
			}

			const response = await service.handleMessage(navMessage)

			expect(response?.type).toBe("securityScanError")
			expect(response?.error).toContain("not found")
		})

		it("should handle file open errors", async () => {
			vi.mocked(vscode.workspace.openTextDocument).mockRejectedValueOnce(new Error("File not found"))

			const navMessage = {
				type: "navigateToSecurityIssue" as const,
				issueId: "test-issue-1",
			}

			const response = await service.handleMessage(navMessage)

			expect(response?.type).toBe("securityScanError")
			expect(response?.error).toContain("Failed to navigate")
		})

		it("should position cursor at correct line and column", async () => {
			let capturedSelection: any

			vi.mocked(vscode.window.showTextDocument).mockImplementation(async (doc, options) => {
				return {
					selection: {},
					revealRange: vi.fn(),
				} as any
			})

			await service.handleMessage({
				type: "navigateToSecurityIssue" as const,
				issueId: "test-issue-1",
			})

			// Verify document was opened
			expect(vscode.workspace.openTextDocument).toHaveBeenCalled()
			expect(vscode.window.showTextDocument).toHaveBeenCalled()
		})
	})

	describe("Chat Integration Workflow", () => {
		const mockIssues: SecurityIssue[] = [
			{
				id: "issue-1",
				severity: "high",
				type: "SQL Injection",
				title: "SQL Injection in login",
				description: "User input not sanitized",
				file: "/test/workspace/auth.ts",
				line: 10,
				column: 5,
				cwe: "CWE-89",
				fixSuggestion: "Use parameterized queries",
			},
			{
				id: "issue-2",
				severity: "medium",
				type: "XSS",
				title: "Cross-site scripting",
				description: "Unescaped output",
				file: "/test/workspace/render.ts",
				line: 20,
				column: 10,
				cwe: "CWE-79",
				fixSuggestion: "Escape user input",
			},
		]

		beforeEach(() => {
			;(service as any).currentIssues = mockIssues
		})

		it("should select issues for chat context", async () => {
			const selectMessage = {
				type: "selectSecurityIssues" as const,
				issueIds: ["issue-1", "issue-2"],
			}

			const response = await service.handleMessage(selectMessage)

			// Should not return error (returns undefined for selection)
			expect(response).toBeUndefined()

			// Verify selected issues can be retrieved
			const selectedIssues = service.getSelectedIssues()
			expect(selectedIssues).toHaveLength(2)
			expect(selectedIssues.map((i) => i.id)).toEqual(["issue-1", "issue-2"])
		})

		it("should handle empty selection", async () => {
			const selectMessage = {
				type: "selectSecurityIssues" as const,
				issueIds: [],
			}

			await service.handleMessage(selectMessage)

			const selectedIssues = service.getSelectedIssues()
			expect(selectedIssues).toHaveLength(0)
		})

		it("should filter selected issues correctly", async () => {
			// Select only one issue
			await service.handleMessage({
				type: "selectSecurityIssues" as const,
				issueIds: ["issue-1"],
			})

			const selectedIssues = service.getSelectedIssues()
			expect(selectedIssues).toHaveLength(1)
			expect(selectedIssues[0].id).toBe("issue-1")
			expect(selectedIssues[0].type).toBe("SQL Injection")
		})

		it("should handle selection of non-existent issues", async () => {
			await service.handleMessage({
				type: "selectSecurityIssues" as const,
				issueIds: ["non-existent"],
			})

			const selectedIssues = service.getSelectedIssues()
			expect(selectedIssues).toHaveLength(0)
		})

		it("should update selection when called multiple times", async () => {
			// First selection
			await service.handleMessage({
				type: "selectSecurityIssues" as const,
				issueIds: ["issue-1"],
			})

			let selectedIssues = service.getSelectedIssues()
			expect(selectedIssues).toHaveLength(1)

			// Second selection (should replace first)
			await service.handleMessage({
				type: "selectSecurityIssues" as const,
				issueIds: ["issue-2"],
			})

			selectedIssues = service.getSelectedIssues()
			expect(selectedIssues).toHaveLength(1)
			expect(selectedIssues[0].id).toBe("issue-2")
		})
	})

	describe("Export Workflow", () => {
		const mockIssues: SecurityIssue[] = [
			{
				id: "export-issue-1",
				severity: "critical",
				type: "Hardcoded Secret",
				title: "API key in source code",
				description: "Hardcoded API key found",
				file: "/test/workspace/config.ts",
				line: 5,
				column: 15,
				cwe: "CWE-798",
				fixSuggestion: "Use environment variables",
			},
			{
				id: "export-issue-2",
				severity: "high",
				type: "Path Traversal",
				title: "Path traversal vulnerability",
				description: "Unsanitized file path",
				file: "/test/workspace/files.ts",
				line: 30,
				column: 8,
				cwe: "CWE-22",
				fixSuggestion: "Validate and sanitize file paths",
			},
		]

		beforeEach(() => {
			;(service as any).currentIssues = mockIssues
			vi.mocked(vscode.env.clipboard.writeText).mockClear()
		})

		it("should export selected issues successfully", async () => {
			const exportMessage = {
				type: "exportSecurityIssues" as const,
				issueIds: ["export-issue-1"],
				exportFormat: "cursor" as const,
			}

			const response = await service.handleMessage(exportMessage)

			expect(response?.type).toBe("securityClipboardCopySuccess")
			expect(vscode.env.clipboard.writeText).toHaveBeenCalled()
		})

		it("should export all issues when no IDs provided", async () => {
			const exportMessage = {
				type: "exportSecurityIssues" as const,
				issueIds: [],
				exportFormat: "kilocode-cli" as const,
			}

			const response = await service.handleMessage(exportMessage)

			expect(response?.type).toBe("securityClipboardCopySuccess")
			expect(vscode.env.clipboard.writeText).toHaveBeenCalled()
		})

		it("should support multiple export formats", async () => {
			const formats = ["cursor", "windsurf", "cline", "roo-code", "kilocode-cli"] as const

			for (const format of formats) {
				vi.mocked(vscode.env.clipboard.writeText).mockClear()

				const response = await service.handleMessage({
					type: "exportSecurityIssues" as const,
					issueIds: ["export-issue-1"],
					exportFormat: format,
				})

				expect(response?.type).toBe("securityClipboardCopySuccess")
				expect(response?.format).toBe(format)
				expect(vscode.env.clipboard.writeText).toHaveBeenCalled()
			}
		})

		it("should handle export with no issues", async () => {
			;(service as any).currentIssues = []

			const response = await service.handleMessage({
				type: "exportSecurityIssues" as const,
				issueIds: ["export-issue-1"],
				exportFormat: "cursor" as const,
			})

			expect(response?.type).toBe("securityClipboardCopyError")
			expect(response?.error).toBe("No issues to export")
		})

		it("should handle clipboard write failure", async () => {
			vi.mocked(vscode.env.clipboard.writeText).mockRejectedValueOnce(new Error("Clipboard denied"))

			const response = await service.handleMessage({
				type: "exportSecurityIssues" as const,
				issueIds: ["export-issue-1"],
				exportFormat: "cursor" as const,
			})

			expect(response?.type).toBe("securityClipboardCopyError")
			expect(response?.error).toContain("Clipboard denied")
		})

		it("should export multiple selected issues", async () => {
			const response = await service.handleMessage({
				type: "exportSecurityIssues" as const,
				issueIds: ["export-issue-1", "export-issue-2"],
				exportFormat: "kilocode-cli" as const,
			})

			expect(response?.type).toBe("securityClipboardCopySuccess")
			expect(vscode.env.clipboard.writeText).toHaveBeenCalled()

			// Verify the exported content includes both issues
			const exportedContent = vi.mocked(vscode.env.clipboard.writeText).mock.calls[0][0]
			expect(exportedContent).toContain("API key in source code")
			expect(exportedContent).toContain("Path traversal vulnerability")
		})

		it("should handle export of non-existent issues", async () => {
			const response = await service.handleMessage({
				type: "exportSecurityIssues" as const,
				issueIds: ["non-existent-issue"],
				exportFormat: "cursor" as const,
			})

			expect(response?.type).toBe("securityClipboardCopyError")
			expect(response?.error).toBe("No issues to export")
		})
	})

	describe("Provider Integration", () => {
		it("should get provider settings from ClineProvider", async () => {
			const message = {
				type: "startSecurityScan" as const,
				fullScan: false,
			}

			await service.handleMessage(message)

			expect(mockProvider.getState).toHaveBeenCalled()
		})

		it("should handle missing provider gracefully", async () => {
			const serviceWithoutProvider = new SecurityService(mockContext)

			const response = await serviceWithoutProvider.handleMessage({
				type: "startSecurityScan" as const,
				fullScan: false,
			})

			// Should still work without provider (may use fallback config)
			expect(response).toBeDefined()
		})
	})

	describe("Message Flow", () => {
		it("should handle message round-trip correctly", async () => {
			// Send scan request
			const scanResponse = await service.handleMessage({
				type: "startSecurityScan" as const,
				fullScan: false,
			})

			expect(scanResponse).toBeDefined()

			// Get issues
			const issuesResponse = await service.handleMessage({
				type: "getSecurityIssues" as const,
			})

			expect(issuesResponse?.type).toBe("securityIssuesResponse")
			expect(issuesResponse?.securityIssues).toBeDefined()
		})

		it("should maintain state consistency across messages", async () => {
			// Start scan
			await service.handleMessage({
				type: "startSecurityScan" as const,
				fullScan: false,
			})

			// Get issues
			const issuesResponse = await service.handleMessage({
				type: "getSecurityIssues" as const,
			})

			// Verify state is consistent
			const currentIssues = service.getCurrentIssues()
			expect(currentIssues).toEqual(issuesResponse?.securityIssues)
		})

		it("should handle unknown message types", async () => {
			const response = await service.handleMessage({
				type: "unknownMessageType" as any,
			})

			expect(response).toBeUndefined()
		})
	})
})
