// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { SecurityAnalyst, type Finding, type CuratedContext } from "../security-analyst"
import type { AnalysisTask } from "../types"

describe("SecurityAnalyst", () => {
	let analyst: SecurityAnalyst
	const workspaceRoot = "/test/workspace"

	beforeEach(() => {
		analyst = new SecurityAnalyst({ workspaceRoot })
	})

	describe("analyzeForVibeCodeIssues", () => {
		it("should detect hardcoded secrets", async () => {
			const filePath = "test.ts"
			const content = `
const apiKey = "sk-1234567890"
const password = "mysecret"
			`
			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			const findings = await analyst.analyzeForVibeCodeIssues(filePath, content, context)

			expect(findings.length).toBeGreaterThan(0)
			expect(findings.some((f) => f.pattern === "hardcoded-secrets")).toBe(true)
			expect(findings.some((f) => f.severity === "critical")).toBe(true)
		})

		it("should detect missing input validation", async () => {
			const filePath = "api.ts"
			const content = `
app.post('/api/users', (req, res) => {
	const user = req.body
	db.save(user)
})
			`
			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			const findings = await analyst.analyzeForVibeCodeIssues(filePath, content, context)

			expect(findings.length).toBeGreaterThan(0)
			expect(findings.some((f) => f.pattern === "missing-input-validation")).toBe(true)
		})

		it("should detect SQL injection vulnerabilities", async () => {
			const filePath = "db.ts"
			const content = `
const userId = req.params.id
db.query(\`SELECT * FROM users WHERE id = \${userId}\`)
			`
			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			const findings = await analyst.analyzeForVibeCodeIssues(filePath, content, context)

			expect(findings.length).toBeGreaterThan(0)
			expect(findings.some((f) => f.pattern === "sql-injection")).toBe(true)
			expect(findings.some((f) => f.severity === "critical")).toBe(true)
		})

		it("should not flag environment variables as hardcoded secrets", async () => {
			const filePath = "config.ts"
			const content = `
const apiKey = process.env.API_KEY
const password = config.password
			`
			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			const findings = await analyst.analyzeForVibeCodeIssues(filePath, content, context)

			expect(findings.every((f) => f.pattern !== "hardcoded-secrets")).toBe(true)
		})
	})

	describe("extractPatterns", () => {
		it("should extract patterns from high-confidence findings", () => {
			const findings: Finding[] = [
				{
					id: "1",
					severity: "critical",
					title: "Hardcoded Secret",
					description: "API key is hardcoded",
					filePath: "file1.ts",
					line: 10,
					category: "vibe-code",
					pattern: "hardcoded-secrets",
					confidence: 0.9,
				},
				{
					id: "2",
					severity: "critical",
					title: "Hardcoded Secret",
					description: "Password is hardcoded",
					filePath: "file2.ts",
					line: 20,
					category: "vibe-code",
					pattern: "hardcoded-secrets",
					confidence: 0.95,
				},
				{
					id: "3",
					severity: "low",
					title: "Low confidence finding",
					description: "Maybe an issue",
					filePath: "file3.ts",
					line: 30,
					category: "general",
					pattern: "low-confidence-pattern",
					confidence: 0.5,
				},
			]

			const patterns = analyst.extractPatterns(findings)

			expect(patterns.length).toBe(1)
			expect(patterns[0].name).toBe("hardcoded-secrets")
			expect(patterns[0].examples).toContain("file1.ts")
			expect(patterns[0].examples).toContain("file2.ts")
			expect(patterns[0].severity).toBe("critical")
		})

		it("should not extract patterns from low-confidence findings", () => {
			const findings: Finding[] = [
				{
					id: "1",
					severity: "medium",
					title: "Possible issue",
					description: "Might be a problem",
					filePath: "file1.ts",
					line: 10,
					category: "general",
					pattern: "uncertain-pattern",
					confidence: 0.6,
				},
			]

			const patterns = analyst.extractPatterns(findings)

			expect(patterns.length).toBe(0)
		})

		it("should deduplicate file paths in pattern examples", () => {
			const findings: Finding[] = [
				{
					id: "1",
					severity: "high",
					title: "Issue 1",
					description: "Description",
					filePath: "file1.ts",
					line: 10,
					category: "test",
					pattern: "test-pattern",
					confidence: 0.9,
				},
				{
					id: "2",
					severity: "high",
					title: "Issue 2",
					description: "Description",
					filePath: "file1.ts",
					line: 20,
					category: "test",
					pattern: "test-pattern",
					confidence: 0.9,
				},
			]

			const patterns = analyst.extractPatterns(findings)

			expect(patterns.length).toBe(1)
			expect(patterns[0].examples.length).toBe(1)
			expect(patterns[0].examples[0]).toBe("file1.ts")
		})
	})

	describe("analyze", () => {
		it("should analyze files and return results", async () => {
			const task: AnalysisTask = {
				id: "4.4",
				name: "Test analysis",
				flowName: "Test Flow",
				contextRequired: ["test.ts"],
				dependencies: [],
			}

			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			// Mock file reading
			vi.spyOn(analyst as any, "readFile").mockResolvedValue(`
const apiKey = "sk-test-key"
			`)

			const result = await analyst.analyze(task, context)

			expect(result).toBeDefined()
			expect(result.findings).toBeDefined()
			expect(result.patterns).toBeDefined()
			expect(result.duration).toBeGreaterThanOrEqual(0)
			expect(result.filesAnalyzed).toBeGreaterThanOrEqual(0)
		})

		it("should handle file read errors gracefully", async () => {
			const task: AnalysisTask = {
				id: "4.4",
				name: "Test analysis",
				flowName: "Test Flow",
				contextRequired: ["nonexistent.ts"],
				dependencies: [],
			}

			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			// Mock file reading to throw error
			vi.spyOn(analyst as any, "readFile").mockRejectedValue(new Error("File not found"))

			const result = await analyst.analyze(task, context)

			expect(result).toBeDefined()
			expect(result.findings).toEqual([])
			expect(result.filesAnalyzed).toBe(0)
		})

		it("should skip non-file paths in context", async () => {
			const task: AnalysisTask = {
				id: "4.4",
				name: "Test analysis",
				flowName: "Test Flow",
				contextRequired: ["src/services", "packages/core"], // directories, not files
				dependencies: [],
			}

			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			const result = await analyst.analyze(task, context)

			expect(result).toBeDefined()
			expect(result.filesAnalyzed).toBe(0)
		})
	})

	describe("command injection detection", () => {
		it("should detect command injection with exec", async () => {
			const filePath = "exec.ts"
			const content = `
const userInput = req.query.cmd
exec(\`ls \${userInput}\`)
			`
			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			const findings = (await (analyst as any).analyzeForVulnerabilities(filePath, content, context)) as Finding[]

			expect(findings.length).toBeGreaterThan(0)
			expect(findings.some((f) => f.pattern === "command-injection")).toBe(true)
			expect(findings.some((f) => f.severity === "critical")).toBe(true)
		})
	})

	describe("path traversal detection", () => {
		it("should detect path traversal vulnerability", async () => {
			const filePath = "file-handler.ts"
			const content = `
const filename = req.params.file
fs.readFile(filename, 'utf-8')
			`
			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			const findings = (await (analyst as any).analyzeForVulnerabilities(filePath, content, context)) as Finding[]

			expect(findings.length).toBeGreaterThan(0)
			expect(findings.some((f) => f.pattern === "path-traversal")).toBe(true)
		})

		it("should not flag safe path handling", async () => {
			const filePath = "safe-file-handler.ts"
			const content = `
const filename = path.basename(req.params.file)
const safePath = path.join('./uploads', filename)
fs.readFile(safePath, 'utf-8')
			`
			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			const findings = (await (analyst as any).analyzeForVulnerabilities(filePath, content, context)) as Finding[]

			expect(findings.every((f) => f.pattern !== "path-traversal")).toBe(true)
		})
	})

	describe("XSS detection", () => {
		it("should detect dangerouslySetInnerHTML in React", async () => {
			const filePath = "Component.tsx"
			const content = `
function MyComponent({ userContent }) {
	return <div dangerouslySetInnerHTML={{ __html: userContent }} />
}
			`
			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			const findings = (await (analyst as any).analyzeForVulnerabilities(filePath, content, context)) as Finding[]

			expect(findings.length).toBeGreaterThan(0)
			expect(findings.some((f) => f.pattern === "xss-dangerous-html")).toBe(true)
			expect(findings.some((f) => f.severity === "high")).toBe(true)
		})

		it("should only check XSS in React/JSX files", async () => {
			const filePath = "script.ts"
			const content = `
const html = dangerouslySetInnerHTML
			`
			const context: CuratedContext = {
				codebasePatterns: [],
				currentTask: "test",
				priorFindings: [],
				examples: [],
				tokenBudget: 8000,
			}

			const findings = (await (analyst as any).analyzeForVulnerabilities(filePath, content, context)) as Finding[]

			expect(findings.every((f) => f.pattern !== "xss-dangerous-html")).toBe(true)
		})
	})
})
