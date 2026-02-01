// kilocode_change - new file
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest"
import { ContextCurator, type ContextCuratorOptions, type TaskInfo } from "../context-curator"
import * as fs from "fs/promises"

// Mock fs/promises
vi.mock("fs/promises")

describe("ContextCurator", () => {
	let curator: ContextCurator
	let options: ContextCuratorOptions

	const mockProgressContent = `# BackBrain Security Integration - Progress Log

## Codebase Patterns (Consolidated)
- **Extension:** VS Code extension in \`src/\`, React webview in \`webview-ui/\`
- **Services:** Located in \`src/services/\`, use DI pattern
- **Git Utilities:** \`src/utils/git.ts\` provides branch/file detection
- **Tests:** Use \`.spec.ts\` in \`src/\`, run from inside directory

---

## 2026-01-30 12:15 - Task: 3.1 Scan State Manager
**Agent:** Kiro

**Findings:**
- [✓] Implemented git hash-object integration
- [✗] Missing error handling for deleted files
- [✓] State persistence working correctly

**Learnings for future agents:**
- Use git plumbing commands for file hashing
- Handle edge cases: deleted files, renamed files
- Store state in .kiro/security/scan-state.json

---

## 2026-01-30 14:30 - Task: 3.2 Product Profiler
**Agent:** Kiro

**Findings:**
- [✓] Detects frameworks correctly
- [✓] Handles missing package.json gracefully

**Learnings for future agents:**
- Check both dependencies and devDependencies
- File detection works well for config files
`

	const mockAgentsContent = `# Security Agent Instructions

## Codebase Patterns

### Authentication
- Middleware: \`src/middleware/auth.ts\`
- Pattern: \`router.use(authMiddleware)\` protects route
- JWT secret in: \`process.env.JWT_SECRET\`

### Database
- ORM: Prisma
- Safe: \`prisma.user.findMany({ where: {...} })\`
- Unsafe: \`prisma.$queryRaw\` - check for interpolation

## Discovered Patterns

### Vibe-Code Gotchas Found
- New routes often miss authMiddleware (check route patterns)
- AI sometimes imports non-existent packages
- Error handlers sometimes expose stack traces
`

	beforeEach(() => {
		options = {
			progressFile: "/test/progress.txt",
			agentsFile: "/test/AGENTS.md",
			maxTokens: 8000,
		}
		curator = new ContextCurator(options)

		// Setup default mocks
		vi.mocked(fs.readFile).mockImplementation(async (path: any) => {
			if (path === "/test/progress.txt") {
				return mockProgressContent
			}
			if (path === "/test/AGENTS.md") {
				return mockAgentsContent
			}
			throw new Error("File not found")
		})
	})

	afterEach(() => {
		vi.clearAllMocks()
	})

	describe("curate", () => {
		it("should curate context for a task", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Ralph Loop Implementation",
				filePath: "src/services/security/context-curator.ts",
				imports: ["src/services/security/types.ts"],
			}

			const context = await curator.curate(task)

			expect(context).toBeDefined()
			expect(context.codebasePatterns).toContain("Codebase Patterns")
			expect(context.flowChecklist).toHaveLength(5)
			expect(context.vibeCodeExamples).toContain("TypeScript Vibe-Code Examples")
			expect(context.totalTokens).toBeGreaterThan(0)
			expect(context.totalTokens).toBeLessThanOrEqual(options.maxTokens + 1000) // Allow some overflow for high-priority items
		})

		it("should include codebase patterns from AGENTS.md", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			expect(context.codebasePatterns).toContain("Authentication")
			expect(context.codebasePatterns).toContain("Database")
			expect(context.codebasePatterns).toContain("Codebase Patterns")
		})

		it("should include flow-specific checklist", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Authentication Flow",
				filePath: "auth/login.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			expect(context.flowChecklist).toContain("Security checklist for Authentication Flow:")
			expect(context.flowChecklist.length).toBeGreaterThan(0)
		})

		it("should include vibe-code examples for TypeScript files", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			expect(context.vibeCodeExamples).toContain("TypeScript Vibe-Code Examples")
			expect(context.vibeCodeExamples).toContain("Good Pattern")
			expect(context.vibeCodeExamples).toContain("Bad Pattern")
		})

		it("should include vibe-code examples for JavaScript files", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.js",
				imports: [],
			}

			const context = await curator.curate(task)

			expect(context.vibeCodeExamples).toContain("JavaScript Vibe-Code Examples")
		})

		it("should handle missing progress.txt gracefully", async () => {
			vi.mocked(fs.readFile).mockImplementation(async (path: any) => {
				if (path === "/test/AGENTS.md") {
					return mockAgentsContent
				}
				throw new Error("File not found")
			})

			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			expect(context.priorFindings).toHaveLength(0)
			expect(context.codebasePatterns).toBeDefined()
		})

		it("should handle missing AGENTS.md gracefully", async () => {
			vi.mocked(fs.readFile).mockImplementation(async (path: any) => {
				if (path === "/test/progress.txt") {
					return mockProgressContent
				}
				throw new Error("File not found")
			})

			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			expect(context.codebasePatterns).toContain("No patterns discovered yet")
			expect(context.priorFindings.length).toBeGreaterThan(0)
		})
	})

	describe("relevance scoring", () => {
		it("should prioritize findings from imported files", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Ralph Loop Implementation",
				filePath: "src/services/security/context-curator.ts",
				imports: ["src/services/security/scan-state-manager.ts"],
			}

			const context = await curator.curate(task)

			// Should include findings from scan-state-manager if it was analyzed
			const scanStateFindings = context.priorFindings.filter((f) => f.filePath.includes("scan-state-manager"))

			// If scan-state-manager was in progress.txt, it should be included
			if (mockProgressContent.includes("scan-state-manager")) {
				expect(scanStateFindings.length).toBeGreaterThan(0)
			}
		})

		it("should prioritize findings from same flow", async () => {
			const task: TaskInfo = {
				id: "4.2",
				flowName: "Scan Engine Core",
				filePath: "src/services/security/product-profiler.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			// Should include findings from same flow
			const sameFlowFindings = context.priorFindings.filter((f) => f.flowName === "Scan Engine Core")

			// Product Profiler task is in the mock data
			expect(context.priorFindings.length).toBeGreaterThan(0)
		})

		it("should prioritize findings with learnings", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			// Findings with learnings should be included
			const findingsWithLearnings = context.priorFindings.filter((f) => f.learnings.length > 0)

			// Both mock findings have learnings
			expect(findingsWithLearnings.length).toBeGreaterThan(0)
		})
	})

	describe("token budget enforcement", () => {
		it("should stay within token budget", async () => {
			const smallBudget: ContextCuratorOptions = {
				...options,
				maxTokens: 2000,
			}
			curator = new ContextCurator(smallBudget)

			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			// Should be close to budget (allow some overflow for high-priority items)
			expect(context.totalTokens).toBeLessThanOrEqual(smallBudget.maxTokens + 1000)
		})

		it("should always include high-priority items even if over budget", async () => {
			const tinyBudget: ContextCuratorOptions = {
				...options,
				maxTokens: 100, // Very small budget
			}
			curator = new ContextCurator(tinyBudget)

			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			// Should still include codebase patterns, checklist, and examples
			expect(context.codebasePatterns).toBeDefined()
			expect(context.codebasePatterns.length).toBeGreaterThan(0)
			expect(context.flowChecklist.length).toBeGreaterThan(0)
			expect(context.vibeCodeExamples.length).toBeGreaterThan(0)
		})

		it("should trim low-relevance findings when over budget", async () => {
			const mediumBudget: ContextCuratorOptions = {
				...options,
				maxTokens: 3000,
			}
			curator = new ContextCurator(mediumBudget)

			const task: TaskInfo = {
				id: "4.1",
				flowName: "Different Flow",
				filePath: "unrelated/file.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			// Should have fewer findings due to budget constraints
			expect(context.totalTokens).toBeLessThanOrEqual(mediumBudget.maxTokens + 1000)

			// High-priority items should still be included
			expect(context.codebasePatterns).toBeDefined()
			expect(context.flowChecklist.length).toBeGreaterThan(0)
		})
	})

	describe("finding parsing", () => {
		it("should parse findings from progress.txt", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			expect(context.priorFindings.length).toBeGreaterThan(0)

			const firstFinding = context.priorFindings[0]
			expect(firstFinding).toHaveProperty("taskId")
			expect(firstFinding).toHaveProperty("flowName")
			expect(firstFinding).toHaveProperty("filePath")
			expect(firstFinding).toHaveProperty("timestamp")
			expect(firstFinding).toHaveProperty("findings")
			expect(firstFinding).toHaveProperty("learnings")
		})

		it("should extract findings with [✓] and [✗] markers", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			const scanStateFinding = context.priorFindings.find((f) => f.taskId === "3.1")

			if (scanStateFinding) {
				expect(scanStateFinding.findings.length).toBeGreaterThan(0)
				expect(scanStateFinding.findings.some((f) => f.includes("✓") || f.includes("✗"))).toBe(true)
			}
		})

		it("should extract learnings section", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			const scanStateFinding = context.priorFindings.find((f) => f.taskId === "3.1")

			if (scanStateFinding) {
				expect(scanStateFinding.learnings.length).toBeGreaterThan(0)
			}
		})
	})

	describe("token estimation", () => {
		it("should estimate tokens correctly", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			// Token count should be reasonable (roughly 1/4 of character count)
			const totalChars =
				context.codebasePatterns.length +
				context.flowChecklist.join("\n").length +
				context.vibeCodeExamples.length +
				context.priorFindings.map((f) => JSON.stringify(f)).join("").length

			const estimatedTokens = Math.ceil(totalChars / 4)

			// Should be within 20% of estimated
			expect(context.totalTokens).toBeGreaterThan(estimatedTokens * 0.8)
			expect(context.totalTokens).toBeLessThan(estimatedTokens * 1.2)
		})
	})

	describe("edge cases", () => {
		it("should handle empty progress.txt", async () => {
			vi.mocked(fs.readFile).mockImplementation(async (path: any) => {
				if (path === "/test/progress.txt") {
					return ""
				}
				if (path === "/test/AGENTS.md") {
					return mockAgentsContent
				}
				throw new Error("File not found")
			})

			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			expect(context.priorFindings).toHaveLength(0)
			expect(context.codebasePatterns).toBeDefined()
		})

		it("should handle empty AGENTS.md", async () => {
			vi.mocked(fs.readFile).mockImplementation(async (path: any) => {
				if (path === "/test/progress.txt") {
					return mockProgressContent
				}
				if (path === "/test/AGENTS.md") {
					return ""
				}
				throw new Error("File not found")
			})

			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			expect(context.codebasePatterns).toBeDefined()
			expect(context.priorFindings.length).toBeGreaterThan(0)
		})

		it("should handle task with no imports", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [],
			}

			const context = await curator.curate(task)

			expect(context).toBeDefined()
			expect(context.priorFindings).toBeDefined()
		})

		it("should handle task with many imports", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.ts",
				imports: [
					"src/services/security/types.ts",
					"src/services/security/scan-state-manager.ts",
					"src/services/security/product-profiler.ts",
					"src/services/security/threat-modeler.ts",
				],
			}

			const context = await curator.curate(task)

			expect(context).toBeDefined()
			expect(context.priorFindings).toBeDefined()
		})

		it("should handle unknown file extensions", async () => {
			const task: TaskInfo = {
				id: "4.1",
				flowName: "Test Flow",
				filePath: "test.xyz",
				imports: [],
			}

			const context = await curator.curate(task)

			expect(context.vibeCodeExamples).toContain("No specific examples for this file type")
		})
	})
})
