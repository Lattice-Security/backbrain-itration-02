import { beforeEach, describe, expect, it, vi } from "vitest"
import { AgenticSecurityScanner } from "../agentic-scanner"

vi.mock("../../../utils/single-completion-handler", () => ({
	singleCompletionHandler: vi.fn(),
}))

import { singleCompletionHandler } from "../../../utils/single-completion-handler"

describe("AgenticSecurityScanner", () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it("aggregates static findings with reviewer outputs", async () => {
		vi.mocked(singleCompletionHandler)
			.mockResolvedValueOnce(
				JSON.stringify({
					repoSummary: "Test repo",
					architectureSummary: "Express API",
					trustBoundaries: ["HTTP request boundary"],
					sensitiveAssets: ["user data"],
					majorFeatures: [
						{
							title: "Authentication surface",
							severity: "high",
							rationale: "login flow",
							relevantPaths: ["src/auth.ts"],
							focusQuestions: ["Is auth bypassable?"],
						},
					],
				}),
			)
			.mockResolvedValueOnce(
				JSON.stringify({
					findings: [
						{
							title: "Missing auth check",
							body: "Route trusts caller input",
							severity: "high",
							type: "authorization",
							file: "src/auth.ts",
							line: 24,
							confidence: 0.8,
						},
					],
					overallExplanation: "Area review",
					overallConfidenceScore: 0.8,
				}),
			)
			.mockResolvedValueOnce(
				JSON.stringify({
					findings: [],
					overallExplanation: "No changed file issues",
					overallConfidenceScore: 0.6,
				}),
			)
			.mockResolvedValueOnce(
				JSON.stringify({
					findings: [],
					overallExplanation: "No cross-file issues",
					overallConfidenceScore: 0.6,
				}),
			)
			.mockResolvedValueOnce(
				JSON.stringify({
					findings: [
						{
							title: "SQL Injection",
							description: "Merged static and AI findings",
							severity: "critical",
							type: "sql-injection",
							file: "src/db.ts",
							line: 42,
							confidence: 0.95,
							sources: ["semgrep", "Authentication surface"],
						},
					],
					overallExplanation: "Merged findings",
					overallConfidenceScore: 0.9,
				}),
			)

		const scanner = new AgenticSecurityScanner({
			workspacePath: process.cwd(),
			providerSettings: { apiProvider: "anthropic", apiKey: "test-key" },
		})

		const result = await scanner.scan({
			filesToScan: ["src/db.ts"],
			changedFiles: ["src/db.ts"],
			staticIssues: [
				{
					id: "1",
					severity: "critical",
					type: "Semgrep SQL Injection",
					title: "SQL Injection",
					description: "raw static finding",
					file: "src/db.ts",
					line: 42,
				},
			],
		})

		expect(result.metadata.staticFindingsCount).toBe(1)
		expect(result.metadata.aiMode).toBe("agentic")
		expect(result.issues).toEqual([
			expect.objectContaining({
				title: "SQL Injection",
				file: "src/db.ts",
				line: 42,
				severity: "critical",
			}),
		])
		expect(vi.mocked(singleCompletionHandler)).toHaveBeenCalledTimes(5)
		const aggregatorPrompt = vi.mocked(singleCompletionHandler).mock.calls[4]?.[1]
		expect(aggregatorPrompt).toContain("Static findings JSON")
		expect(aggregatorPrompt).toContain("raw static finding")
	})

	it("deduplicates overlapping aggregated findings before returning issues", async () => {
		vi.mocked(singleCompletionHandler)
			.mockResolvedValueOnce(
				JSON.stringify({
					repoSummary: "Test repo",
					architectureSummary: "Express API",
					trustBoundaries: ["HTTP request boundary"],
					sensitiveAssets: ["user data"],
					majorFeatures: [],
				}),
			)
			.mockResolvedValueOnce(
				JSON.stringify({
					findings: [],
					overallExplanation: "No area issues",
					overallConfidenceScore: 0.4,
				}),
			)
			.mockResolvedValueOnce(
				JSON.stringify({
					findings: [],
					overallExplanation: "No changed file issues",
					overallConfidenceScore: 0.4,
				}),
			)
			.mockResolvedValueOnce(
				JSON.stringify({
					findings: [],
					overallExplanation: "No cross-file issues",
					overallConfidenceScore: 0.4,
				}),
			)
			.mockResolvedValueOnce(
				JSON.stringify({
					findings: [
						{
							title: "SQL Injection",
							description: "Short description",
							severity: "critical",
							type: "sql-injection",
							file: "src/db.ts",
							line: 42,
							confidence: 0.7,
							sources: ["semgrep"],
						},
						{
							title: "SQL Injection",
							description: "Longer merged description from corroborated sources",
							severity: "critical",
							type: "sql-injection",
							file: "src/db.ts",
							line: 42,
							confidence: 0.95,
							sources: ["cross-file-reviewer"],
						},
					],
					overallExplanation: "Merged findings",
					overallConfidenceScore: 0.9,
				}),
			)

		const scanner = new AgenticSecurityScanner({
			workspacePath: process.cwd(),
			providerSettings: { apiProvider: "anthropic", apiKey: "test-key" },
		})

		const result = await scanner.scan({
			filesToScan: ["src/db.ts"],
			changedFiles: ["src/db.ts"],
			staticIssues: [],
		})

		expect(result.issues).toHaveLength(1)
		expect(result.issues[0]).toEqual(
			expect.objectContaining({
				title: "SQL Injection",
				description: "Longer merged description from corroborated sources",
			}),
		)
	})
})
