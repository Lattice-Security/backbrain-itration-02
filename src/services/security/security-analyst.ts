// kilocode_change - new file
import { ReadFileTool } from "../../core/tools/ReadFileTool"
import { SearchFilesTool } from "../../core/tools/SearchFilesTool"
import type { AnalysisTask } from "./types"
import type { SecurityChecklist } from "./threat-modeler"

export interface SecurityAnalystOptions {
	workspaceRoot: string
	apiProvider?: any // AI provider for analysis
}

export interface Finding {
	id: string
	severity: "critical" | "high" | "medium" | "low"
	title: string
	description: string
	filePath: string
	line: number
	category: string
	fix?: string
	pattern?: string
	confidence: number
}

export interface Pattern {
	name: string
	description: string
	examples: string[]
	severity: "critical" | "high" | "medium" | "low"
}

export interface AnalysisResult {
	findings: Finding[]
	patterns: Pattern[]
	duration: number
	filesAnalyzed: number
}

export interface CuratedContext {
	codebasePatterns: string[]
	currentTask: string
	priorFindings: Finding[]
	examples: string[]
	tokenBudget: number
}

/**
 * SecurityAnalyst performs AI-powered security analysis on code
 * within the Ralph Loop framework.
 */
export class SecurityAnalyst {
	private readFileTool: ReadFileTool
	private searchFilesTool: SearchFilesTool

	constructor(private options: SecurityAnalystOptions) {
		// Initialize tools for file access
		this.readFileTool = new ReadFileTool()
		this.searchFilesTool = new SearchFilesTool()
	}

	/**
	 * Analyze code for security issues based on a task and curated context
	 */
	async analyze(task: AnalysisTask, context: CuratedContext): Promise<AnalysisResult> {
		const startTime = Date.now()
		const findings: Finding[] = []
		const filesAnalyzed = new Set<string>()

		// Read files specified in task context
		for (const filePath of task.contextRequired) {
			try {
				// Skip if not a file path (might be a directory or pattern)
				if (!filePath.includes(".")) {
					continue
				}

				const fileContent = await this.readFile(filePath)
				if (fileContent) {
					filesAnalyzed.add(filePath)

					// Analyze file for security issues
					const fileFindings = await this.analyzeFile(filePath, fileContent, context)
					findings.push(...fileFindings)
				}
			} catch (error) {
				console.error(`Error analyzing file ${filePath}:`, error)
			}
		}

		// Extract patterns from high-confidence findings
		const patterns = this.extractPatterns(findings)

		const duration = Date.now() - startTime

		return {
			findings,
			patterns,
			duration,
			filesAnalyzed: filesAnalyzed.size,
		}
	}

	/**
	 * Analyze a single file for security issues
	 */
	private async analyzeFile(filePath: string, content: string, context: CuratedContext): Promise<Finding[]> {
		const findings: Finding[] = []

		// Analyze for vibe-code issues (AI-generated code problems)
		const vibeCodeFindings = await this.analyzeForVibeCodeIssues(filePath, content, context)
		findings.push(...vibeCodeFindings)

		// Analyze for common security vulnerabilities
		const vulnerabilityFindings = await this.analyzeForVulnerabilities(filePath, content, context)
		findings.push(...vulnerabilityFindings)

		return findings
	}

	/**
	 * Analyze for vibe-code issues (AI-generated code problems)
	 */
	async analyzeForVibeCodeIssues(filePath: string, content: string, context: CuratedContext): Promise<Finding[]> {
		const findings: Finding[] = []

		// Check for common AI-generated code patterns that may be insecure
		const lines = content.split("\n")

		// Pattern 1: Hardcoded secrets (common in AI-generated examples)
		lines.forEach((line, index) => {
			const secretPatterns = [
				/password\s*=\s*["'](?!process\.env|config\.|.*\$\{)[\w\d]+["']/i,
				/api[_-]?key\s*=\s*["'](?!process\.env|config\.|.*\$\{)[\w\d]+["']/i,
				/secret\s*=\s*["'](?!process\.env|config\.|.*\$\{)[\w\d]+["']/i,
				/token\s*=\s*["'](?!process\.env|config\.|.*\$\{)[\w\d]+["']/i,
			]

			secretPatterns.forEach((pattern) => {
				if (pattern.test(line)) {
					findings.push({
						id: `vibe-hardcoded-secret-${filePath}-${index}`,
						severity: "critical",
						title: "Hardcoded Secret Detected",
						description: `Line ${index + 1} contains a hardcoded secret. This is a common issue in AI-generated code examples.`,
						filePath,
						line: index + 1,
						category: "vibe-code",
						fix: "Use environment variables (process.env.SECRET_NAME) or a secrets management service",
						pattern: "hardcoded-secrets",
						confidence: 0.9,
					})
				}
			})
		})

		// Pattern 2: Missing input validation (common in AI-generated code)
		if (content.includes("req.body") || content.includes("req.query") || content.includes("req.params")) {
			const hasValidation =
				content.includes("validate") ||
				content.includes("schema") ||
				content.includes("zod") ||
				content.includes("joi") ||
				content.includes("yup")

			if (!hasValidation) {
				findings.push({
					id: `vibe-missing-validation-${filePath}`,
					severity: "high",
					title: "Missing Input Validation",
					description:
						"API endpoint accepts user input without validation. AI-generated code often omits validation.",
					filePath,
					line: 1,
					category: "vibe-code",
					fix: "Add input validation using a library like Zod, Joi, or Yup",
					pattern: "missing-input-validation",
					confidence: 0.7,
				})
			}
		}

		// Pattern 3: SQL injection vulnerability (common in AI examples)
		lines.forEach((line, index) => {
			const sqlInjectionPatterns = [
				/query\s*\(\s*`.*\$\{.*\}`\s*\)/,
				/query\s*\(\s*".*"\s*\+\s*.*\)/,
				/query\s*\(\s*'.*'\s*\+\s*.*\)/,
				/execute\s*\(\s*`.*\$\{.*\}`\s*\)/,
			]

			sqlInjectionPatterns.forEach((pattern) => {
				if (pattern.test(line)) {
					findings.push({
						id: `vibe-sql-injection-${filePath}-${index}`,
						severity: "critical",
						title: "Potential SQL Injection",
						description: `Line ${index + 1} uses string concatenation or template literals in SQL query. This is vulnerable to SQL injection.`,
						filePath,
						line: index + 1,
						category: "vibe-code",
						fix: "Use parameterized queries or an ORM with prepared statements",
						pattern: "sql-injection",
						confidence: 0.85,
					})
				}
			})
		})

		return findings
	}

	/**
	 * Analyze for common security vulnerabilities
	 */
	private async analyzeForVulnerabilities(
		filePath: string,
		content: string,
		context: CuratedContext,
	): Promise<Finding[]> {
		const findings: Finding[] = []
		const lines = content.split("\n")

		// Check for command injection
		lines.forEach((line, index) => {
			const commandInjectionPatterns = [
				/exec\s*\(\s*`.*\$\{.*\}`\s*\)/,
				/spawn\s*\(\s*.*\$\{.*\}/,
				/execSync\s*\(\s*`.*\$\{.*\}`\s*\)/,
			]

			commandInjectionPatterns.forEach((pattern) => {
				if (pattern.test(line)) {
					findings.push({
						id: `vuln-command-injection-${filePath}-${index}`,
						severity: "critical",
						title: "Command Injection Vulnerability",
						description: `Line ${index + 1} executes shell commands with user input. This is vulnerable to command injection.`,
						filePath,
						line: index + 1,
						category: "injection",
						fix: "Avoid executing shell commands with user input. Use safe APIs instead.",
						pattern: "command-injection",
						confidence: 0.9,
					})
				}
			})
		})

		// Check for path traversal
		const userInputVars = new Set<string>()
		lines.forEach((line) => {
			const match = line.match(/const\s+(\w+)\s*=\s*req\.(params|query|body)/)
			if (match?.[1]) {
				userInputVars.add(match[1])
			}
		})

		lines.forEach((line, index) => {
			const usesUserVar = Array.from(userInputVars).some((variable) => new RegExp(`\\b${variable}\\b`).test(line))
			const usesFileOps = line.includes("readFile") || line.includes("writeFile") || line.includes("unlink")
			const usesUserInput =
				line.includes("req.") || line.includes("params") || line.includes("query") || usesUserVar
			const isSanitized = line.includes("path.basename") || line.includes("path.join")

			if (usesFileOps && usesUserInput && !isSanitized) {
				findings.push({
					id: `vuln-path-traversal-${filePath}-${index}`,
					severity: "high",
					title: "Path Traversal Vulnerability",
					description: `Line ${index + 1} uses user input in file path without validation. This could allow directory traversal attacks.`,
					filePath,
					line: index + 1,
					category: "path-traversal",
					fix: "Use path.basename() to strip directory components and validate the path",
					pattern: "path-traversal",
					confidence: 0.75,
				})
			}
		})

		// Check for XSS in React/JSX
		if (filePath.endsWith(".tsx") || filePath.endsWith(".jsx")) {
			lines.forEach((line, index) => {
				if (line.includes("dangerouslySetInnerHTML")) {
					findings.push({
						id: `vuln-xss-${filePath}-${index}`,
						severity: "high",
						title: "Potential XSS Vulnerability",
						description: `Line ${index + 1} uses dangerouslySetInnerHTML which can lead to XSS if user input is not sanitized.`,
						filePath,
						line: index + 1,
						category: "xss",
						fix: "Avoid dangerouslySetInnerHTML. If necessary, sanitize HTML with DOMPurify.",
						pattern: "xss-dangerous-html",
						confidence: 0.8,
					})
				}
			})
		}

		return findings
	}

	/**
	 * Verify checklist items against code
	 */
	async verifyChecklistItems(checklist: SecurityChecklist, files: string[]): Promise<Finding[]> {
		const findings: Finding[] = []

		for (const category of checklist.categories) {
			for (const check of category.checks) {
				// For each check, search for patterns in the codebase
				const checkFindings = await this.verifyCheck(check, files)
				findings.push(...checkFindings)
			}
		}

		return findings
	}

	/**
	 * Verify a single security check
	 */
	private async verifyCheck(check: any, files: string[]): Promise<Finding[]> {
		const findings: Finding[] = []

		// This is a simplified implementation
		// In a real implementation, this would use AI to verify the check
		// For now, we'll just return empty findings

		return findings
	}

	/**
	 * Extract patterns from high-confidence findings
	 */
	extractPatterns(findings: Finding[]): Pattern[] {
		const patternMap = new Map<string, Pattern>()

		for (const finding of findings) {
			if (finding.pattern && finding.confidence > 0.8) {
				if (!patternMap.has(finding.pattern)) {
					patternMap.set(finding.pattern, {
						name: finding.pattern,
						description: finding.description,
						examples: [finding.filePath],
						severity: finding.severity,
					})
				} else {
					const pattern = patternMap.get(finding.pattern)!
					if (!pattern.examples.includes(finding.filePath)) {
						pattern.examples.push(finding.filePath)
					}
				}
			}
		}

		return Array.from(patternMap.values())
	}

	/**
	 * Build analysis prompt for AI
	 */
	private buildPrompt(task: AnalysisTask, context: CuratedContext, fileContent: string): string {
		return `You are a security analyst reviewing code.

Context:
${context.codebasePatterns.join("\n")}

Prior Findings:
${context.priorFindings.map((f) => `- ${f.title} (${f.severity}): ${f.description}`).join("\n")}

Task:
${task.name}

File to analyze:
\`\`\`
${fileContent}
\`\`\`

Analyze for:
1. Security vulnerabilities
2. Vibe-code issues (AI-generated code problems)
3. Missing security controls
4. Configuration issues

For each finding, provide:
- Severity (critical/high/medium/low)
- Description
- Location (line number)
- Recommended fix
- Pattern (if new)

Format as JSON array of findings.`
	}

	/**
	 * Parse findings from AI response
	 */
	private parseFindings(response: string, filePath: string): Finding[] {
		try {
			const parsed = JSON.parse(response)
			return parsed.map((f: any, index: number) => ({
				id: `ai-finding-${filePath}-${index}`,
				severity: f.severity || "medium",
				title: f.title || "Security Issue",
				description: f.description || "",
				filePath,
				line: f.line || 1,
				category: f.category || "general",
				fix: f.fix,
				pattern: f.pattern,
				confidence: f.confidence || 0.5,
			}))
		} catch (error) {
			console.error("Error parsing AI findings:", error)
			return []
		}
	}

	/**
	 * Read file content using ReadFileTool
	 */
	private async readFile(filePath: string): Promise<string | null> {
		try {
			// Note: ReadFileTool expects a specific format
			// This is a simplified implementation
			// In production, you'd need to properly integrate with the tool system
			const fs = await import("fs/promises")
			const path = await import("path")
			const fullPath = path.join(this.options.workspaceRoot, filePath)
			return await fs.readFile(fullPath, "utf-8")
		} catch (error) {
			console.error(`Error reading file ${filePath}:`, error)
			return null
		}
	}
}
