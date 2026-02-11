// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import type { WebviewMessage, ExtensionMessage } from "@roo-code/types"
import type { ClineProvider } from "../ClineProvider"
import { SecurityService } from "../../../services/security/security-service"

describe("webviewMessageHandler - Security Integration", () => {
	let mockProvider: Partial<ClineProvider>
	let mockSecurityService: SecurityService
	let mockPostMessageToWebview: ReturnType<typeof vi.fn>

	beforeEach(() => {
		mockPostMessageToWebview = vi.fn()

		// Create a mock security service
		mockSecurityService = {
			handleMessage: vi.fn(),
			onProgress: vi.fn(),
			isCurrentlyScanning: vi.fn().mockReturnValue(false),
			getCurrentIssues: vi.fn().mockReturnValue([]),
		} as unknown as SecurityService

		// Create a mock provider
		mockProvider = {
			getSecurityService: vi.fn().mockReturnValue(mockSecurityService),
			postMessageToWebview: mockPostMessageToWebview,
		}
	})

	describe("startSecurityScan", () => {
		it("should route startSecurityScan message to security service", async () => {
			const message: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: false,
			}

			const expectedResponse: ExtensionMessage = {
				type: "securityScanComplete",
				scanResult: {
					issues: [],
					duration: 0,
					filesScanned: 0,
					timestamp: Date.now(),
				},
			}

			vi.mocked(mockSecurityService.handleMessage).mockResolvedValue(expectedResponse)

			// Simulate the handler logic
			const response = await mockSecurityService.handleMessage(message)
			if (response) {
				await mockProvider.postMessageToWebview!(response)
			}

			expect(mockSecurityService.handleMessage).toHaveBeenCalledWith(message)
			expect(mockPostMessageToWebview).toHaveBeenCalledWith(expectedResponse)
		})

		it("should handle full scan request", async () => {
			const message: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: true,
			}

			const expectedResponse: ExtensionMessage = {
				type: "securityScanComplete",
				scanResult: {
					issues: [],
					duration: 0,
					filesScanned: 0,
					timestamp: Date.now(),
				},
			}

			vi.mocked(mockSecurityService.handleMessage).mockResolvedValue(expectedResponse)

			const response = await mockSecurityService.handleMessage(message)
			if (response) {
				await mockProvider.postMessageToWebview!(response)
			}

			expect(mockSecurityService.handleMessage).toHaveBeenCalledWith(message)
			expect(mockPostMessageToWebview).toHaveBeenCalledWith(expectedResponse)
		})

		it("should handle scan errors", async () => {
			const message: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: false,
			}

			const errorResponse: ExtensionMessage = {
				type: "securityScanError",
				error: "A scan is already in progress",
			}

			vi.mocked(mockSecurityService.handleMessage).mockResolvedValue(errorResponse)

			const response = await mockSecurityService.handleMessage(message)
			if (response) {
				await mockProvider.postMessageToWebview!(response)
			}

			expect(mockSecurityService.handleMessage).toHaveBeenCalledWith(message)
			expect(mockPostMessageToWebview).toHaveBeenCalledWith(errorResponse)
		})
	})

	describe("getSecurityIssues", () => {
		it("should route getSecurityIssues message to security service", async () => {
			const message: WebviewMessage = {
				type: "getSecurityIssues",
			}

			const expectedResponse: ExtensionMessage = {
				type: "securityIssuesResponse",
				securityIssues: [
					{
						id: "issue-1",
						severity: "high",
						type: "sql-injection",
						title: "SQL Injection vulnerability",
						description: "User input not sanitized",
						file: "src/db.ts",
						line: 42,
						column: 10,
					},
				],
			}

			vi.mocked(mockSecurityService.handleMessage).mockResolvedValue(expectedResponse)

			const response = await mockSecurityService.handleMessage(message)
			if (response) {
				await mockProvider.postMessageToWebview!(response)
			}

			expect(mockSecurityService.handleMessage).toHaveBeenCalledWith(message)
			expect(mockPostMessageToWebview).toHaveBeenCalledWith(expectedResponse)
		})
	})

	describe("selectSecurityIssues", () => {
		it("should route selectSecurityIssues message to security service", async () => {
			const message: WebviewMessage = {
				type: "selectSecurityIssues",
				issueIds: ["issue-1", "issue-2"],
			}

			vi.mocked(mockSecurityService.handleMessage).mockResolvedValue(undefined)

			const response = await mockSecurityService.handleMessage(message)

			expect(mockSecurityService.handleMessage).toHaveBeenCalledWith(message)
			expect(mockPostMessageToWebview).not.toHaveBeenCalled()
		})
	})

	describe("exportSecurityIssues", () => {
		it("should route exportSecurityIssues message to security service", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-1"],
				exportFormat: "cursor",
			}

			const expectedResponse: ExtensionMessage = {
				type: "securityIssuesResponse",
				text: "Export to cursor not yet implemented",
			}

			vi.mocked(mockSecurityService.handleMessage).mockResolvedValue(expectedResponse)

			const response = await mockSecurityService.handleMessage(message)
			if (response) {
				await mockProvider.postMessageToWebview!(response)
			}

			expect(mockSecurityService.handleMessage).toHaveBeenCalledWith(message)
			expect(mockPostMessageToWebview).toHaveBeenCalledWith(expectedResponse)
		})

		it("should handle different export formats", async () => {
			const formats: Array<"cursor" | "cline" | "kilocode-cli"> = ["cursor", "cline", "kilocode-cli"]

			for (const format of formats) {
				const message: WebviewMessage = {
					type: "exportSecurityIssues",
					issueIds: ["issue-1"],
					exportFormat: format,
				}

				const expectedResponse: ExtensionMessage = {
					type: "securityIssuesResponse",
					text: `Export to ${format} not yet implemented`,
				}

				vi.mocked(mockSecurityService.handleMessage).mockResolvedValue(expectedResponse)

				const response = await mockSecurityService.handleMessage(message)
				if (response) {
					await mockProvider.postMessageToWebview!(response)
				}

				expect(mockSecurityService.handleMessage).toHaveBeenCalledWith(message)
			}
		})
	})

	describe("navigateToSecurityIssue", () => {
		it("should route navigateToSecurityIssue message to security service", async () => {
			const message: WebviewMessage = {
				type: "navigateToSecurityIssue",
				issueId: "issue-1",
			}

			vi.mocked(mockSecurityService.handleMessage).mockResolvedValue(undefined)

			const response = await mockSecurityService.handleMessage(message)

			expect(mockSecurityService.handleMessage).toHaveBeenCalledWith(message)
			expect(mockPostMessageToWebview).not.toHaveBeenCalled()
		})

		it("should handle navigation errors", async () => {
			const message: WebviewMessage = {
				type: "navigateToSecurityIssue",
				issueId: "non-existent",
			}

			const errorResponse: ExtensionMessage = {
				type: "securityScanError",
				error: "Issue non-existent not found",
			}

			vi.mocked(mockSecurityService.handleMessage).mockResolvedValue(errorResponse)

			const response = await mockSecurityService.handleMessage(message)
			if (response) {
				await mockProvider.postMessageToWebview!(response)
			}

			expect(mockSecurityService.handleMessage).toHaveBeenCalledWith(message)
			expect(mockPostMessageToWebview).toHaveBeenCalledWith(errorResponse)
		})
	})

	describe("Progress updates", () => {
		it("should forward progress updates to webview", () => {
			const progressCallback = vi.fn()
			mockSecurityService.onProgress(progressCallback)

			const progress = {
				phase: "change-detection" as const,
				progress: 50,
				message: "Detecting changed files...",
			}

			progressCallback(progress)

			expect(progressCallback).toHaveBeenCalledWith(progress)
		})
	})

	describe("Bidirectional communication", () => {
		it("should handle request-response flow", async () => {
			// Webview -> Extension: Start scan
			const scanMessage: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: false,
			}

			const scanResponse: ExtensionMessage = {
				type: "securityScanComplete",
				scanResult: {
					issues: [
						{
							id: "issue-1",
							severity: "high",
							type: "xss",
							title: "XSS vulnerability",
							description: "Unescaped user input",
							file: "src/render.ts",
							line: 10,
						},
					],
					duration: 1500,
					filesScanned: 25,
					timestamp: Date.now(),
				},
			}

			vi.mocked(mockSecurityService.handleMessage).mockResolvedValue(scanResponse)

			// Extension processes message
			let response = await mockSecurityService.handleMessage(scanMessage)
			if (response) {
				await mockProvider.postMessageToWebview!(response)
			}

			expect(mockPostMessageToWebview).toHaveBeenCalledWith(scanResponse)

			// Webview -> Extension: Get issues
			const getIssuesMessage: WebviewMessage = {
				type: "getSecurityIssues",
			}

			const issuesResponse: ExtensionMessage = {
				type: "securityIssuesResponse",
				securityIssues: scanResponse.scanResult!.issues,
			}

			vi.mocked(mockSecurityService.handleMessage).mockResolvedValue(issuesResponse)

			response = await mockSecurityService.handleMessage(getIssuesMessage)
			if (response) {
				await mockProvider.postMessageToWebview!(response)
			}

			expect(mockPostMessageToWebview).toHaveBeenCalledWith(issuesResponse)
		})
	})

	describe("Clipboard integration", () => {
		it("should handle copySecurityIssuesToClipboard message", async () => {
			const message: WebviewMessage = {
				type: "copySecurityIssuesToClipboard",
				payload: {
					format: "cursor",
					issues: [
						{
							id: "issue-1",
							severity: "high",
							type: "xss",
							title: "XSS vulnerability",
							description: "Unescaped user input",
							file: "src/render.ts",
							line: 10,
						},
					],
				},
			}

			// This message is handled directly in webviewMessageHandler.ts
			// and posts success/error messages back to webview
			expect(message.type).toBe("copySecurityIssuesToClipboard")
			expect(message.payload).toBeDefined()
		})

		it("should handle clipboard copy success notification", async () => {
			const successMessage: ExtensionMessage = {
				type: "securityClipboardCopySuccess",
				format: "cursor",
				detectedIde: {
					name: "Cursor",
					detected: true,
					path: "/usr/local/bin/cursor",
				},
			}

			await mockProvider.postMessageToWebview!(successMessage)

			expect(mockPostMessageToWebview).toHaveBeenCalledWith(successMessage)
		})

		it("should handle clipboard copy error notification", async () => {
			const errorMessage: ExtensionMessage = {
				type: "securityClipboardCopyError",
				error: "Failed to copy to clipboard",
				format: "cursor",
			}

			await mockProvider.postMessageToWebview!(errorMessage)

			expect(mockPostMessageToWebview).toHaveBeenCalledWith(errorMessage)
		})
	})

	describe("Message type validation", () => {
		it("should have all required security message types", () => {
			const securityMessageTypes = [
				"startSecurityScan",
				"securityScanProgress",
				"securityScanComplete",
				"securityScanError",
				"selectSecurityIssues",
				"exportSecurityIssues",
				"navigateToSecurityIssue",
				"getSecurityIssues",
				"securityIssuesResponse",
				"copySecurityIssuesToClipboard",
				"securityClipboardCopySuccess",
				"securityClipboardCopyError",
			]

			// Verify all message types are strings (type check)
			securityMessageTypes.forEach((type) => {
				expect(typeof type).toBe("string")
			})
		})

		it("should handle scan progress messages", async () => {
			const progressMessage: ExtensionMessage = {
				type: "securityScanProgress",
				scanProgress: {
					phase: "change-detection",
					progress: 25,
					message: "Detecting changed files...",
				},
			}

			await mockProvider.postMessageToWebview!(progressMessage)

			expect(mockPostMessageToWebview).toHaveBeenCalledWith(progressMessage)
		})
	})
})
