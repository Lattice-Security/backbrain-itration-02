// kilocode_change - new file
import * as vscode from "vscode"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"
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
 * Detected IDE information
 */
export interface DetectedIde {
	name: string
	detected: boolean
	path?: string
}

/**
 * Copy result with notification details
 */
export interface CopyResult {
	success: boolean
	format: ExportFormat
	detectedIde?: DetectedIde
	error?: string
}

/**
 * Service for exporting security issues to external IDEs and tools
 */
export class IdeExportService {
	private context: vscode.ExtensionContext
	private preferredFormatKey = "kilocode.security.preferredExportFormat"

	constructor(context: vscode.ExtensionContext) {
		this.context = context
	}

	/**
	 * Copy content to clipboard with IDE auto-detection
	 */
	async copyToClipboard(
		content: IdeExportFormats,
		options: { autoDetect?: boolean; preferredFormat?: ExportFormat } = {},
	): Promise<CopyResult> {
		try {
			// Auto-detect IDE if requested
			let format: ExportFormat = options.preferredFormat || this.getPreferredFormat()
			let detectedIde: DetectedIde | undefined

			if (options.autoDetect !== false) {
				detectedIde = this.detectExternalIde()
				if (detectedIde.detected) {
					// Override format based on detected IDE
					format = this.getFormatForIde(detectedIde.name)
				}
			}

			// Get content for the selected format
			const textToCopy = this.getExportContent(content, format)

			// Sanitize sensitive information
			const sanitizedText = this.sanitizeSensitiveInfo(textToCopy)

			// Copy to clipboard
			await vscode.env.clipboard.writeText(sanitizedText)

			// Show notification with action buttons
			await this.showCopyNotification(format, detectedIde)

			return {
				success: true,
				format,
				detectedIde,
			}
		} catch (error) {
			return {
				success: false,
				format: options.preferredFormat || "plain",
				error: error instanceof Error ? error.message : "Unknown error",
			}
		}
	}

	/**
	 * Detect external IDEs from environment and filesystem
	 */
	detectExternalIde(): DetectedIde {
		// Check for Cursor
		const cursorPath = process.env.CURSOR_PATH
		if (cursorPath && fs.existsSync(cursorPath)) {
			return { name: "Cursor", detected: true, path: cursorPath }
		}

		// Check for Windsurf
		const windsurfPath = process.env.WINDSURF_PATH
		if (windsurfPath && fs.existsSync(windsurfPath)) {
			return { name: "Windsurf", detected: true, path: windsurfPath }
		}

		// Check for Cline config
		const clineConfigPath = path.join(os.homedir(), ".cline")
		if (fs.existsSync(clineConfigPath)) {
			return { name: "Cline", detected: true, path: clineConfigPath }
		}

		// Check for common IDE paths on different platforms
		if (process.platform === "darwin") {
			// macOS
			if (fs.existsSync("/Applications/Cursor.app")) {
				return { name: "Cursor", detected: true, path: "/Applications/Cursor.app" }
			}
			if (fs.existsSync("/Applications/Windsurf.app")) {
				return { name: "Windsurf", detected: true, path: "/Applications/Windsurf.app" }
			}
		} else if (process.platform === "win32") {
			// Windows
			const localAppData = process.env.LOCALAPPDATA || ""
			const cursorWinPath = path.join(localAppData, "Programs", "Cursor")
			if (fs.existsSync(cursorWinPath)) {
				return { name: "Cursor", detected: true, path: cursorWinPath }
			}
		}

		return { name: "Unknown", detected: false }
	}

	/**
	 * Get the appropriate format for a detected IDE
	 */
	private getFormatForIde(ideName: string): ExportFormat {
		const lowerName = ideName.toLowerCase()
		if (lowerName.includes("cursor")) return "cursor"
		if (lowerName.includes("windsurf")) return "windsurf"
		if (lowerName.includes("cline")) return "cline"
		if (lowerName.includes("roo")) return "roo-code"
		return "plain"
	}

	/**
	 * Get user's preferred export format from workspace state
	 */
	getPreferredFormat(): ExportFormat {
		return this.context.workspaceState.get<ExportFormat>(this.preferredFormatKey, "plain")
	}

	/**
	 * Set user's preferred export format in workspace state
	 */
	async setPreferredFormat(format: ExportFormat): Promise<void> {
		await this.context.workspaceState.update(this.preferredFormatKey, format)
	}

	/**
	 * Sanitize sensitive information before copying
	 */
	private sanitizeSensitiveInfo(text: string): string {
		// Remove potential API keys, tokens, passwords
		let sanitized = text

		// Pattern for common secret formats - more specific patterns
		const secretPatterns = [
			// API keys with common prefixes
			/(api[_-]?key[_-]?[:=]\s*)['"]?([a-zA-Z0-9_\-]{20,})['"]?/gi,
			// Tokens
			/(token[_-]?[:=]\s*)['"]?([a-zA-Z0-9_\-]{20,})['"]?/gi,
			// Passwords
			/(password[_-]?[:=]\s*)['"]?([^\s'"]{8,})['"]?/gi,
			// Secrets
			/(secret[_-]?[:=]\s*)['"]?([a-zA-Z0-9_\-]{20,})['"]?/gi,
			// Keys in quotes (like "sk-...")
			/(['"])([a-z]{2}-[a-zA-Z0-9_\-]{20,})\1/g,
		]

		secretPatterns.forEach((pattern) => {
			sanitized = sanitized.replace(pattern, (match, prefix, value) => {
				// If we have a prefix (group 1), replace the value part
				if (prefix) {
					return `${prefix}"[REDACTED]"`
				}
				// Otherwise replace the whole match
				return '"[REDACTED]"'
			})
		})

		return sanitized
	}

	/**
	 * Show notification after successful copy with action buttons
	 */
	private async showCopyNotification(format: ExportFormat, detectedIde?: DetectedIde): Promise<void> {
		const formatName = format.charAt(0).toUpperCase() + format.slice(1)
		let message = `Copied to clipboard in ${formatName} format`

		if (detectedIde?.detected) {
			message += ` (detected ${detectedIde.name})`
		}

		const actions: string[] = []

		// Add "Open in IDE" action if IDE was detected
		if (detectedIde?.detected && detectedIde.path) {
			actions.push("Open in IDE")
		}

		// Add "Preview" action
		actions.push("Preview")

		const selection = await vscode.window.showInformationMessage(message, ...actions)

		if (selection === "Open in IDE" && detectedIde?.path) {
			// Try to open the detected IDE
			await this.openInExternalIde(detectedIde)
		} else if (selection === "Preview") {
			// Show preview of copied content
			await this.showPreview()
		}
	}

	/**
	 * Open external IDE with the workspace
	 */
	private async openInExternalIde(ide: DetectedIde): Promise<void> {
		try {
			const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath
			if (!workspaceFolder) {
				vscode.window.showWarningMessage("No workspace folder open")
				return
			}

			// Try to open the IDE with the workspace path
			const terminal = vscode.window.createTerminal({ name: `Open ${ide.name}`, hideFromUser: true })

			if (process.platform === "darwin" && ide.path?.endsWith(".app")) {
				terminal.sendText(`open -a "${ide.path}" "${workspaceFolder}"`)
			} else if (process.platform === "win32") {
				terminal.sendText(`start "" "${ide.path}" "${workspaceFolder}"`)
			} else {
				terminal.sendText(`"${ide.path}" "${workspaceFolder}"`)
			}

			terminal.dispose()
		} catch (error) {
			vscode.window.showErrorMessage(`Failed to open ${ide.name}: ${error}`)
		}
	}

	/**
	 * Show preview of clipboard content
	 */
	private async showPreview(): Promise<void> {
		try {
			const clipboardContent = await vscode.env.clipboard.readText()
			const doc = await vscode.workspace.openTextDocument({
				content: clipboardContent,
				language: clipboardContent.startsWith("{") ? "json" : "markdown",
			})
			await vscode.window.showTextDocument(doc, { preview: true })
		} catch (error) {
			vscode.window.showErrorMessage(`Failed to show preview: ${error}`)
		}
	}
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
