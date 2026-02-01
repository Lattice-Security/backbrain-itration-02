// kilocode_change - new file
import { fork, ChildProcess } from "child_process"
import * as fs from "fs/promises"
import * as path from "path"
import { ContextCurator, CuratedContext, TaskInfo } from "./context-curator"
import { AnalysisTask, SecurityIssue } from "./types"

/**
 * Configuration options for Ralph Loop
 */
export interface RalphLoopOptions {
	cwd: string // Workspace directory
	progressFile: string // Path to progress.txt
	agentsFile: string // Path to AGENTS.md
	contextCurator: ContextCurator
	providerSettings?: ProviderSettings
	maxIterations?: number // Max tasks to process (for testing)
	onProgress?: (task: AnalysisTask, progress: number) => void
}

/**
 * Provider settings for agent spawning
 */
export interface ProviderSettings {
	apiProvider: string
	apiKey?: string
	[key: string]: any
}

/**
 * Result from processing a single task
 */
export interface TaskResult {
	task: AnalysisTask
	findings: SecurityIssue[]
	patterns: string[]
	duration: number
	success: boolean
	error?: string
}

/**
 * Result from Ralph Loop execution
 */
export interface RalphLoopResult {
	tasksCompleted: number
	totalFindings: number
	patterns: string[]
	duration: number
	taskResults: TaskResult[]
}

/**
 * Pattern discovered during analysis
 */
export interface Pattern {
	description: string
	category: string
	examples: string[]
}

/**
 * RalphLoop orchestrates iterative security analysis with fresh agents per task.
 *
 * Architecture:
 * - Single loop processes all tasks sequentially
 * - Each iteration spawns a fresh agent with curated context
 * - Findings accumulated in progress.txt
 * - Patterns consolidated to AGENTS.md
 */
export class RalphLoop {
	private readonly options: RalphLoopOptions

	constructor(options: RalphLoopOptions) {
		this.options = options
	}

	/**
	 * Execute Ralph Loop for all tasks in the execution plan
	 */
	async execute(tasks: AnalysisTask[]): Promise<RalphLoopResult> {
		const startTime = Date.now()
		const taskResults: TaskResult[] = []
		const allPatterns: string[] = []
		let totalFindings = 0

		// Limit tasks if maxIterations is set (for testing)
		const tasksToProcess = this.options.maxIterations ? tasks.slice(0, this.options.maxIterations) : tasks

		for (let i = 0; i < tasksToProcess.length; i++) {
			const task = tasksToProcess[i]
			const progress = ((i + 1) / tasksToProcess.length) * 100

			// Notify progress
			if (this.options.onProgress) {
				this.options.onProgress(task, progress)
			}

			// Process task
			const result = await this.processTask(task)
			taskResults.push(result)

			if (result.success) {
				totalFindings += result.findings.length
				allPatterns.push(...result.patterns)

				// Update progress.txt
				await this.appendToProgress(result)

				// Update AGENTS.md if new patterns found
				if (result.patterns.length > 0) {
					await this.consolidatePatterns(result.patterns)
				}
			}
		}

		const duration = Date.now() - startTime

		return {
			tasksCompleted: taskResults.filter((r) => r.success).length,
			totalFindings,
			patterns: allPatterns,
			duration,
			taskResults,
		}
	}

	/**
	 * Process a single task with a fresh agent
	 */
	private async processTask(task: AnalysisTask): Promise<TaskResult> {
		const startTime = Date.now()

		try {
			// Build task info for context curator
			const taskInfo: TaskInfo = {
				id: task.id,
				flowName: task.flowName,
				filePath: task.contextRequired[0] || "", // Primary file
				imports: task.contextRequired.slice(1), // Related files
			}

			// Curate context for this task
			const context = await this.options.contextCurator.curate(taskInfo)

			// Spawn fresh agent with curated context
			const agent = await this.spawnFreshAgent(context, task)

			// Collect findings from agent
			const { findings, patterns } = await this.collectFindings(agent, task)

			// Clean up agent
			await this.terminateAgent(agent)

			const duration = Date.now() - startTime

			return {
				task,
				findings,
				patterns,
				duration,
				success: true,
			}
		} catch (error) {
			const duration = Date.now() - startTime
			const errorMessage = error instanceof Error ? error.message : String(error)

			return {
				task,
				findings: [],
				patterns: [],
				duration,
				success: false,
				error: errorMessage,
			}
		}
	}

	/**
	 * Spawn a fresh agent process with curated context
	 */
	private async spawnFreshAgent(context: CuratedContext, task: AnalysisTask): Promise<ChildProcess> {
		return new Promise((resolve, reject) => {
			// Build agent configuration
			const agentConfig = {
				workspace: this.options.cwd,
				providerSettings: this.options.providerSettings || {
					apiProvider: "anthropic",
				},
				mode: "code",
				autoApprove: false,
				context: {
					codebasePatterns: context.codebasePatterns,
					flowChecklist: context.flowChecklist,
					vibeCodeExamples: context.vibeCodeExamples,
					priorFindings: context.priorFindings,
					task: {
						id: task.id,
						name: task.name,
						flowName: task.flowName,
					},
				},
			}

			// Spawn agent process
			const agent = fork(require.resolve("@kilocode/agent-runtime/process"), [], {
				env: {
					...process.env,
					AGENT_CONFIG: JSON.stringify(agentConfig),
				},
				stdio: ["pipe", "pipe", "pipe", "ipc"],
			})

			// Set timeout for agent initialization
			const timeout = setTimeout(() => {
				agent.kill()
				reject(new Error("Agent initialization timeout"))
			}, 30000) // 30 second timeout

			// Wait for agent ready signal
			agent.on("message", (msg: any) => {
				if (msg.type === "ready") {
					clearTimeout(timeout)
					resolve(agent)
				}
			})

			agent.on("error", (error) => {
				clearTimeout(timeout)
				reject(error)
			})

			agent.on("exit", (code) => {
				if (code !== 0 && code !== null) {
					clearTimeout(timeout)
					reject(new Error(`Agent exited with code ${code}`))
				}
			})
		})
	}

	/**
	 * Collect findings and patterns from agent
	 */
	private async collectFindings(
		agent: ChildProcess,
		task: AnalysisTask,
	): Promise<{ findings: SecurityIssue[]; patterns: string[] }> {
		return new Promise((resolve, reject) => {
			const findings: SecurityIssue[] = []
			const patterns: string[] = []

			// Set timeout for analysis
			const timeout = setTimeout(() => {
				agent.kill()
				reject(new Error("Agent analysis timeout"))
			}, 300000) // 5 minute timeout per task

			// Listen for agent messages
			agent.on("message", (msg: any) => {
				if (msg.type === "finding") {
					findings.push(msg.payload)
				} else if (msg.type === "pattern") {
					patterns.push(msg.payload)
				} else if (msg.type === "complete") {
					clearTimeout(timeout)
					resolve({ findings, patterns })
				}
			})

			agent.on("error", (error) => {
				clearTimeout(timeout)
				reject(error)
			})

			// Send analysis task to agent
			agent.send({
				type: "analyzeTask",
				payload: {
					taskId: task.id,
					taskName: task.name,
					files: task.contextRequired,
				},
			})
		})
	}

	/**
	 * Terminate agent process gracefully
	 */
	private async terminateAgent(agent: ChildProcess): Promise<void> {
		return new Promise((resolve) => {
			// Try graceful shutdown first
			agent.send({ type: "shutdown" })

			const timeout = setTimeout(() => {
				agent.kill("SIGTERM")
				resolve()
			}, 5000)

			agent.on("exit", () => {
				clearTimeout(timeout)
				resolve()
			})
		})
	}

	/**
	 * Append task result to progress.txt
	 */
	private async appendToProgress(result: TaskResult): Promise<void> {
		const date = new Date().toISOString().split("T")[0]
		const entry = `
## ${date} - Task: ${result.task.id} ${result.task.name}

**Flow:** ${result.task.flowName}
**Duration:** ${Math.round(result.duration / 1000)}s
**Files Analyzed:** ${result.task.contextRequired.join(", ")}

**Findings:**
${result.findings.length > 0 ? result.findings.map((f) => `- [${f.severity.toUpperCase()}] ${f.title}: ${f.description}`).join("\n") : "- No issues found"}

**Learnings for future agents:**
${result.patterns.length > 0 ? result.patterns.map((p) => `- ${p}`).join("\n") : "- No new patterns discovered"}

---
`

		await fs.appendFile(this.options.progressFile, entry, "utf-8")
	}

	/**
	 * Consolidate patterns to AGENTS.md
	 */
	private async consolidatePatterns(patterns: string[]): Promise<void> {
		try {
			// Read existing AGENTS.md
			let content = await fs.readFile(this.options.agentsFile, "utf-8")

			// Find or create "Discovered Patterns" section
			const patternSectionRegex = /##\s+Discovered Patterns[\s\S]*?(?=\n##\s+|$)/i
			const patternMatch = content.match(patternSectionRegex)

			if (patternMatch) {
				// Append to existing section
				const existingSection = patternMatch[0]
				const newPatterns = patterns.map((p) => `- ${p}`).join("\n")
				const updatedSection = `${existingSection}\n${newPatterns}`
				content = content.replace(patternSectionRegex, updatedSection)
			} else {
				// Create new section at the end
				const newSection = `\n\n## Discovered Patterns\n\n${patterns.map((p) => `- ${p}`).join("\n")}`
				content += newSection
			}

			// Write back to AGENTS.md
			await fs.writeFile(this.options.agentsFile, content, "utf-8")
		} catch (error) {
			// If AGENTS.md doesn't exist, create it
			const newContent = `# Security Analysis Patterns\n\n## Discovered Patterns\n\n${patterns.map((p) => `- ${p}`).join("\n")}`
			await fs.writeFile(this.options.agentsFile, newContent, "utf-8")
		}
	}
}
