// kilocode_change - new file
import * as fs from "fs/promises"
import * as yaml from "js-yaml"
import { AnalysisTask, ExecutionPlan, FlowGroup, OrderedFlow, PRDConfig, PRDTask } from "./types"

/**
 * TaskPartitioner orders flow groups and partitions tasks for Ralph Loop execution.
 *
 * Responsibilities:
 * - Load flow groups from PRD YAML
 * - Order flows by priority
 * - Extract tasks from PRD task definitions
 * - Resolve task dependencies
 * - Create execution plan
 */
export class TaskPartitioner {
	constructor(private prdPath: string) {}

	/**
	 * Create execution plan from PRD configuration
	 */
	async partition(): Promise<ExecutionPlan> {
		// Load PRD configuration
		const prd = await this.loadPRDConfig()

		// Order flows by priority
		const orderedFlows = this.orderFlows(prd.flows)

		// Extract tasks from PRD and map to flows
		const flowsWithTasks = this.mapTasksToFlows(orderedFlows, prd.tasks)

		// Resolve dependencies within each flow
		const flowsWithOrderedTasks = flowsWithTasks.map((flow) => ({
			...flow,
			tasks: this.resolveDependencies(flow.tasks),
		}))

		// Calculate total tasks and estimated time
		const totalTasks = flowsWithOrderedTasks.reduce((sum, flow) => sum + flow.tasks.length, 0)
		const estimatedTime = this.estimateTotalTime(totalTasks)

		return {
			flows: flowsWithOrderedTasks,
			totalTasks,
			estimatedTime,
		}
	}

	/**
	 * Load PRD configuration from YAML file
	 */
	private async loadPRDConfig(): Promise<PRDConfig> {
		const content = await fs.readFile(this.prdPath, "utf-8")
		const prd = yaml.load(content) as PRDConfig

		if (!prd.flows || !Array.isArray(prd.flows)) {
			throw new Error("Invalid PRD configuration: missing or invalid flows")
		}

		if (!prd.tasks || !Array.isArray(prd.tasks)) {
			throw new Error("Invalid PRD configuration: missing or invalid tasks")
		}

		return prd
	}

	/**
	 * Order flows by priority (higher priority first)
	 */
	private orderFlows(flows: FlowGroup[]): FlowGroup[] {
		return [...flows].sort((a, b) => a.priority - b.priority)
	}

	/**
	 * Map PRD tasks to their respective flows
	 */
	private mapTasksToFlows(flows: FlowGroup[], prdTasks: PRDTask[]): OrderedFlow[] {
		return flows.map((flow) => {
			// Find all tasks belonging to this flow
			const flowTasks = prdTasks
				.filter((task) => task.flow === flow.name)
				.map((task) => this.convertToAnalysisTask(task))

			return {
				name: flow.name,
				priority: flow.priority,
				tasks: flowTasks,
				dependencies: this.inferFlowDependencies(flow, flows),
			}
		})
	}

	/**
	 * Convert PRD task to AnalysisTask
	 */
	private convertToAnalysisTask(prdTask: PRDTask): AnalysisTask {
		return {
			id: prdTask.id,
			name: prdTask.name,
			flowName: prdTask.flow,
			contextRequired: prdTask.context_required || [],
			dependencies: this.inferTaskDependencies(prdTask),
			estimatedTime: this.estimateTaskTime(prdTask),
		}
	}

	/**
	 * Infer task dependencies based on task ID patterns
	 * Example: Task 2.2 depends on 2.1
	 */
	private inferTaskDependencies(task: PRDTask): string[] {
		const dependencies: string[] = []

		// Parse task ID (e.g., "2.2" -> phase: 2, task: 2)
		const match = task.id.match(/^(\d+)\.(\d+)$/)
		if (!match) {
			return dependencies
		}

		const [, phase, taskNum] = match
		const phaseNum = parseInt(phase, 10)
		const taskNumInt = parseInt(taskNum, 10)

		// Task depends on previous task in same phase
		if (taskNumInt > 1) {
			dependencies.push(`${phaseNum}.${taskNumInt - 1}`)
		}

		// Special case: Phase 4 (Ralph Loop) depends on Phase 3 (Scan Engine)
		if (phaseNum === 4 && taskNumInt === 1) {
			dependencies.push("3.3") // Depends on threat-modeler
		}

		// Special case: Phase 5 (Export) depends on Phase 4 (Ralph Loop)
		if (phaseNum === 5 && taskNumInt === 1) {
			dependencies.push("4.4") // Depends on security-analyst
		}

		return dependencies
	}

	/**
	 * Infer flow dependencies based on priority and context
	 */
	private inferFlowDependencies(flow: FlowGroup, allFlows: FlowGroup[]): string[] {
		const dependencies: string[] = []

		// Higher priority flows (lower number) are dependencies
		for (const otherFlow of allFlows) {
			if (otherFlow.priority < flow.priority) {
				dependencies.push(otherFlow.name)
			}
		}

		return dependencies
	}

	/**
	 * Resolve task dependencies using topological sort
	 */
	private resolveDependencies(tasks: AnalysisTask[]): AnalysisTask[] {
		const ordered: AnalysisTask[] = []
		const completed = new Set<string>()
		const taskMap = new Map(tasks.map((t) => [t.id, t]))

		// Keep iterating until all tasks are ordered
		let iterations = 0
		const maxIterations = tasks.length * 2 // Prevent infinite loops

		while (ordered.length < tasks.length && iterations < maxIterations) {
			iterations++

			for (const task of tasks) {
				// Skip if already ordered
				if (completed.has(task.id)) {
					continue
				}

				// Check if all dependencies are completed
				const depsComplete = task.dependencies.every((depId) => {
					// Dependency might be in another flow, so it's okay if not found
					return completed.has(depId) || !taskMap.has(depId)
				})

				if (depsComplete) {
					ordered.push(task)
					completed.add(task.id)
				}
			}
		}

		// If we couldn't order all tasks, there might be a circular dependency
		if (ordered.length < tasks.length) {
			const unordered = tasks.filter((t) => !completed.has(t.id))
			console.warn(
				`Warning: Could not resolve all task dependencies. Unordered tasks: ${unordered.map((t) => t.id).join(", ")}`,
			)
			// Add remaining tasks at the end
			ordered.push(...unordered)
		}

		return ordered
	}

	/**
	 * Estimate time for a single task (simplified)
	 */
	private estimateTaskTime(task: PRDTask): string {
		// Simple heuristic based on context requirements
		const contextCount = task.context_required?.length || 0

		if (contextCount === 0) {
			return "5 min"
		} else if (contextCount <= 2) {
			return "10 min"
		} else {
			return "15 min"
		}
	}

	/**
	 * Estimate total execution time
	 */
	private estimateTotalTime(totalTasks: number): string {
		// Assume average 10 minutes per task
		const totalMinutes = totalTasks * 10
		const hours = Math.floor(totalMinutes / 60)
		const minutes = totalMinutes % 60

		if (hours === 0) {
			return `${minutes} min`
		} else if (minutes === 0) {
			return `${hours} hr`
		} else {
			return `${hours} hr ${minutes} min`
		}
	}
}
