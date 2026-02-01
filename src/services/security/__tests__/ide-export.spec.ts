// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { IdeExportService } from "../ide-export"
import type { SecurityIssue } from "../types"
import * as vscode from "vscode"

// Mock vscode module
vi.mock("vscode", () => ({
	window: {
		showInformationMessage: vi.fn(),
		showWarningMessage: vi.fn(),
		showErrorMessage: vi.fn(),
		createTerminal: vi.fn(() => ({
			sendText: vi.fn(),
			dispose: vi.fn(),
		})),
		showTextDocument: vi.fn(),
	},
	workspace: {
		openTextDocument: vi.fn(),
		workspaceFolders: [{ uri: { fsPath: "/test/workspace" } }],
	},
	env: {
		clipboard: {
			writeText: vi.fn(),
			readText: vi.fn(),
		},
	},
}))

describe("IdeExportService", () => {
	let service: IdeExportService
	let sampleIssue: SecurityIssue
	let mockContext: vscode.ExtensionContext

	beforeEach(() => {
		// Create mock context
		mockContext = {
			workspaceState: {
				get: vi.fn().mockReturnValue("plain"),
				update: vi.fn(),
			},
		} as any

		service = new IdeExportService(mockContext)
		sampleIssue = {
			id: "issue-1",
			severity: "high",
			type: "sql-injection",
			title: "SQL Injection Vulnerability",
			description: "User input is directly concatenated into SQL query without sanitization",
			file: "src/database/users.ts",
			line: 42,
			column: 15,
			cwe: "CWE-89",
			fixSuggestion: "Use parameterized queries or an ORM",
		}

		// Reset mocks
		vi.clearAllMocks()
	})

	describe("formatExplanation", () => {
		it("should format explanation for all IDE types", () => {
			const result = service.formatExplanation(sampleIssue)

			expect(result).toHaveProperty("cursor")
			expect(result).toHaveProperty("cline")
			expect(result).toHaveProperty("plain")
		})

		it("should include issue details in cursor format", () => {
			const result = service.formatExplanation(sampleIssue)

			expect(result.cursor).toContain("SQL Injection Vulnerability")
			expect(result.cursor).toContain("HIGH")
			expect(result.cursor).toContain("src/database/users.ts:42:15")
			expect(result.cursor).toContain("CWE-89")
			expect(result.cursor).toContain("Why is this a security concern?")
		})

		it("should format cline output as valid JSON", () => {
			const result = service.formatExplanation(sampleIssue)

			expect(() => JSON.parse(result.cline)).not.toThrow()
			const parsed = JSON.parse(result.cline)
			expect(parsed.task).toBe("explain_security_issue")
			expect(parsed.context.issue.id).toBe("issue-1")
		})

		it("should include plain text format", () => {
			const result = service.formatExplanation(sampleIssue)

			expect(result.plain).toContain("SQL Injection Vulnerability")
			expect(result.plain).toContain("HIGH")
			expect(result.plain).toContain("src/database/users.ts:42:15")
		})

		it("should handle issue without CWE", () => {
			const issueWithoutCWE: SecurityIssue = {
				...sampleIssue,
				cwe: undefined,
			}

			const result = service.formatExplanation(issueWithoutCWE)

			expect(result.cursor).not.toContain("CWE:")
			expect(result.plain).not.toContain("CWE:")
		})

		it("should handle issue without column", () => {
			const issueWithoutColumn: SecurityIssue = {
				...sampleIssue,
				column: undefined,
			}

			const result = service.formatExplanation(issueWithoutColumn)

			expect(result.cursor).toContain("src/database/users.ts:42")
			expect(result.cursor).not.toContain(":15")
		})

		it("should handle issue without fix suggestion", () => {
			const issueWithoutFix: SecurityIssue = {
				...sampleIssue,
				fixSuggestion: undefined,
			}

			const result = service.formatExplanation(issueWithoutFix)

			expect(result.cursor).not.toContain("Suggested Fix:")
		})
	})

	describe("formatFixRequest", () => {
		it("should format fix request for all IDE types", () => {
			const result = service.formatFixRequest(sampleIssue)

			expect(result).toHaveProperty("cursor")
			expect(result).toHaveProperty("cline")
			expect(result).toHaveProperty("plain")
		})

		it("should include fix instructions in cursor format", () => {
			const result = service.formatFixRequest(sampleIssue)

			expect(result.cursor).toContain("Security Issue Fix Request")
			expect(result.cursor).toContain("Please fix this security issue")
			expect(result.cursor).toContain("Explain what you changed")
			expect(result.cursor).toContain("Verify the fix doesn't break")
		})

		it("should format cline output as valid JSON with fix task", () => {
			const result = service.formatFixRequest(sampleIssue)

			const parsed = JSON.parse(result.cline)
			expect(parsed.task).toBe("fix_security_issue")
			expect(parsed.context.issue.id).toBe("issue-1")
			expect(parsed.context.instructions).toContain("Fix the security issue")
		})

		it("should include fix suggestion when available", () => {
			const result = service.formatFixRequest(sampleIssue)

			expect(result.cursor).toContain("Use parameterized queries or an ORM")
			expect(result.plain).toContain("Use parameterized queries or an ORM")
		})
	})

	describe("formatBatchFix", () => {
		let multipleIssues: SecurityIssue[]

		beforeEach(() => {
			multipleIssues = [
				{
					id: "issue-1",
					severity: "critical",
					type: "xss",
					title: "Cross-Site Scripting",
					description: "Unescaped user input in HTML",
					file: "src/views/profile.tsx",
					line: 10,
					fixSuggestion: "Use proper HTML escaping",
				},
				{
					id: "issue-2",
					severity: "high",
					type: "sql-injection",
					title: "SQL Injection",
					description: "Direct SQL concatenation",
					file: "src/database/users.ts",
					line: 42,
					fixSuggestion: "Use parameterized queries",
				},
				{
					id: "issue-3",
					severity: "medium",
					type: "weak-crypto",
					title: "Weak Cryptography",
					description: "Using MD5 for password hashing",
					file: "src/auth/password.ts",
					line: 25,
					fixSuggestion: "Use bcrypt or argon2",
				},
				{
					id: "issue-4",
					severity: "low",
					type: "info-disclosure",
					title: "Information Disclosure",
					description: "Verbose error messages",
					file: "src/api/error-handler.ts",
					line: 15,
				},
			]
		})

		it("should format batch fix for all IDE types", () => {
			const result = service.formatBatchFix(multipleIssues)

			expect(result).toHaveProperty("cursor")
			expect(result).toHaveProperty("cline")
			expect(result).toHaveProperty("plain")
		})

		it("should include issue count summary in cursor format", () => {
			const result = service.formatBatchFix(multipleIssues)

			expect(result.cursor).toContain("**Total Issues:** 4")
			expect(result.cursor).toContain("- Critical: 1")
			expect(result.cursor).toContain("- High: 1")
			expect(result.cursor).toContain("- Medium: 1")
			expect(result.cursor).toContain("- Low: 1")
		})

		it("should sort issues by severity (critical first)", () => {
			const result = service.formatBatchFix(multipleIssues)

			const cursorText = result.cursor
			const xssIndex = cursorText.indexOf("Cross-Site Scripting")
			const sqlIndex = cursorText.indexOf("SQL Injection")
			const cryptoIndex = cursorText.indexOf("Weak Cryptography")
			const infoIndex = cursorText.indexOf("Information Disclosure")

			expect(xssIndex).toBeLessThan(sqlIndex)
			expect(sqlIndex).toBeLessThan(cryptoIndex)
			expect(cryptoIndex).toBeLessThan(infoIndex)
		})

		it("should format cline output as valid JSON with batch task", () => {
			const result = service.formatBatchFix(multipleIssues)

			const parsed = JSON.parse(result.cline)
			expect(parsed.task).toBe("fix_security_issues_batch")
			expect(parsed.context.issues).toHaveLength(4)
			expect(parsed.context.summary.total).toBe(4)
			expect(parsed.context.summary.critical).toBe(1)
		})

		it("should include all issues in cline format sorted by severity", () => {
			const result = service.formatBatchFix(multipleIssues)

			const parsed = JSON.parse(result.cline)
			expect(parsed.context.issues[0].severity).toBe("critical")
			expect(parsed.context.issues[1].severity).toBe("high")
			expect(parsed.context.issues[2].severity).toBe("medium")
			expect(parsed.context.issues[3].severity).toBe("low")
		})

		it("should handle empty issues array", () => {
			const result = service.formatBatchFix([])

			expect(result.cursor).toContain("**Total Issues:** 0")
			expect(result.cursor).toContain("- Critical: 0")

			const parsed = JSON.parse(result.cline)
			expect(parsed.context.issues).toHaveLength(0)
			expect(parsed.context.summary.total).toBe(0)
		})

		it("should handle single issue", () => {
			const result = service.formatBatchFix([sampleIssue])

			expect(result.cursor).toContain("**Total Issues:** 1")
			const parsed = JSON.parse(result.cline)
			expect(parsed.context.issues).toHaveLength(1)
		})
	})

	describe("getExportContent", () => {
		it("should return cursor format for cursor IDE", () => {
			const formats = service.formatExplanation(sampleIssue)
			const content = service.getExportContent(formats, "cursor")

			expect(content).toBe(formats.cursor)
		})

		it("should return cursor format for antigravity IDE", () => {
			const formats = service.formatExplanation(sampleIssue)
			const content = service.getExportContent(formats, "antigravity")

			expect(content).toBe(formats.cursor)
		})

		it("should return cursor format for windsurf IDE", () => {
			const formats = service.formatExplanation(sampleIssue)
			const content = service.getExportContent(formats, "windsurf")

			expect(content).toBe(formats.cursor)
		})

		it("should return cline format for cline IDE", () => {
			const formats = service.formatExplanation(sampleIssue)
			const content = service.getExportContent(formats, "cline")

			expect(content).toBe(formats.cline)
		})

		it("should return cline format for roo-code IDE", () => {
			const formats = service.formatExplanation(sampleIssue)
			const content = service.getExportContent(formats, "roo-code")

			expect(content).toBe(formats.cline)
		})

		it("should return cline format for kilocode-cli IDE", () => {
			const formats = service.formatExplanation(sampleIssue)
			const content = service.getExportContent(formats, "kilocode-cli")

			expect(content).toBe(formats.cline)
		})
	})

	describe("severity formatting", () => {
		it("should format critical severity correctly", () => {
			const criticalIssue: SecurityIssue = {
				...sampleIssue,
				severity: "critical",
			}

			const result = service.formatExplanation(criticalIssue)
			expect(result.cursor).toContain("CRITICAL")
			expect(result.plain).toContain("CRITICAL")
		})

		it("should format low severity correctly", () => {
			const lowIssue: SecurityIssue = {
				...sampleIssue,
				severity: "low",
			}

			const result = service.formatExplanation(lowIssue)
			expect(result.cursor).toContain("LOW")
			expect(result.plain).toContain("LOW")
		})
	})

	describe("edge cases", () => {
		it("should handle very long descriptions", () => {
			const longDescription = "A".repeat(1000)
			const issueWithLongDesc: SecurityIssue = {
				...sampleIssue,
				description: longDescription,
			}

			const result = service.formatExplanation(issueWithLongDesc)
			expect(result.cursor).toContain(longDescription)
			expect(result.plain).toContain(longDescription)
		})

		it("should handle special characters in title", () => {
			const specialIssue: SecurityIssue = {
				...sampleIssue,
				title: 'SQL Injection with "quotes" and <tags>',
			}

			const result = service.formatExplanation(specialIssue)
			expect(result.cursor).toContain('SQL Injection with "quotes" and <tags>')
		})

		it("should handle file paths with spaces", () => {
			const spaceIssue: SecurityIssue = {
				...sampleIssue,
				file: "src/my folder/file name.ts",
			}

			const result = service.formatExplanation(spaceIssue)
			expect(result.cursor).toContain("src/my folder/file name.ts")
		})
	})

	describe("copyToClipboard", () => {
		it("should copy content to clipboard successfully", async () => {
			const formats = service.formatExplanation(sampleIssue)
			const result = await service.copyToClipboard(formats, { autoDetect: false })

			expect(result.success).toBe(true)
			expect(vscode.env.clipboard.writeText).toHaveBeenCalled()
		})

		it("should use preferred format from workspace state", async () => {
			mockContext.workspaceState.get = vi.fn().mockReturnValue("cursor")
			const formats = service.formatExplanation(sampleIssue)

			const result = await service.copyToClipboard(formats, { autoDetect: false })

			expect(result.format).toBe("cursor")
		})

		it("should override with preferred format option", async () => {
			const formats = service.formatExplanation(sampleIssue)
			const result = await service.copyToClipboard(formats, {
				autoDetect: false,
				preferredFormat: "cline",
			})

			expect(result.format).toBe("cline")
		})

		it("should sanitize sensitive information", async () => {
			const issueWithSecret: SecurityIssue = {
				...sampleIssue,
				description: 'API key: "sk-1234567890abcdefghij" found in code',
			}
			const formats = service.formatExplanation(issueWithSecret)

			await service.copyToClipboard(formats, { autoDetect: false })

			const copiedText = (vscode.env.clipboard.writeText as any).mock.calls[0][0]
			expect(copiedText).toContain("[REDACTED]")
			expect(copiedText).not.toContain("sk-1234567890abcdefghij")
		})

		it("should show notification after successful copy", async () => {
			const formats = service.formatExplanation(sampleIssue)
			await service.copyToClipboard(formats, { autoDetect: false })

			expect(vscode.window.showInformationMessage).toHaveBeenCalled()
		})

		it("should handle clipboard errors gracefully", async () => {
			;(vscode.env.clipboard.writeText as any).mockRejectedValueOnce(new Error("Clipboard error"))

			const formats = service.formatExplanation(sampleIssue)
			const result = await service.copyToClipboard(formats)

			expect(result.success).toBe(false)
			expect(result.error).toBe("Clipboard error")
		})
	})

	describe("detectExternalIde", () => {
		it("should detect no IDE when none are present", () => {
			const result = service.detectExternalIde()

			expect(result.detected).toBe(false)
			expect(result.name).toBe("Unknown")
		})

		// Note: IDE detection tests with environment variables are integration tests
		// and would require actual file system setup. Skipping for unit tests.
	})

	describe("getPreferredFormat and setPreferredFormat", () => {
		it("should get preferred format from workspace state", () => {
			mockContext.workspaceState.get = vi.fn().mockReturnValue("cursor")

			const format = service.getPreferredFormat()

			expect(format).toBe("cursor")
			expect(mockContext.workspaceState.get).toHaveBeenCalledWith(
				"kilocode.security.preferredExportFormat",
				"plain",
			)
		})

		it("should set preferred format in workspace state", async () => {
			await service.setPreferredFormat("cline")

			expect(mockContext.workspaceState.update).toHaveBeenCalledWith(
				"kilocode.security.preferredExportFormat",
				"cline",
			)
		})

		it("should default to plain format when not set", () => {
			mockContext.workspaceState.get = vi.fn().mockImplementation((key, defaultValue) => defaultValue)

			const format = service.getPreferredFormat()

			expect(format).toBe("plain")
		})
	})
})
