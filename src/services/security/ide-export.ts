// kilocode_change - new file
import type { SecurityIssue, ExportFormat } from "./types"

/**
 * Export formats for different IDEs and tools
 */
export interface IdeExportFormats {
	cursor: string // Markdown prompt for Cursor/Antigravity/Windsurf
	cline: string // JSON for Cline/Roo Code/Kilo Code
	plain: string // Plain text for clipboard
}

/**
 * Export options for customizing output
 */
export interface ExportOptions {
	includeContext?: boolean
	includeCodeSnippet?: boolean
	format?: ExportFormat
}

/**
 * Service for exporting security issues to external IDEs and tools
 */
export class IdeExportService {
	/**
	 * Format a single issue for explanation request
	 */
	formatExplanation(issue: SecurityIssue, options: ExportOptions = {}): IdeExportFormats {
		const cursor = this.formatCursorExplanation(issue)
		const cline = this.formatClineExplanation(issue, options)
		const plain = this.formatPlainExplanation(issue)

		return { cursor, cline, plain }
	}

	/**
	 * Format a single issue for fix request
	 */
	formatFixRequest(issue: SecurityIssue, options: ExportOptions = {}): IdeExportFormats {
		const cursor = this.formatCursorFixRequest(issue)
		const cline = this.formatClineFixRequest(issue, options)
		const plain = this.formatPlainFixRequest(issue)

		return { cursor, cline, plain }
	}

	/**
	 * Format multiple issues for batch fix
	 */
	formatBatchFix(issues: SecurityIssue[], options: ExportOptions = {}): IdeExportFormats {
		const cursor = this.formatCursorBatchFix(issues)
		const cline = this.formatClineBatchFix(issues, options)
		const plain = this.formatPlainBatchFix(issues)

		return { cursor, cline, plain }
	}

	/**
	 * Get export content for a specific format
	 */
	getExportContent(formats: IdeExportFormats, format: ExportFormat): string {
		switch (format) {
			case "cursor":
			case "antigravity":
			case "windsurf":
				return formats.cursor
			case "cline":
			case "roo-code":
			case "kilocode-cli":
				return formats.cline
			default:
				return formats.plain
		}
	}

	// Private formatting methods for Cursor/Antigravity/Windsurf (Markdown)

	private formatCursorExplanation(issue: SecurityIssue): string {
		return `## Security Issue Explanation Request

**Issue:** ${issue.title}
**Severity:** ${issue.severity.toUpperCase()}
**Location:** ${issue.file}:${issue.line}${issue.column ? `:${issue.column}` : ""}
${issue.cwe ? `**CWE:** ${issue.cwe}` : ""}

**Description:**
${issue.description}

Please explain:

1. Why is this a security concern?
2. What is the potential impact?
3. What is the recommended fix?
${issue.fixSuggestion ? `\n**Suggested Fix:**\n${issue.fixSuggestion}` : ""}`
	}

	private formatCursorFixRequest(issue: SecurityIssue): string {
		return `## Security Issue Fix Request

**Issue:** ${issue.title}
**Severity:** ${issue.severity.toUpperCase()}
**Location:** ${issue.file}:${issue.line}${issue.column ? `:${issue.column}` : ""}
${issue.cwe ? `**CWE:** ${issue.cwe}` : ""}

**Description:**
${issue.description}
${issue.fixSuggestion ? `\n**Suggested Fix:**\n${issue.fixSuggestion}\n` : ""}

Please fix this security issue. After fixing:

1. Explain what you changed
2. Verify the fix doesn't break existing functionality
3. Add tests if appropriate`
	}

	private formatCursorBatchFix(issues: SecurityIssue[]): string {
		const criticalCount = issues.filter((i) => i.severity === "critical").length
		const highCount = issues.filter((i) => i.severity === "high").length
		const mediumCount = issues.filter((i) => i.severity === "medium").length
		const lowCount = issues.filter((i) => i.severity === "low").length

		let markdown = `## Batch Security Issue Fix Request

**Total Issues:** ${issues.length}
- Critical: ${criticalCount}
- High: ${highCount}
- Medium: ${mediumCount}
- Low: ${lowCount}

Please fix the following security issues in priority order:

`

		// Sort by severity (critical > high > medium > low)
		const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 }
		const sortedIssues = [...issues].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity])

		sortedIssues.forEach((issue, index) => {
			markdown += `### ${index + 1}. ${issue.title} [${issue.severity.toUpperCase()}]

**Location:** ${issue.file}:${issue.line}
**Description:** ${issue.description}
${issue.fixSuggestion ? `**Suggested Fix:** ${issue.fixSuggestion}` : ""}

`
		})

		markdown += `After fixing all issues:

1. Verify no functionality is broken
2. Run existing tests
3. Add new tests for security fixes if appropriate`

		return markdown
	}

	// Private formatting methods for Cline/Roo Code/Kilo Code (JSON)

	private formatClineExplanation(issue: SecurityIssue, options: ExportOptions): string {
		const payload = {
			task: "explain_security_issue",
			context: {
				issue: {
					id: issue.id,
					severity: issue.severity,
					type: issue.type,
					title: issue.title,
					description: issue.description,
					file: issue.file,
					line: issue.line,
					column: issue.column,
					cwe: issue.cwe,
					fixSuggestion: issue.fixSuggestion,
				},
				instructions: [
					"Explain why this is a security concern",
					"Describe the potential impact",
					"Provide a recommended fix",
				],
			},
		}

		return JSON.stringify(payload, null, 2)
	}

	private formatClineFixRequest(issue: SecurityIssue, options: ExportOptions): string {
		const payload = {
			task: "fix_security_issue",
			context: {
				issue: {
					id: issue.id,
					severity: issue.severity,
					type: issue.type,
					title: issue.title,
					description: issue.description,
					file: issue.file,
					line: issue.line,
					column: issue.column,
					cwe: issue.cwe,
					fixSuggestion: issue.fixSuggestion,
				},
				instructions: [
					"Fix the security issue",
					"Explain what you changed",
					"Verify the fix doesn't break existing functionality",
					"Add tests if appropriate",
				],
			},
		}

		return JSON.stringify(payload, null, 2)
	}

	private formatClineBatchFix(issues: SecurityIssue[], options: ExportOptions): string {
		const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 }
		const sortedIssues = [...issues].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity])

		const payload = {
			task: "fix_security_issues_batch",
			context: {
				issues: sortedIssues.map((issue) => ({
					id: issue.id,
					severity: issue.severity,
					type: issue.type,
					title: issue.title,
					description: issue.description,
					file: issue.file,
					line: issue.line,
					column: issue.column,
					cwe: issue.cwe,
					fixSuggestion: issue.fixSuggestion,
				})),
				summary: {
					total: issues.length,
					critical: issues.filter((i) => i.severity === "critical").length,
					high: issues.filter((i) => i.severity === "high").length,
					medium: issues.filter((i) => i.severity === "medium").length,
					low: issues.filter((i) => i.severity === "low").length,
				},
				instructions: [
					"Fix all security issues in priority order (critical first)",
					"Verify no functionality is broken",
					"Run existing tests",
					"Add new tests for security fixes if appropriate",
				],
			},
		}

		return JSON.stringify(payload, null, 2)
	}

	// Private formatting methods for plain text

	private formatPlainExplanation(issue: SecurityIssue): string {
		let text = `Security Issue Explanation Request\n`
		text += `${"=".repeat(40)}\n\n`
		text += `Issue: ${issue.title}\n`
		text += `Severity: ${issue.severity.toUpperCase()}\n`
		text += `Location: ${issue.file}:${issue.line}${issue.column ? `:${issue.column}` : ""}\n`
		if (issue.cwe) {
			text += `CWE: ${issue.cwe}\n`
		}
		text += `\nDescription:\n${issue.description}\n\n`
		text += `Please explain:\n`
		text += `1. Why is this a security concern?\n`
		text += `2. What is the potential impact?\n`
		text += `3. What is the recommended fix?\n`
		if (issue.fixSuggestion) {
			text += `\nSuggested Fix:\n${issue.fixSuggestion}\n`
		}

		return text
	}

	private formatPlainFixRequest(issue: SecurityIssue): string {
		let text = `Security Issue Fix Request\n`
		text += `${"=".repeat(40)}\n\n`
		text += `Issue: ${issue.title}\n`
		text += `Severity: ${issue.severity.toUpperCase()}\n`
		text += `Location: ${issue.file}:${issue.line}${issue.column ? `:${issue.column}` : ""}\n`
		if (issue.cwe) {
			text += `CWE: ${issue.cwe}\n`
		}
		text += `\nDescription:\n${issue.description}\n`
		if (issue.fixSuggestion) {
			text += `\nSuggested Fix:\n${issue.fixSuggestion}\n`
		}
		text += `\nPlease fix this security issue. After fixing:\n`
		text += `1. Explain what you changed\n`
		text += `2. Verify the fix doesn't break existing functionality\n`
		text += `3. Add tests if appropriate\n`

		return text
	}

	private formatPlainBatchFix(issues: SecurityIssue[]): string {
		const criticalCount = issues.filter((i) => i.severity === "critical").length
		const highCount = issues.filter((i) => i.severity === "high").length
		const mediumCount = issues.filter((i) => i.severity === "medium").length
		const lowCount = issues.filter((i) => i.severity === "low").length

		let text = `Batch Security Issue Fix Request\n`
		text += `${"=".repeat(40)}\n\n`
		text += `Total Issues: ${issues.length}\n`
		text += `- Critical: ${criticalCount}\n`
		text += `- High: ${highCount}\n`
		text += `- Medium: ${mediumCount}\n`
		text += `- Low: ${lowCount}\n\n`
		text += `Please fix the following security issues in priority order:\n\n`

		const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 }
		const sortedIssues = [...issues].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity])

		sortedIssues.forEach((issue, index) => {
			text += `${index + 1}. ${issue.title} [${issue.severity.toUpperCase()}]\n`
			text += `   Location: ${issue.file}:${issue.line}\n`
			text += `   Description: ${issue.description}\n`
			if (issue.fixSuggestion) {
				text += `   Suggested Fix: ${issue.fixSuggestion}\n`
			}
			text += `\n`
		})

		text += `After fixing all issues:\n`
		text += `1. Verify no functionality is broken\n`
		text += `2. Run existing tests\n`
		text += `3. Add new tests for security fixes if appropriate\n`

		return text
	}
}
