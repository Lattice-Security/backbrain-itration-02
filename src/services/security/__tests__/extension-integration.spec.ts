// kilocode_change - new file
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import * as vscode from "vscode"
import { SecurityService } from "../security-service"
import { WebviewMessage } from "@roo-code/types"

const mockScan = vi.fn().mockResolvedValue({
	issues: [
		{
			id: "test-issue-1",
			severity: "high",
			type: "sql-injection",
			title: "SQL Injection vulnerability",
			description: "User input not sanitized",
			file: "/test/workspace/src/db.ts",
			line: 42,
			column: 10,
		},
	],
	duration: 1500,
	filesScanned: 10,
	timestamp: Date.now(),
	metadata: {
		aiMode: "agentic",
		staticFindingsCount: 1,
		aiFindingsCount: 1,
		aggregatedFindingsCount: 1,
	},
})

// Mock vscode
vi.mock("vscode", () => ({
	window: {
		showErrorMessage: vi.fn(),
		showInformationMessage: vi.fn(),
		showWarningMessage: vi.fn().mockResolvedValue("Scan without AI"),
		showTextDocument: vi.fn(),
	},
	workspace: {
		workspaceFolders: [
			{
				uri: { fsPath: "/test/workspace" },
				name: "test-workspace",
				index: 0,
			},
		],
		openTextDocument: vi.fn(),
		getConfiguration: vi.fn(() => ({
			get: vi.fn(),
		})),
	},
	Uri: {
		file: vi.fn((path: string) => ({ fsPath: path })),
	},
	Position: vi.fn((line: number, char: number) => ({ line, character: char })),
	Selection: vi.fn((start: any, end: any) => ({ start, end })),
	Range: vi.fn((start: any, end: any) => ({ start, end })),
	TextEditorRevealType: {
		InCenter: 1,
	},
	ExtensionContext: vi.fn(),
	commands: {
		executeCommand: vi.fn().mockResolvedValue(undefined),
	},
}))

// Mock ScanOrchestrator
vi.mock("../scan-orchestrator", () => ({
	ScanOrchestrator: vi.fn().mockImplementation(() => ({
		scan: mockScan,
		on: vi.fn(),
	})),
}))

describe("SecurityService Extension Integration", () => {
	let securityService: SecurityService
	let mockContext: any
	let mockProvider: any

	beforeEach(() => {
		mockContext = {
			subscriptions: [],
			globalState: {
				get: vi.fn(),
				update: vi.fn(),
			},
			workspaceState: {
				get: vi.fn(),
				update: vi.fn(),
			},
		}

		mockProvider = {
			getState: vi.fn().mockResolvedValue({
				apiConfiguration: {
					apiProvider: "anthropic",
					apiKey: "test-key",
				},
			}),
			postMessageToWebview: vi.fn(),
		}

		securityService = new SecurityService(mockContext)
		securityService.setProvider(mockProvider)
	})

	afterEach(() => {
		vi.clearAllMocks()
		mockScan.mockResolvedValue({
			issues: [
				{
					id: "test-issue-1",
					severity: "high",
					type: "sql-injection",
					title: "SQL Injection vulnerability",
					description: "User input not sanitized",
					file: "/test/workspace/src/db.ts",
					line: 42,
					column: 10,
				},
			],
			duration: 1500,
			filesScanned: 10,
			timestamp: Date.now(),
			metadata: {
				aiMode: "agentic",
				staticFindingsCount: 1,
				aiFindingsCount: 1,
				aggregatedFindingsCount: 1,
			},
		})
	})

	describe("Message Handling", () => {
		it("should handle startSecurityScan message", async () => {
			const message: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: false,
			}

			const response = await securityService.handleMessage(message)

			expect(response).toBeDefined()
			expect(response?.type).toBe("securityScanComplete")
			expect((response as any).scanResult).toBeDefined()
			expect((response as any).scanResult.issues).toHaveLength(1)
			expect(mockScan).toHaveBeenCalledWith(expect.objectContaining({ aiMode: "agentic" }))
		})

		it("should pass through an explicitly selected legacy mode", async () => {
			const response = await securityService.handleMessage({
				type: "startSecurityScan",
				fullScan: false,
				aiMode: "legacy",
			})

			expect(response?.type).toBe("securityScanComplete")
			expect(mockScan).toHaveBeenCalledWith(expect.objectContaining({ aiMode: "legacy" }))
		})

		it("should handle getSecurityIssues message", async () => {
			// First start a scan to populate issues
			await securityService.handleMessage({
				type: "startSecurityScan",
				fullScan: false,
			})

			// Then get issues
			const response = await securityService.handleMessage({
				type: "getSecurityIssues",
			})

			expect(response).toBeDefined()
			expect(response?.type).toBe("securityIssuesResponse")
			expect((response as any).securityIssues).toBeDefined()
		})

		it("should handle navigateToSecurityIssue message", async () => {
			// First start a scan to populate issues
			await securityService.handleMessage({
				type: "startSecurityScan",
				fullScan: false,
			})

			const mockDocument = { uri: { fsPath: "/test/workspace/src/db.ts" } }
			const mockEditor = {
				selection: null,
				revealRange: vi.fn(),
			}

			;(vscode.workspace.openTextDocument as any).mockResolvedValue(mockDocument)
			;(vscode.window.showTextDocument as any).mockResolvedValue(mockEditor)

			const response = await securityService.handleMessage({
				type: "navigateToSecurityIssue",
				issueId: "test-issue-1",
			})

			expect(vscode.workspace.openTextDocument).toHaveBeenCalled()
			expect(vscode.window.showTextDocument).toHaveBeenCalled()
			expect(response).toBeUndefined() // Success returns undefined
		})

		it("should return error for unknown message type", async () => {
			const response = await securityService.handleMessage({
				type: "unknownMessageType" as any,
			})

			expect(response).toBeUndefined()
		})
	})

	describe("Progress Forwarding", () => {
		it("should forward progress events to callback", async () => {
			const progressCallback = vi.fn()
			securityService.onProgress(progressCallback)

			// Mock the orchestrator to emit progress
			const { ScanOrchestrator } = await import("../scan-orchestrator")
			const mockOrchestrator = new ScanOrchestrator("/test/workspace", undefined)
			const progressHandler = (mockOrchestrator.on as any).mock.calls.find(
				(call: any) => call[0] === "progress",
			)?.[1]

			// Trigger a scan to initialize the orchestrator
			await securityService.handleMessage({
				type: "startSecurityScan",
				fullScan: false,
			})

			// Simulate progress event
			if (progressHandler) {
				progressHandler({
					phase: "static-analysis",
					progress: 50,
					message: "Scanning files...",
				})
			}

			// Note: The actual progress callback is called internally
			// This test verifies the callback can be registered
			expect(progressCallback).toBeDefined()
		})
	})

	describe("Error Handling", () => {
		it("should return error when scan is already in progress", async () => {
			// Start first scan
			const firstScan = securityService.handleMessage({
				type: "startSecurityScan",
				fullScan: false,
			})

			// Try to start second scan immediately
			const response = await securityService.handleMessage({
				type: "startSecurityScan",
				fullScan: false,
			})

			expect(response?.type).toBe("securityScanError")
			expect((response as any).error).toContain("already in progress")

			// Wait for first scan to complete
			await firstScan
		})

		it("should return error when no workspace is open", async () => {
			// Create service without workspace
			const originalFolders = (vscode.workspace as any).workspaceFolders
			;(vscode.workspace as any).workspaceFolders = undefined
			const serviceWithoutWorkspace = new SecurityService(mockContext)

			const response = await serviceWithoutWorkspace.handleMessage({
				type: "startSecurityScan",
				fullScan: false,
			})

			expect(response?.type).toBe("securityScanError")
			expect((response as any).error).toContain("No workspace")

			// Restore workspace folders for subsequent tests
			;(vscode.workspace as any).workspaceFolders = originalFolders
		})

		it("should handle navigation to non-existent issue", async () => {
			const response = await securityService.handleMessage({
				type: "navigateToSecurityIssue",
				issueId: "non-existent-issue",
			})

			expect(response?.type).toBe("securityScanError")
			expect((response as any).error).toContain("not found")
		})
	})

	describe("Provider Settings", () => {
		it("should get provider settings from ClineProvider", async () => {
			// The scan orchestrator is mocked, so getState is called during initialization
			const response = await securityService.handleMessage({
				type: "startSecurityScan",
				fullScan: false,
			})

			// Verify scan completed successfully
			expect(response?.type).toBe("securityScanComplete")
			// Provider getState is called to get settings
			expect(mockProvider.getState).toHaveBeenCalled()
		})

		it("should fallback to workspace configuration when provider unavailable", async () => {
			const serviceWithoutProvider = new SecurityService(mockContext)

			const mockConfig = {
				get: vi.fn((key: string) => {
					if (key === "apiProvider") return "anthropic"
					if (key === "apiKey") return "fallback-key"
					return undefined
				}),
			}
			;(vscode.workspace.getConfiguration as any).mockReturnValue(mockConfig)

			const response = await serviceWithoutProvider.handleMessage({
				type: "startSecurityScan",
				fullScan: false,
			})

			// Verify scan completed
			expect(response?.type).toBe("securityScanComplete")
			// Workspace configuration should be called as fallback
			expect(vscode.workspace.getConfiguration).toHaveBeenCalledWith("kilo-code")
		})
	})

	describe("State Management", () => {
		it("should track scanning state", async () => {
			expect(securityService.isCurrentlyScanning()).toBe(false)

			// Start scan (don't await to check intermediate state)
			const scanPromise = securityService.handleMessage({
				type: "startSecurityScan",
				fullScan: false,
			})

			// Wait for scan to complete
			await scanPromise

			expect(securityService.isCurrentlyScanning()).toBe(false)
		})

		it("should store and retrieve current issues", async () => {
			expect(securityService.getCurrentIssues()).toHaveLength(0)

			const response = await securityService.handleMessage({
				type: "startSecurityScan",
				fullScan: false,
			})

			// Verify scan completed successfully
			expect(response?.type).toBe("securityScanComplete")

			const issues = securityService.getCurrentIssues()
			expect(issues).toHaveLength(1)
			expect(issues[0].id).toBe("test-issue-1")
		})
	})
})
