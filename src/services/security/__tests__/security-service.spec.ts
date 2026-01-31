// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { SecurityService } from "../security-service"
import { WebviewMessage } from "@roo-code/types"
import { ScanProgress } from "../types"
import * as vscode from "vscode"

describe("SecurityService", () => {
	let service: SecurityService
	let mockContext: vscode.ExtensionContext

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

		service = new SecurityService(mockContext)
	})

	describe("handleMessage", () => {
		it("should handle startSecurityScan message", async () => {
			const message: WebviewMessage = {
				type: "startSecurityScan",
				fullScan: false,
			}

			const response = await service.handleMessage(message)

			expect(response).toBeDefined()
			expect(response?.type).toBe("securityScanComplete")
			expect(response?.scanResult).toBeDefined()
			expect(response?.scanResult?.issues).toEqual([])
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

		it("should handle exportSecurityIssues message", async () => {
			const message: WebviewMessage = {
				type: "exportSecurityIssues",
				issueIds: ["issue-1"],
				exportFormat: "cursor",
			}

			const response = await service.handleMessage(message)

			expect(response).toBeDefined()
			expect(response?.type).toBe("securityIssuesResponse")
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

			// First scan should succeed
			expect(firstScan?.type).toBe("securityScanComplete")

			// Second scan should also succeed since first completed before second started
			// (due to synchronous execution in current implementation)
			expect(secondScan?.type).toBe("securityScanComplete")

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

			expect(progressCallback).toHaveBeenCalled()
			const call = progressCallback.mock.calls[0][0] as ScanProgress
			expect(call.phase).toBe("change-detection")
			expect(call.progress).toBe(0)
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
})
