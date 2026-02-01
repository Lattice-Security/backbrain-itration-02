// kilocode_change - new file
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest"
import { TaskPartitioner } from "../task-partitioner"
import * as fs from "fs/promises"

// Mock fs/promises
vi.mock("fs/promises")

describe("TaskPartitioner", () => {
	let partitioner: TaskPartitioner
	const mockPRDPath = ".ralphy/prd.yaml"

	beforeEach(() => {
		partitioner = new TaskPartitioner(mockPRDPath)
		vi.clearAllMocks()
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	describe("partition", () => {
		it("should create execution plan from PRD configuration", async () => {
			const mockPRD = `
project:
  name: "Test Project"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order:
    - codebase_patterns

flows:
  - name: "Infrastructure"
    priority: 1
    files:
      - ".ralphy/*"
    checklist:
      - "Setup infrastructure"
  
  - name: "Core Features"
    priority: 2
    files:
      - "src/*"
    checklist:
      - "Implement features"

tasks:
  - id: "1.1"
    name: "Setup task"
    flow: "Infrastructure"
    status: "pending"
    context_required: []
  
  - id: "2.1"
    name: "Feature task"
    flow: "Core Features"
    status: "pending"
    context_required:
      - "src/main.ts"
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			expect(plan).toBeDefined()
			expect(plan.flows).toHaveLength(2)
			expect(plan.totalTasks).toBe(2)
			expect(plan.estimatedTime).toBeDefined()
		})

		it("should order flows by priority", async () => {
			const mockPRD = `
project:
  name: "Test"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order: []

flows:
  - name: "Low Priority"
    priority: 3
    files: []
    checklist: []
  
  - name: "High Priority"
    priority: 1
    files: []
    checklist: []
  
  - name: "Medium Priority"
    priority: 2
    files: []
    checklist: []

tasks: []
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			expect(plan.flows[0].name).toBe("High Priority")
			expect(plan.flows[0].priority).toBe(1)
			expect(plan.flows[1].name).toBe("Medium Priority")
			expect(plan.flows[1].priority).toBe(2)
			expect(plan.flows[2].name).toBe("Low Priority")
			expect(plan.flows[2].priority).toBe(3)
		})

		it("should map tasks to their respective flows", async () => {
			const mockPRD = `
project:
  name: "Test"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order: []

flows:
  - name: "Flow A"
    priority: 1
    files: []
    checklist: []
  
  - name: "Flow B"
    priority: 2
    files: []
    checklist: []

tasks:
  - id: "1.1"
    name: "Task A1"
    flow: "Flow A"
    status: "pending"
    context_required: []
  
  - id: "1.2"
    name: "Task A2"
    flow: "Flow A"
    status: "pending"
    context_required: []
  
  - id: "2.1"
    name: "Task B1"
    flow: "Flow B"
    status: "pending"
    context_required: []
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			const flowA = plan.flows.find((f) => f.name === "Flow A")
			const flowB = plan.flows.find((f) => f.name === "Flow B")

			expect(flowA?.tasks).toHaveLength(2)
			expect(flowA?.tasks[0].id).toBe("1.1")
			expect(flowA?.tasks[1].id).toBe("1.2")

			expect(flowB?.tasks).toHaveLength(1)
			expect(flowB?.tasks[0].id).toBe("2.1")
		})

		it("should resolve task dependencies within a flow", async () => {
			const mockPRD = `
project:
  name: "Test"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order: []

flows:
  - name: "Flow A"
    priority: 1
    files: []
    checklist: []

tasks:
  - id: "1.1"
    name: "Task 1"
    flow: "Flow A"
    status: "pending"
    context_required: []
  
  - id: "1.2"
    name: "Task 2"
    flow: "Flow A"
    status: "pending"
    context_required: []
  
  - id: "1.3"
    name: "Task 3"
    flow: "Flow A"
    status: "pending"
    context_required: []
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			const flowA = plan.flows.find((f) => f.name === "Flow A")
			expect(flowA?.tasks).toHaveLength(3)

			// Task 1.2 should depend on 1.1
			const task2 = flowA?.tasks.find((t) => t.id === "1.2")
			expect(task2?.dependencies).toContain("1.1")

			// Task 1.3 should depend on 1.2
			const task3 = flowA?.tasks.find((t) => t.id === "1.3")
			expect(task3?.dependencies).toContain("1.2")

			// Tasks should be ordered: 1.1, 1.2, 1.3
			expect(flowA?.tasks[0].id).toBe("1.1")
			expect(flowA?.tasks[1].id).toBe("1.2")
			expect(flowA?.tasks[2].id).toBe("1.3")
		})

		it("should infer flow dependencies based on priority", async () => {
			const mockPRD = `
project:
  name: "Test"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order: []

flows:
  - name: "Flow 1"
    priority: 1
    files: []
    checklist: []
  
  - name: "Flow 2"
    priority: 2
    files: []
    checklist: []
  
  - name: "Flow 3"
    priority: 3
    files: []
    checklist: []

tasks: []
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			// Flow 1 has no dependencies (highest priority)
			const flow1 = plan.flows.find((f) => f.name === "Flow 1")
			expect(flow1?.dependencies).toHaveLength(0)

			// Flow 2 depends on Flow 1
			const flow2 = plan.flows.find((f) => f.name === "Flow 2")
			expect(flow2?.dependencies).toContain("Flow 1")

			// Flow 3 depends on Flow 1 and Flow 2
			const flow3 = plan.flows.find((f) => f.name === "Flow 3")
			expect(flow3?.dependencies).toContain("Flow 1")
			expect(flow3?.dependencies).toContain("Flow 2")
		})

		it("should calculate total tasks correctly", async () => {
			const mockPRD = `
project:
  name: "Test"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order: []

flows:
  - name: "Flow A"
    priority: 1
    files: []
    checklist: []

tasks:
  - id: "1.1"
    name: "Task 1"
    flow: "Flow A"
    status: "pending"
    context_required: []
  
  - id: "1.2"
    name: "Task 2"
    flow: "Flow A"
    status: "pending"
    context_required: []
  
  - id: "1.3"
    name: "Task 3"
    flow: "Flow A"
    status: "pending"
    context_required: []
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			expect(plan.totalTasks).toBe(3)
		})

		it("should estimate execution time", async () => {
			const mockPRD = `
project:
  name: "Test"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order: []

flows:
  - name: "Flow A"
    priority: 1
    files: []
    checklist: []

tasks:
  - id: "1.1"
    name: "Task 1"
    flow: "Flow A"
    status: "pending"
    context_required: []
  
  - id: "1.2"
    name: "Task 2"
    flow: "Flow A"
    status: "pending"
    context_required: []
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			// 2 tasks * 10 min = 20 min
			expect(plan.estimatedTime).toBe("20 min")
		})

		it("should estimate time in hours and minutes for longer durations", async () => {
			const mockPRD = `
project:
  name: "Test"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order: []

flows:
  - name: "Flow A"
    priority: 1
    files: []
    checklist: []

tasks:
${Array.from({ length: 10 }, (_, i) => `  - id: "1.${i + 1}"\n    name: "Task ${i + 1}"\n    flow: "Flow A"\n    status: "pending"\n    context_required: []`).join("\n")}
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			// 10 tasks * 10 min = 100 min = 1 hr 40 min
			expect(plan.estimatedTime).toBe("1 hr 40 min")
		})

		it("should handle cross-phase dependencies", async () => {
			const mockPRD = `
project:
  name: "Test"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order: []

flows:
  - name: "Phase 3"
    priority: 3
    files: []
    checklist: []
  
  - name: "Phase 4"
    priority: 4
    files: []
    checklist: []

tasks:
  - id: "3.3"
    name: "Threat Modeler"
    flow: "Phase 3"
    status: "pending"
    context_required: []
  
  - id: "4.1"
    name: "Context Curator"
    flow: "Phase 4"
    status: "pending"
    context_required: []
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			const phase4 = plan.flows.find((f) => f.name === "Phase 4")
			const task41 = phase4?.tasks.find((t) => t.id === "4.1")

			// Task 4.1 should depend on 3.3
			expect(task41?.dependencies).toContain("3.3")
		})

		it("should throw error for invalid PRD configuration", async () => {
			const invalidPRD = `
project:
  name: "Test"
  version: "1.0.0"
`

			vi.mocked(fs.readFile).mockResolvedValue(invalidPRD)

			await expect(partitioner.partition()).rejects.toThrow("Invalid PRD configuration")
		})

		it("should estimate task time based on context requirements", async () => {
			const mockPRD = `
project:
  name: "Test"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order: []

flows:
  - name: "Flow A"
    priority: 1
    files: []
    checklist: []

tasks:
  - id: "1.1"
    name: "Simple Task"
    flow: "Flow A"
    status: "pending"
    context_required: []
  
  - id: "1.2"
    name: "Medium Task"
    flow: "Flow A"
    status: "pending"
    context_required:
      - "file1.ts"
      - "file2.ts"
  
  - id: "1.3"
    name: "Complex Task"
    flow: "Flow A"
    status: "pending"
    context_required:
      - "file1.ts"
      - "file2.ts"
      - "file3.ts"
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			const flowA = plan.flows.find((f) => f.name === "Flow A")

			const simpleTask = flowA?.tasks.find((t) => t.id === "1.1")
			expect(simpleTask?.estimatedTime).toBe("5 min")

			const mediumTask = flowA?.tasks.find((t) => t.id === "1.2")
			expect(mediumTask?.estimatedTime).toBe("10 min")

			const complexTask = flowA?.tasks.find((t) => t.id === "1.3")
			expect(complexTask?.estimatedTime).toBe("15 min")
		})
	})

	describe("edge cases", () => {
		it("should handle empty flows", async () => {
			const mockPRD = `
project:
  name: "Test"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order: []

flows:
  - name: "Empty Flow"
    priority: 1
    files: []
    checklist: []

tasks: []
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			expect(plan.flows).toHaveLength(1)
			expect(plan.flows[0].tasks).toHaveLength(0)
			expect(plan.totalTasks).toBe(0)
		})

		it("should handle tasks with no context requirements", async () => {
			const mockPRD = `
project:
  name: "Test"
  version: "1.0.0"
  description: "Test"

context:
  max_tokens: 8000
  priority_order: []

flows:
  - name: "Flow A"
    priority: 1
    files: []
    checklist: []

tasks:
  - id: "1.1"
    name: "Task without context"
    flow: "Flow A"
    status: "pending"
    context_required: []
`

			vi.mocked(fs.readFile).mockResolvedValue(mockPRD)

			const plan = await partitioner.partition()

			const task = plan.flows[0].tasks[0]
			expect(task.contextRequired).toEqual([])
			expect(task.estimatedTime).toBe("5 min")
		})
	})
})
