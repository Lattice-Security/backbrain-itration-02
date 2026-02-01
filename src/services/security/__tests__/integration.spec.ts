// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { SecurityService } from "../security-service"
import * as vscode from "vscode"

describe("SecurityService Integration", () => {
	let service: SecurityService
	let mockContext: vscode.ExtensionContext
	let mockProvider: any

	beforeEach(() => {
		mockContext = {
			subscriptions: [],
			workspaceState: {
				get: vi.fn(),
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
	})

	describe("Provider Integration", () => {
		it("should get provider settings from ClineProvider", async () => {
			const message = {
				type: "startSecurityScan" as const,
				fullScan: false,
			}

			// This should not throw an error about missing provider settings
			const response = await service.handleMessage(message)

			expect(response).toBeDefined()
			expect(mockProvider.getState).toHaveBeenCalled()
		})

		it("should handle scan with provider settings", async () => {
			const message = {
				type: "startSecurityScan" as const,
				fullScan: false,
			}

			const response = await service.handleMessage(message)

			// Should complete successfully with provider settings
			expect(response?.type).toBe("securityScanComplete")
		})
	})

	describe("Message Flow", () => {
		it("should forward progress events", async () => {
			const progressCallback = vi.fn()
			service.onProgress(progressCallback)

			const message = {
				type: "startSecurityScan" as const,
				fullScan: false,
			}

			await service.handleMessage(message)

			// Progress callback should be called during scan
			expect(progressCallback).toHaveBeenCalled()
		})

		it("should handle getSecurityIssues message", async () => {
			const message = {
				type: "getSecurityIssues" as const,
			}

			const response = await service.handleMessage(message)

			expect(response?.type).toBe("securityIssuesResponse")
			expect(response?.securityIssues).toBeDefined()
		})
	})
})
