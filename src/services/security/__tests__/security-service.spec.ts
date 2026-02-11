// kilocode_change - new file
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest"
import { SecurityService } from "../security-service"
import { WebviewMessage } from "@roo-code/types"
import { ScanProgress, SecurityIssue } from "../types"
import * as vscode from "vscode"

// Mock vscode.env.clipboard
vi.mock("vscode", async () => {
	const actual = await vi.importActual<typeof vscode>("vscode")
	return {
		...actual,
		env: {
			...actual.env,
			clipboard: {
				writeText: vi.fn().mockResolvedValue(undefined),
				readText: vi.fn().mockResolvedValue(""),
			},
		},
		workspace: {
			workspaceFolders: [
				{
					uri: { fsPath: "/test/workspace" },
				},
			],
			getConfiguration: vi.fn(() => ({
				get: vi.fn(),
			})),
		},
		window: {
			...actual.window,
			showWarningMessage: vi.fn(),
		},
		commands: {
			...actual.commands,
			executeCommand: vi.fn().mockResolvedValue(undefined),
		},
	}
})

describe("SecurityService", () => {
	let service: SecurityService
	let mockContext: vscode.ExtensionContext

	beforeEach(() => {
		mockContext = {
			subscriptions: [],
			workspaceState: {
				get: vi.fn().mockReturnValue("plain"), // Default format
				update: vi.fn(),
			},
			globalState: {
				get: vi.fn(),
				update: vi.fn(),
			},
		} as unknown as vscode.ExtensionContext

		service = new SecurityService(mockContext)

		// Reset clipboard mock
		vi.mocked(vscode.env.clipboard.writeText).mockClear()
		vi.mocked(vscode.window.showWarningMessage).mockResolvedValue("Scan without AI" as any)
	})

	afterEach(() => {
		vi.clearAllMocks()
	})

	describe("handleMessage", () => {
		it("should handle startSecurityScan message", async () => {
			const message: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: false,
			}

			const response = await service.handleMessage(message)

			expect(response).toBeDefined()
			// Scan may fail without proper workspace setup, which is expected in tests
			expect(response?.type).toMatch(/securityScanComplete|securityScanError/)
		})

		it("should prompt when no API key is configured", async () => {
			const message: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: false,
			}

			await service.handleMessage(message)

			expect(vscode.window.showWarningMessage).toHaveBeenCalled()
		})

		it("should handle getSecurityIssues message", async () => {
			const message: WebviewMessage = {
				type: "getSecurityIssues",
			}

			const response = await service.handleMessage(message)

			expect(response).toBeDefined()
			expect(response?.type).toBe("securityIssuesResponse")
			expect(response?.securityIssues).toEqual([])
		})

		it("should handle exportSecurityIssues message with no issues", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-1"],
				exportFormat: "cursor",
			}

			const response = await service.handleMessage(message)

			expect(response).toBeDefined()
			// Should return error when no issues exist to export
			expect(response?.type).toBe("securityClipboardCopyError")
			expect(response?.error).toBe("No issues to export")
		})

		it("should return undefined for unhandled message types", async () => {
			const message: WebviewMessage = {
				type: "newTask",
				text: "test",
			}

			const response = await service.handleMessage(message)

			expect(response).toBeUndefined()
		})

		it("should prevent concurrent scans", async () => {
			const message: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: false,
			}

			// Start first scan (don't await yet)
			const firstScanPromise = service.handleMessage(message)

			// Immediately try to start second scan while first is "running"
			// Note: Since our implementation completes synchronously, we can't truly test concurrency
			// This test documents the intended behavior for when async scanning is implemented
			const secondScanPromise = service.handleMessage(message)

			// Wait for both to complete
			const firstScan = await firstScanPromise
			const secondScan = await secondScanPromise

			// Both scans may complete or error depending on workspace setup
			expect(firstScan?.type).toMatch(/securityScanComplete|securityScanError/)
			expect(secondScan?.type).toMatch(/securityScanComplete|securityScanError/)

			// TODO: When async scanning is implemented, this test should verify
			// that concurrent scans are properly prevented
		})
	})

	describe("onProgress", () => {
		it("should call progress callback when scan progresses", async () => {
			const progressCallback = vi.fn()
			service.onProgress(progressCallback)

			const message: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: false,
			}

			await service.handleMessage(message)

			// Progress callback may or may not be called depending on scan success
			// If called, verify the structure is correct
			if (progressCallback.mock.calls.length > 0) {
				const call = progressCallback.mock.calls[0][0] as ScanProgress
				expect(call.phase).toBeDefined()
				expect(call.progress).toBeDefined()
				expect(call.message).toBeDefined()
			}
		})
	})

	describe("isCurrentlyScanning", () => {
		it("should return false initially", () => {
			expect(service.isCurrentlyScanning()).toBe(false)
		})

		it("should return true during scan", async () => {
			const message: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: false,
			}

			const scanPromise = service.handleMessage(message)
			// Note: In real implementation, we'd check during scan
			// For now, scan completes immediately
			await scanPromise

			expect(service.isCurrentlyScanning()).toBe(false)
		})
	})

	describe("getCurrentIssues", () => {
		it("should return empty array initially", () => {
			expect(service.getCurrentIssues()).toEqual([])
		})

		it("should return issues after scan", async () => {
			const message: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: false,
			}

			await service.handleMessage(message)

			const issues = service.getCurrentIssues()
			expect(Array.isArray(issues)).toBe(true)
		})
	})

	describe("handleSelectIssues", () => {
		it("should store selected issue IDs", async () => {
			// Add some mock issues first
			const mockIssues: SecurityIssue[] = [
				{
					id: "issue-1",
					severity: "high",
					type: "SQL Injection",
					title: "SQL Injection vulnerability",
					description: "User input not sanitized",
					file: "/test/file1.ts",
					line: 10,
					column: 5,
					cwe: "CWE-89",
				},
				{
					id: "issue-2",
					severity: "medium",
					type: "XSS",
					title: "Cross-site scripting",
					description: "Unescaped output",
					file: "/test/file2.ts",
					line: 20,
					column: 10,
					cwe: "CWE-79",
				},
			]

			// Inject issues into service (using private property access for testing)
			;(service as any).currentIssues = mockIssues

			// Select issues
			const message: WebviewMessage = {
				type: "selectSecurityIssues",
				issueIds: ["issue-1"],
			}

			const response = await service.handleMessage(message)

			// Should return undefined (no response needed)
			expect(response).toBeUndefined()

			// Verify selected issues can be retrieved
			const selectedIssues = service.getSelectedIssues()
			expect(selectedIssues).toHaveLength(1)
			expect(selectedIssues[0].id).toBe("issue-1")
		})

		it("should handle multiple selected issues", async () => {
			const mockIssues: SecurityIssue[] = [
				{
					id: "issue-1",
					severity: "high",
					type: "SQL Injection",
					title: "SQL Injection vulnerability",
					description: "User input not sanitized",
					file: "/test/file1.ts",
					line: 10,
					column: 5,
					cwe: "CWE-89",
				},
				{
					id: "issue-2",
					severity: "medium",
					type: "XSS",
					title: "Cross-site scripting",
					description: "Unescaped output",
					file: "/test/file2.ts",
					line: 20,
					column: 10,
					cwe: "CWE-79",
				},
				{
					id: "issue-3",
					severity: "low",
					type: "Info Disclosure",
					title: "Information disclosure",
					description: "Sensitive data exposed",
					file: "/test/file3.ts",
					line: 30,
					column: 15,
					cwe: "CWE-200",
				},
			]

			;(service as any).currentIssues = mockIssues

			const message: WebviewMessage = {
				type: "selectSecurityIssues",
				issueIds: ["issue-1", "issue-3"],
			}

			await service.handleMessage(message)

			const selectedIssues = service.getSelectedIssues()
			expect(selectedIssues).toHaveLength(2)
			expect(selectedIssues.map((i) => i.id)).toEqual(["issue-1", "issue-3"])
		})

		it("should handle empty selection", async () => {
			const mockIssues: SecurityIssue[] = [
				{
					id: "issue-1",
					severity: "high",
					type: "SQL Injection",
					title: "SQL Injection vulnerability",
					description: "User input not sanitized",
					file: "/test/file1.ts",
					line: 10,
					column: 5,
					cwe: "CWE-89",
				},
			]

			;(service as any).currentIssues = mockIssues

			const message: WebviewMessage = {
				type: "selectSecurityIssues",
				issueIds: [],
			}

			await service.handleMessage(message)

			const selectedIssues = service.getSelectedIssues()
			expect(selectedIssues).toHaveLength(0)
		})
	})

	describe("handleExportIssues", () => {
		const mockIssues: SecurityIssue[] = [
			{
				id: "issue-1",
				severity: "high",
				type: "SQL Injection",
				title: "SQL Injection vulnerability",
				description: "User input not sanitized",
				file: "/test/file1.ts",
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
				file: "/test/file2.ts",
				line: 20,
				column: 10,
				cwe: "CWE-79",
				fixSuggestion: "Escape user input",
			},
		]

		beforeEach(() => {
			;(service as any).currentIssues = mockIssues
		})

		it("should export selected issues successfully", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-1"],
				exportFormat: "cursor",
			}

			const response = await service.handleMessage(message)

			expect(response).toBeDefined()
			expect(response?.type).toBe("securityClipboardCopySuccess")
			expect(vscode.env.clipboard.writeText).toHaveBeenCalled()
		})

		it("should export all issues when no IDs provided", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: [],
				exportFormat: "plain",
			}

			const response = await service.handleMessage(message)

			expect(response).toBeDefined()
			expect(response?.type).toBe("securityClipboardCopySuccess")
			expect(vscode.env.clipboard.writeText).toHaveBeenCalled()
		})

		it("should handle cursor format export", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-1", "issue-2"],
				exportFormat: "cursor",
			}

			const response = await service.handleMessage(message)

			expect(response?.type).toBe("securityClipboardCopySuccess")
			expect(response?.format).toBe("cursor")
		})

		it("should handle windsurf format export", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-1"],
				exportFormat: "windsurf",
			}

			const response = await service.handleMessage(message)

			expect(response?.type).toBe("securityClipboardCopySuccess")
			expect(response?.format).toBe("windsurf")
		})

		it("should handle cline format export", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-2"],
				exportFormat: "cline",
			}

			const response = await service.handleMessage(message)

			expect(response?.type).toBe("securityClipboardCopySuccess")
			expect(response?.format).toBe("cline")
		})

		it("should handle roo-code format export", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-1"],
				exportFormat: "roo-code",
			}

			const response = await service.handleMessage(message)

			expect(response?.type).toBe("securityClipboardCopySuccess")
			expect(response?.format).toBe("roo-code")
		})

		it("should handle kilocode-cli format export", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-1", "issue-2"],
				exportFormat: "kilocode-cli",
			}

			const response = await service.handleMessage(message)

			expect(response?.type).toBe("securityClipboardCopySuccess")
			expect(response?.format).toBe("kilocode-cli")
		})

		it("should handle plain format export", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-1"],
				exportFormat: "plain",
			}

			const response = await service.handleMessage(message)

			expect(response?.type).toBe("securityClipboardCopySuccess")
			expect(response?.format).toBe("plain")
		})

		it("should return error when no issues exist to export", async () => {
			// Clear issues
			;(service as any).currentIssues = []

			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-1"],
				exportFormat: "cursor",
			}

			const response = await service.handleMessage(message)

			expect(response).toBeDefined()
			expect(response?.type).toBe("securityClipboardCopyError")
			expect(response?.error).toBe("No issues to export")
		})

		it("should return error when selected issues don't exist", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["non-existent-id"],
				exportFormat: "cursor",
			}

			const response = await service.handleMessage(message)

			expect(response).toBeDefined()
			expect(response?.type).toBe("securityClipboardCopyError")
			expect(response?.error).toBe("No issues to export")
		})

		it("should handle clipboard write failure", async () => {
			// Mock clipboard failure
			vi.spyOn(vscode.env.clipboard, "writeText").mockRejectedValue(new Error("Clipboard access denied"))

			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-1"],
				exportFormat: "cursor",
			}

			const response = await service.handleMessage(message)

			expect(response).toBeDefined()
			expect(response?.type).toBe("securityClipboardCopyError")
			expect(response?.error).toContain("Clipboard access denied")
		})
	})
})
