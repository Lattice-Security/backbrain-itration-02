import { describe, expect, it } from "vitest"
import { promises as fs } from "fs"
import * as path from "path"
import { tmpdir } from "os"
import { mkdtemp } from "fs/promises"
import { collectRepoFacts, deriveReviewAreas, normalizeStaticFindings } from "../agentic-repo-facts"

describe("agentic-repo-facts", () => {
	it("collects bounded high-signal repo facts", async () => {
		const root = await mkdtemp(path.join(tmpdir(), "agentic-facts-"))
		await fs.writeFile(path.join(root, "README.md"), "hello world")
		await fs.writeFile(path.join(root, "package.json"), '{"name":"test"}')
		await fs.mkdir(path.join(root, "docs"))
		await fs.writeFile(path.join(root, "docs", "architecture.md"), "architecture")

		const facts = await collectRepoFacts(root, ["src/index.ts"])

		expect(facts.topLevelEntries).toContain("README.md")
		expect(facts.changedFiles).toEqual(["src/index.ts"])
		expect(facts.snippets.map((snippet) => snippet.relativePath)).toEqual(
			expect.arrayContaining(["README.md", "package.json", "docs/architecture.md"]),
		)
	})

	it("derives review areas ordered by severity with fallback", () => {
		const areas = deriveReviewAreas({
			repoSummary: "repo",
			architectureSummary: "arch",
			trustBoundaries: [],
			sensitiveAssets: [],
			majorFeatures: [
				{
					title: "Low risk",
					severity: "low",
					rationale: "low",
					relevantPaths: [],
					focusQuestions: [],
				},
				{
					title: "Critical risk",
					severity: "critical",
					rationale: "critical",
					relevantPaths: [],
					focusQuestions: [],
				},
			],
		})

		expect(areas[0]?.title).toBe("Critical risk")
		expect(
			deriveReviewAreas({
				repoSummary: "repo",
				architectureSummary: "arch",
				trustBoundaries: [],
				sensitiveAssets: [],
				majorFeatures: [],
			})[0]?.title,
		).toBe("Repository-wide trust boundaries")
	})

	it("normalizes static issues for aggregation", () => {
		const findings = normalizeStaticFindings([
			{
				id: "1",
				severity: "high",
				type: "Semgrep SQL Injection",
				title: "SQL Injection",
				description: "unsanitized query",
				file: "src/db.ts",
				line: 10,
			},
		])

		expect(findings).toEqual([
			expect.objectContaining({
				tool: "semgrep",
				title: "SQL Injection",
				file: "src/db.ts",
				line: 10,
			}),
		])
	})
})
