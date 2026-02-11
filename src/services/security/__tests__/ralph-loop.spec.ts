// kilocode_change - new file
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { RalphLoop, RalphLoopOptions } from "../ralph-loop"
import { ContextCurator, CuratedContext } from "../context-curator"
import { AnalysisTask, SecurityIssue } from "../types"
import { EventEmitter } from "events"

// Mock modules
vi.mock("fs/promises", () => ({
	appendFile: vi.fn().mockResolvedValue(undefined),
	readFile: vi.fn().mockResolvedValue("# AGENTS.md\n\n## Existing Content"),
	writeFile: vi.fn().mockResolvedValue(undefined),
}))

vi.mock("child_process", () => ({
	fork: vi.fn(),
}))

describe("RalphLoop", () => {
	let mockContextCurator: ContextCurator
	let mockAgent: EventEmitter & { send: ReturnType<typeof vi.fn>; kill: ReturnType<typeof vi.fn> }
	let createdAgents: Array<EventEmitter & { send: ReturnType<typeof vi.fn>; kill: ReturnType<typeof vi.fn> }>
	let options: RalphLoopOptions
	let mockAppendFile: ReturnType<typeof vi.fn>
	let mockReadFile: ReturnType<typeof vi.fn>
	let mockWriteFile: ReturnType<typeof vi.fn>
	let mockFork: ReturnType<typeof vi.fn>

	beforeEach(async () => {
		// Get mock functions from mocked modules
		const fs = await import("fs/promises")
		const childProcess = await import("child_process")

		mockAppendFile = vi.mocked(fs.appendFile)
		mockReadFile = vi.mocked(fs.readFile)
		mockWriteFile = vi.mocked(fs.writeFile)
		mockFork = vi.mocked(childProcess.fork)

		// Reset mocks
		vi.clearAllMocks()
		mockAppendFile.mockResolvedValue(undefined)
		mockReadFile.mockResolvedValue("# AGENTS.md\n\n## Existing Content")
		mockWriteFile.mockResolvedValue(undefined)

		// Mock ContextCurator
		mockContextCurator = {
			curate: vi.fn().mockResolvedValue({
				codebasePatterns: "## Patterns\n- Pattern 1",
				flowChecklist: ["Check 1", "Check 2"],
				vibeCodeExamples: "## Examples\n- Example 1",
				priorFindings: [],
				totalTokens: 1000,
			} as CuratedContext),
		} as any

		createdAgents = []

		const createMockAgent = () =>
			Object.assign(new EventEmitter(), {
				send: vi.fn(),
				kill: vi.fn(),
			})

		// Mock fork to return a fresh agent per spawn
		mockFork.mockImplementation(() => {
			mockAgent = createMockAgent()
			createdAgents.push(mockAgent)
			return mockAgent as any
		})

		// Setup options
		options = {
			cwd: "/test/workspace",
			progressFile: "/test/.ralphy/progress.txt",
			agentsFile: "/test/.ralphy/AGENTS.md",
			contextCurator: mockContextCurator,
			providerSettings: {
				apiProvider: "anthropic",
				apiKey: "test-key",
			},
		}
	})

	const waitForAgentCount = async (count: number) => {
		while (createdAgents.length < count) {
			await new Promise((resolve) => setTimeout(resolve, 0))
		}
		await new Promise((resolve) => setTimeout(resolve, 0))
	}

	afterEach(() => {
		vi.clearAllMocks()
	})

	describe("execute", () => {
		it("should process all tasks sequentially", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
				{
					id: "4.2",
					name: "Task 2",
					flowName: "Test Flow",
					contextRequired: ["file2.ts"],
					dependencies: ["4.1"],
				},
			]

			const loop = new RalphLoop(options)

			// Start execution
			const executePromise = loop.execute(tasks)

			// Simulate first agent lifecycle
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))
			createdAgents[0].emit("message", { type: "complete" })
			createdAgents[0].emit("exit", 0)

			// Simulate second agent lifecycle
			await waitForAgentCount(2)
			createdAgents[1].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))
			createdAgents[1].emit("message", { type: "complete" })
			createdAgents[1].emit("exit", 0)

			const result = await executePromise

			expect(result.tasksCompleted).toBe(2)
			expect(result.taskResults).toHaveLength(2)
			expect(mockContextCurator.curate).toHaveBeenCalledTimes(2)
		})

		it("should call onProgress callback for each task", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const onProgress = vi.fn()
			const loopWithProgress = new RalphLoop({ ...options, onProgress })

			const executePromise = loopWithProgress.execute(tasks)

			// Simulate agent lifecycle
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))
			createdAgents[0].emit("message", { type: "complete" })
			createdAgents[0].emit("exit", 0)

			await executePromise

			expect(onProgress).toHaveBeenCalledWith(tasks[0], 100)
		})

		it("should respect maxIterations limit", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
				{
					id: "4.2",
					name: "Task 2",
					flowName: "Test Flow",
					contextRequired: ["file2.ts"],
					dependencies: [],
				},
				{
					id: "4.3",
					name: "Task 3",
					flowName: "Test Flow",
					contextRequired: ["file3.ts"],
					dependencies: [],
				},
			]

			const loopWithLimit = new RalphLoop({ ...options, maxIterations: 2 })

			const executePromise = loopWithLimit.execute(tasks)

			// Simulate first agent
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))
			createdAgents[0].emit("message", { type: "complete" })
			createdAgents[0].emit("exit", 0)

			// Simulate second agent
			await waitForAgentCount(2)
			createdAgents[1].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))
			createdAgents[1].emit("message", { type: "complete" })
			createdAgents[1].emit("exit", 0)

			const result = await executePromise

			expect(result.tasksCompleted).toBe(2)
			expect(result.taskResults).toHaveLength(2)
		})

		it("should collect findings from agents", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const loop = new RalphLoop(options)

			const executePromise = loop.execute(tasks)

			// Simulate agent with findings
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))

			const finding: SecurityIssue = {
				id: "issue-1",
				severity: "high",
				type: "sql-injection",
				title: "SQL Injection",
				description: "Potential SQL injection vulnerability",
				file: "file1.ts",
				line: 42,
			}

			createdAgents[0].emit("message", { type: "finding", payload: finding })
			createdAgents[0].emit("message", { type: "complete" })
			createdAgents[0].emit("exit", 0)

			const result = await executePromise

			expect(result.totalFindings).toBe(1)
			expect(result.taskResults[0].findings).toHaveLength(1)
			expect(result.taskResults[0].findings[0]).toEqual(finding)
		})

		it("should collect patterns from agents", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const loop = new RalphLoop(options)

			const executePromise = loop.execute(tasks)

			// Simulate agent with patterns
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))

			createdAgents[0].emit("message", { type: "pattern", payload: "Always validate user input" })
			createdAgents[0].emit("message", { type: "pattern", payload: "Use parameterized queries" })
			createdAgents[0].emit("message", { type: "complete" })
			createdAgents[0].emit("exit", 0)

			const result = await executePromise

			expect(result.patterns).toHaveLength(2)
			expect(result.patterns).toContain("Always validate user input")
			expect(result.patterns).toContain("Use parameterized queries")
		})

		it("should handle task failures gracefully", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const loop = new RalphLoop(options)

			const executePromise = loop.execute(tasks)

			// Simulate agent error
			await waitForAgentCount(1)
			createdAgents[0].emit("error", new Error("Agent crashed"))

			const result = await executePromise

			expect(result.tasksCompleted).toBe(0)
			expect(result.taskResults[0].success).toBe(false)
			expect(result.taskResults[0].error).toBe("Agent crashed")
		})
	})

	describe("spawnFreshAgent", () => {
		it("should spawn agent with correct configuration", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const loop = new RalphLoop(options)

			const executePromise = loop.execute(tasks)

			await new Promise((resolve) => setTimeout(resolve, 10))

			expect(mockFork).toHaveBeenCalledWith(
				expect.any(String), // The resolved path will vary
				[],
				expect.objectContaining({
					env: expect.objectContaining({
						AGENT_CONFIG: expect.any(String),
					}),
					stdio: ["pipe", "pipe", "pipe", "ipc"],
				}),
			)

			// Parse the AGENT_CONFIG to verify it
			const forkCall = mockFork.mock.calls[0]
			const agentConfig = JSON.parse(forkCall[2]?.env?.AGENT_CONFIG as string)

			expect(agentConfig.workspace).toBe("/test/workspace")
			expect(agentConfig.providerSettings.apiProvider).toBe("anthropic")
			expect(agentConfig.mode).toBe("code")
			expect(agentConfig.autoApprove).toBe(false)
			expect(agentConfig.context).toBeDefined()

			// Clean up
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))
			createdAgents[0].emit("message", { type: "complete" })
			createdAgents[0].emit("exit", 0)

			await executePromise
		})

		it("should timeout if agent doesn't respond", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const loop = new RalphLoop(options)

			// Don't emit ready signal
			const result = await loop.execute(tasks)

			expect(result.taskResults[0].success).toBe(false)
			expect(result.taskResults[0].error).toContain("timeout")
		}, 35000) // Increase test timeout
	})

	describe("appendToProgress", () => {
		it("should append task results to progress file", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const loop = new RalphLoop(options)

			const executePromise = loop.execute(tasks)

			// Simulate successful agent
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))
			createdAgents[0].emit("message", { type: "complete" })
			createdAgents[0].emit("exit", 0)

			await executePromise

			expect(mockAppendFile).toHaveBeenCalledWith(
				"/test/.ralphy/progress.txt",
				expect.any(String), // The exact format may vary
				"utf-8",
			)

			// Verify the content contains expected parts
			const callArg = mockAppendFile.mock.calls[0][1] as string
			expect(callArg).toContain("Task: 4.1 Task 1")
			expect(callArg).toContain("**Flow:** Test Flow")
		})

		it("should include findings in progress entry", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const loop = new RalphLoop(options)

			const executePromise = loop.execute(tasks)

			// Simulate agent with finding
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))

			const finding: SecurityIssue = {
				id: "issue-1",
				severity: "critical",
				type: "xss",
				title: "XSS Vulnerability",
				description: "Unescaped user input",
				file: "file1.ts",
				line: 10,
			}

			createdAgents[0].emit("message", { type: "finding", payload: finding })
			createdAgents[0].emit("message", { type: "complete" })
			createdAgents[0].emit("exit", 0)

			await executePromise

			expect(mockAppendFile).toHaveBeenCalledWith(
				"/test/.ralphy/progress.txt",
				expect.stringContaining("[CRITICAL] XSS Vulnerability"),
				"utf-8",
			)
		})
	})

	describe("consolidatePatterns", () => {
		it("should append patterns to existing AGENTS.md", async () => {
			mockReadFile.mockResolvedValue("# AGENTS.md\n\n## Discovered Patterns\n\n- Existing pattern")

			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const loop = new RalphLoop(options)

			const executePromise = loop.execute(tasks)

			// Simulate agent with pattern
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))
			createdAgents[0].emit("message", { type: "pattern", payload: "New pattern discovered" })
			createdAgents[0].emit("message", { type: "complete" })
			createdAgents[0].emit("exit", 0)

			await executePromise

			expect(mockWriteFile).toHaveBeenCalledWith(
				"/test/.ralphy/AGENTS.md",
				expect.stringContaining("- New pattern discovered"),
				"utf-8",
			)
		})

		it("should create AGENTS.md if it doesn't exist", async () => {
			mockReadFile.mockRejectedValue(new Error("File not found"))

			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const loop = new RalphLoop(options)

			const executePromise = loop.execute(tasks)

			// Simulate agent with pattern
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))
			createdAgents[0].emit("message", { type: "pattern", payload: "First pattern" })
			createdAgents[0].emit("message", { type: "complete" })
			createdAgents[0].emit("exit", 0)

			await executePromise

			expect(mockWriteFile).toHaveBeenCalledWith(
				"/test/.ralphy/AGENTS.md",
				expect.stringContaining("# Security Analysis Patterns"),
				"utf-8",
			)

			expect(mockWriteFile).toHaveBeenCalledWith(
				"/test/.ralphy/AGENTS.md",
				expect.stringContaining("- First pattern"),
				"utf-8",
			)
		})
	})

	describe("terminateAgent", () => {
		it("should send shutdown message to agent", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const loop = new RalphLoop(options)

			const executePromise = loop.execute(tasks)

			// Simulate agent lifecycle
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))
			createdAgents[0].emit("message", { type: "complete" })

			// Wait a bit for shutdown
			await new Promise((resolve) => setTimeout(resolve, 10))

			expect(createdAgents[0].send).toHaveBeenCalledWith({ type: "shutdown" })

			createdAgents[0].emit("exit", 0)

			await executePromise
		})

		it("should force kill agent if graceful shutdown fails", async () => {
			const tasks: AnalysisTask[] = [
				{
					id: "4.1",
					name: "Task 1",
					flowName: "Test Flow",
					contextRequired: ["file1.ts"],
					dependencies: [],
				},
			]

			const loop = new RalphLoop(options)

			const executePromise = loop.execute(tasks)

			// Simulate agent that doesn't respond to shutdown
			await waitForAgentCount(1)
			createdAgents[0].emit("message", { type: "ready" })
			await new Promise((resolve) => setTimeout(resolve, 0))
			createdAgents[0].emit("message", { type: "complete" })

			// Don't emit exit, let timeout trigger kill
			await new Promise((resolve) => setTimeout(resolve, 5100))

			expect(createdAgents[0].kill).toHaveBeenCalledWith("SIGTERM")

			createdAgents[0].emit("exit", 0)

			await executePromise
		}, 10000)
	})
})
