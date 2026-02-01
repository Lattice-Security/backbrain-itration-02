// kilocode_change - new file
import * as fs from "fs/promises"
import * as path from "path"
import { SecurityIssue } from "./types"

/**
 * Configuration options for the Context Curator
 */
export interface ContextCuratorOptions {
	progressFile: string // Path to progress.txt
	agentsFile: string // Path to AGENTS.md
	maxTokens: number // Token budget (default: 8000)
}

/**
 * Information about the current analysis task
 */
export interface TaskInfo {
	id: string
	flowName: string
	filePath: string
	imports: string[] // Files this task's file imports
}

/**
 * A finding from a previous analysis task
 */
export interface Finding {
	taskId: string
	flowName: string
	filePath: string
	timestamp: string
	findings: string[]
	learnings: string[]
}

/**
 * Context item with relevance score for prioritization
 */
interface ContextItem {
	content: string
	relevance: number
	tokenCount: number
	type: "pattern" | "checklist" | "example" | "finding"
}

/**
 * Curated context for a fresh agent
 */
export interface CuratedContext {
	codebasePatterns: string // From AGENTS.md
	flowChecklist: string[] // Current flow items
	vibeCodeExamples: string // Relevant examples
	priorFindings: Finding[] // Relevant findings
	totalTokens: number // Actual token count
}

/**
 * ContextCurator builds curated context for fresh agents within a token budget.
 *
 * Priority order:
 * 1. Codebase patterns (always included)
 * 2. Current flow checklist items (always included)
 * 3. Vibe-code examples (always included)
 * 4. Prior findings (selective, based on relevance)
 */
export class ContextCurator {
	private readonly maxTokens: number
	private readonly progressFile: string
	private readonly agentsFile: string

	constructor(options: ContextCuratorOptions) {
		this.progressFile = options.progressFile
		this.agentsFile = options.agentsFile
		this.maxTokens = options.maxTokens
	}

	/**
	 * Curate context for a specific task within token budget
	 */
	async curate(task: TaskInfo): Promise<CuratedContext> {
		// Load all available context
		const codebasePatterns = await this.loadCodebasePatterns()
		const allFindings = await this.loadAllFindings()
		const flowChecklist = await this.extractFlowChecklist(task.flowName)
		const vibeCodeExamples = await this.extractVibeCodeExamples(task.filePath)

		// Build context items with relevance scores
		const contextItems: ContextItem[] = []

		// Always include: codebase patterns (highest priority)
		contextItems.push({
			content: codebasePatterns,
			relevance: 1.0,
			tokenCount: this.estimateTokens(codebasePatterns),
			type: "pattern",
		})

		// Always include: flow checklist
		const checklistContent = flowChecklist.join("\n")
		contextItems.push({
			content: checklistContent,
			relevance: 1.0,
			tokenCount: this.estimateTokens(checklistContent),
			type: "checklist",
		})

		// Always include: vibe-code examples
		contextItems.push({
			content: vibeCodeExamples,
			relevance: 1.0,
			tokenCount: this.estimateTokens(vibeCodeExamples),
			type: "example",
		})

		// Selective: prior findings based on relevance
		for (const finding of allFindings) {
			const relevance = this.calculateRelevance(finding, task)
			if (relevance > 0) {
				const findingContent = this.formatFinding(finding)
				contextItems.push({
					content: findingContent,
					relevance,
					tokenCount: this.estimateTokens(findingContent),
					type: "finding",
				})
			}
		}

		// Enforce token budget
		const selectedItems = this.enforceTokenBudget(contextItems)

		// Build final curated context
		const selectedFindings = allFindings.filter((finding) => {
			const findingContent = this.formatFinding(finding)
			return selectedItems.some((item) => item.type === "finding" && item.content === findingContent)
		})

		const totalTokens = selectedItems.reduce((sum, item) => sum + item.tokenCount, 0)

		return {
			codebasePatterns,
			flowChecklist,
			vibeCodeExamples,
			priorFindings: selectedFindings,
			totalTokens,
		}
	}

	/**
	 * Load codebase patterns from AGENTS.md
	 */
	private async loadCodebasePatterns(): Promise<string> {
		try {
			const content = await fs.readFile(this.agentsFile, "utf-8")

			// Extract "Codebase Patterns" or "Discovered Patterns" section
			const patternMatch = content.match(/##\s+(Codebase Patterns|Discovered Patterns)[\s\S]*?(?=\n##\s+|$)/i)

			if (patternMatch) {
				return patternMatch[0].trim()
			}

			// Fallback: return first section if no patterns section found
			const firstSection = content.split("\n##")[0]
			return firstSection.trim()
		} catch (error) {
			// If file doesn't exist, return empty patterns
			return "## Codebase Patterns\n\n(No patterns discovered yet)"
		}
	}

	/**
	 * Load all findings from progress.txt
	 */
	private async loadAllFindings(): Promise<Finding[]> {
		try {
			const content = await fs.readFile(this.progressFile, "utf-8")
			return this.parseFindings(content)
		} catch (error) {
			// If file doesn't exist, return empty findings
			return []
		}
	}

	/**
	 * Parse findings from progress.txt content
	 */
	private parseFindings(content: string): Finding[] {
		const findings: Finding[] = []

		// Match task entries: ## YYYY-MM-DD ... - Task: ...
		const taskRegex = /##\s+(\d{4}-\d{2}-\d{2}[^\n]*?)\s+-\s+Task:\s+([^\n]+)/g
		const sections = content.split(taskRegex)

		// Process sections (format: [text, date, task, content, date, task, content, ...])
		for (let i = 1; i < sections.length; i += 3) {
			const timestamp = sections[i]?.trim()
			const taskInfo = sections[i + 1]?.trim()
			const sectionContent = sections[i + 2]?.trim()

			if (!timestamp || !taskInfo || !sectionContent) {
				continue
			}

			// Extract task ID and flow name from task info
			// Format: "4.1 Context Curator" or "auth/login.ts (Auth Flow)"
			const taskMatch = taskInfo.match(/^([\d.]+)\s+(.+)$/) || taskInfo.match(/^([^\s(]+)\s*\(([^)]+)\)/)

			const taskId = taskMatch?.[1] || taskInfo
			const flowName = taskMatch?.[2] || "Unknown"

			// Extract file path (look for common patterns)
			const fileMatch = sectionContent.match(/(?:File|Path|Analyzing):\s*([^\s\n]+)/)
			const filePath = fileMatch?.[1] || taskInfo

			// Extract findings (lines starting with - [PASS], - [FAIL], - [✓], etc.)
			const findingLines = sectionContent.match(/^[\s]*[-*]\s+\[?(?:PASS|FAIL|✓|✗|x)\]?[^\n]+/gim) || []

			// Extract learnings (section starting with "Learnings")
			const learningsMatch = sectionContent.match(/\*\*Learnings[^:]*:\*\*[\s\S]*?(?=\n\*\*|\n##|$)/i)
			const learningLines = learningsMatch
				? learningsMatch[0]
						.split("\n")
						.slice(1)
						.filter((line) => line.trim().startsWith("-"))
						.map((line) => line.trim())
				: []

			findings.push({
				taskId,
				flowName,
				filePath,
				timestamp,
				findings: findingLines.map((line) => line.trim()),
				learnings: learningLines,
			})
		}

		return findings
	}

	/**
	 * Extract checklist items relevant to the current flow
	 */
	private async extractFlowChecklist(flowName: string): Promise<string[]> {
		// For now, return generic checklist items
		// In a full implementation, this would read from threat-modeler output
		return [
			`Security checklist for ${flowName}:`,
			"- Verify input validation",
			"- Check authentication/authorization",
			"- Review error handling",
			"- Validate data access patterns",
		]
	}

	/**
	 * Extract vibe-code examples relevant to the file type
	 */
	private async extractVibeCodeExamples(filePath: string): Promise<string> {
		const ext = path.extname(filePath)

		// Return examples based on file type
		const examples: Record<string, string> = {
			".ts": `## TypeScript Vibe-Code Examples

**Good Pattern:**
\`\`\`typescript
// Proper error handling
try {
  await riskyOperation()
} catch (error) {
  logger.error('Operation failed', { error })
  throw new AppError('User-friendly message')
}
\`\`\`

**Bad Pattern (AI-generated):**
\`\`\`typescript
// Missing error handling
await riskyOperation() // No try-catch!
\`\`\``,

			".js": `## JavaScript Vibe-Code Examples

**Good Pattern:**
\`\`\`javascript
// Proper async/await
async function fetchData() {
  const response = await fetch(url)
  return response.json()
}
\`\`\`

**Bad Pattern (AI-generated):**
\`\`\`javascript
// Mixed promises and callbacks
fetch(url).then(r => r.json()).then(data => callback(data))
\`\`\``,
		}

		return examples[ext] || "## Vibe-Code Examples\n\n(No specific examples for this file type)"
	}

	/**
	 * Calculate relevance score for a finding relative to current task
	 */
	private calculateRelevance(finding: Finding, task: TaskInfo): number {
		let relevance = 0

		// High relevance: current task imports this file
		if (task.imports.includes(finding.filePath)) {
			relevance += 0.8
		}

		// Medium relevance: same flow
		if (finding.flowName === task.flowName) {
			relevance += 0.5
		}

		// Low relevance: related file patterns
		const taskDir = path.dirname(task.filePath)
		const findingDir = path.dirname(finding.filePath)
		if (taskDir === findingDir) {
			relevance += 0.3
		}

		// Boost relevance if finding has learnings
		if (finding.learnings.length > 0) {
			relevance += 0.2
		}

		// Cap at 1.0
		return Math.min(relevance, 1.0)
	}

	/**
	 * Enforce token budget by selecting highest relevance items
	 */
	private enforceTokenBudget(items: ContextItem[]): ContextItem[] {
		// Sort by relevance (descending), then by type priority
		const typePriority: Record<string, number> = {
			pattern: 4,
			checklist: 3,
			example: 2,
			finding: 1,
		}

		const sorted = items.sort((a, b) => {
			if (a.relevance !== b.relevance) {
				return b.relevance - a.relevance
			}
			return typePriority[b.type] - typePriority[a.type]
		})

		// Select items until budget is reached
		const selected: ContextItem[] = []
		let totalTokens = 0

		for (const item of sorted) {
			if (totalTokens + item.tokenCount <= this.maxTokens) {
				selected.push(item)
				totalTokens += item.tokenCount
			} else if (item.relevance === 1.0) {
				// Always include high-priority items (patterns, checklist, examples)
				// even if it exceeds budget slightly
				selected.push(item)
				totalTokens += item.tokenCount
			}
		}

		return selected
	}

	/**
	 * Estimate token count using simple heuristic (~4 chars per token)
	 */
	private estimateTokens(text: string): number {
		return Math.ceil(text.length / 4)
	}

	/**
	 * Format a finding for inclusion in context
	 */
	private formatFinding(finding: Finding): string {
		const lines = [
			`## ${finding.timestamp} - ${finding.taskId} (${finding.flowName})`,
			`File: ${finding.filePath}`,
			"",
			"**Findings:**",
			...finding.findings,
		]

		if (finding.learnings.length > 0) {
			lines.push("", "**Learnings:**", ...finding.learnings)
		}

		return lines.join("\n")
	}
}
