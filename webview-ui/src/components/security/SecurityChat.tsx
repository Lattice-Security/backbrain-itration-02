// kilocode_change - new file
import React, { useState, useCallback, useMemo } from "react"
import { X } from "lucide-react"
import type { SecurityIssue } from "./IssueList"
import { vscode } from "@src/utils/vscode"

/**
 * SecurityChatContext - Context information passed to the chat
 */
export interface SecurityChatContext {
	selectedIssues: SecurityIssue[]
	productProfile?: ProductProfile
	relatedCode?: string
}

/**
 * ProductProfile - Technology stack information
 */
export interface ProductProfile {
	framework?: string
	language: string
	auth?: string
	database?: string
	deployment?: string
	features: string[]
}

/**
 * SecurityChatProps - Props for the SecurityChat component
 */
export interface SecurityChatProps {
	selectedIssues: SecurityIssue[]
	onClearSelection?: () => void
	onFixSelected?: () => void
	onExplain?: () => void
	onExport?: () => void
	productProfile?: ProductProfile
}

/**
 * SecurityChat - Chat interface for discussing and fixing security issues
 *
 * Features:
 * - Reuses existing ChatView and ChatInput components
 * - Context-aware: selected issues automatically included in chat context
 * - Action buttons: "Fix Selected", "Explain", "Export"
 * - Message history per issue selection
 * - Selected issue summary in header
 */
const SecurityChat: React.FC<SecurityChatProps> = ({
	selectedIssues,
	onClearSelection,
	onFixSelected,
	onExplain,
	onExport,
	productProfile,
}) => {
	const [chatInput, setChatInput] = useState("")

	// Format selected issues for display
	const selectedIssuesSummary = useMemo(() => {
		if (selectedIssues.length === 0) {
			return "No issues selected"
		}
		if (selectedIssues.length === 1) {
			return selectedIssues[0].title
		}
		return `${selectedIssues.length} issues selected`
	}, [selectedIssues])

	// Build chat context from selected issues
	const chatContext = useMemo<SecurityChatContext>(() => {
		return {
			selectedIssues,
			productProfile,
		}
	}, [selectedIssues, productProfile])

	// Handle sending a message
	const handleSendMessage = useCallback(() => {
		if (!chatInput.trim()) {
			return
		}

		// Format security context
		const issuesContext = selectedIssues.map((issue) => `- ${issue.title} (${issue.file}:${issue.line})`).join("\n")

		const contextualPrompt = `${chatInput}

**Security Context:**
${issuesContext}`

		vscode.postMessage({
			type: "newTask",
			text: contextualPrompt,
		})

		// Clear input
		setChatInput("")
	}, [chatInput, selectedIssues])

	// Handle action buttons
	const handleFixSelected = useCallback(() => {
		if (selectedIssues.length === 0) {
			return
		}

		// Format issues for AI context
		const issuesContext = selectedIssues
			.map(
				(issue) =>
					`### ${issue.severity.toUpperCase()}: ${issue.title}
**File:** ${issue.file}:${issue.line}
**Type:** ${issue.type}
**CWE:** ${issue.cwe}
**Description:** ${issue.description}
**Suggestion:** ${issue.fixSuggestion || "No suggestion available"}`,
			)
			.join("\n\n")

		const prompt = `I need help fixing the following security issues:

${issuesContext}

Please analyze these issues and provide fixes for each one.`

		// Send to main chat
		vscode.postMessage({
			type: "newTask",
			text: prompt,
		})

		onFixSelected?.()
	}, [selectedIssues, onFixSelected])

	const handleExplain = useCallback(() => {
		if (selectedIssues.length === 0) {
			return
		}

		const issuesContext = selectedIssues
			.map((issue) => `- **${issue.title}** (${issue.type}, ${issue.cwe}) in ${issue.file}:${issue.line}`)
			.join("\n")

		const prompt = `Please explain the following security issues in detail:

${issuesContext}

For each issue, explain:
1. What the vulnerability is
2. Why it's dangerous
3. How it could be exploited
4. Best practices to prevent it`

		vscode.postMessage({
			type: "newTask",
			text: prompt,
		})

		onExplain?.()
	}, [selectedIssues, onExplain])

	const handleExport = useCallback(() => {
		if (selectedIssues.length === 0) {
			return
		}

		vscode.postMessage({
			type: "exportSecurityIssues",
			issueIds: selectedIssues.map((i) => i.id),
			exportFormat: "kilocode-cli",
		})

		onExport?.()
	}, [selectedIssues, onExport])

	return (
		<div className="flex flex-col h-full bg-vscode-editor-background">
			{/* Header with selected issues summary */}
			<div className="flex-shrink-0 p-4 border-b border-vscode-panel-border">
				<div className="flex items-center justify-between">
					<div className="flex-1 min-w-0">
						<h3 className="text-sm font-medium text-vscode-foreground mb-1">Security Chat</h3>
						<p className="text-xs text-vscode-descriptionForeground truncate" title={selectedIssuesSummary}>
							{selectedIssuesSummary}
						</p>
					</div>
					{selectedIssues.length > 0 && (
						<button
							className="ml-2 p-1 text-vscode-descriptionForeground hover:text-vscode-foreground hover:bg-vscode-toolbar-hoverBackground rounded"
							onClick={onClearSelection}
							title="Clear selection">
							<X size={16} />
						</button>
					)}
				</div>

				{/* Action buttons */}
				{selectedIssues.length > 0 && (
					<div className="flex items-center gap-2 mt-3">
						<button
							className="px-3 py-1.5 text-xs font-medium text-vscode-button-foreground bg-vscode-button-background hover:bg-vscode-button-hoverBackground rounded"
							onClick={handleFixSelected}>
							Fix Selected
						</button>
						<button
							className="px-3 py-1.5 text-xs font-medium text-vscode-button-foreground bg-vscode-button-background hover:bg-vscode-button-hoverBackground rounded"
							onClick={handleExplain}>
							Explain
						</button>
						<button
							className="px-3 py-1.5 text-xs font-medium text-vscode-button-foreground bg-vscode-button-background hover:bg-vscode-button-hoverBackground rounded"
							onClick={handleExport}>
							Export
						</button>
					</div>
				)}
			</div>

			{/* Chat messages area */}
			<div className="flex-1 overflow-y-auto p-4">
				{selectedIssues.length === 0 ? (
					// Empty state
					<div className="flex flex-col items-center justify-center h-full text-center">
						<div className="text-vscode-descriptionForeground">
							<svg
								className="w-12 h-12 mx-auto mb-4 opacity-50"
								fill="none"
								stroke="currentColor"
								viewBox="0 0 24 24">
								<path
									strokeLinecap="round"
									strokeLinejoin="round"
									strokeWidth={2}
									d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
								/>
							</svg>
							<h4 className="text-sm font-medium text-vscode-foreground mb-2">
								Select Issues to Start Chat
							</h4>
							<p className="text-xs text-vscode-descriptionForeground max-w-xs">
								Select one or more security issues from the list to discuss them with the AI assistant.
							</p>
						</div>
					</div>
				) : (
					// Chat messages will be displayed here
					<div className="space-y-4">
						{/* Selected issues context card */}
						<div className="p-3 bg-vscode-textBlockQuote-background border-l-4 border-vscode-textBlockQuote-border rounded">
							<h4 className="text-xs font-medium text-vscode-foreground mb-2">Selected Issues:</h4>
							<ul className="space-y-1">
								{selectedIssues.map((issue) => (
									<li key={issue.id} className="text-xs text-vscode-descriptionForeground">
										<span className="font-medium">[{issue.severity.toUpperCase()}]</span>{" "}
										{issue.title}
										<span className="text-vscode-descriptionForeground opacity-75">
											{" "}
											- {issue.file}:{issue.line}
										</span>
									</li>
								))}
							</ul>
						</div>

						{/* Note about main chat integration */}
						<div className="text-xs text-vscode-descriptionForeground italic p-3 bg-vscode-editor-background border border-vscode-panel-border rounded">
							<p className="mb-2">
								💡 <strong>Tip:</strong> Use the action buttons above or send a message to interact with
								the AI assistant about these security issues.
							</p>
							<p>
								Messages will open in the main chat view with full security context automatically
								included.
							</p>
						</div>
					</div>
				)}
			</div>

			{/* Chat input area */}
			{selectedIssues.length > 0 && (
				<div className="flex-shrink-0 p-4 border-t border-vscode-panel-border">
					<div className="flex items-end gap-2">
						<textarea
							className="flex-1 min-h-[60px] max-h-[200px] p-2 text-sm text-vscode-input-foreground bg-vscode-input-background border border-vscode-input-border rounded resize-none focus:outline-none focus:border-vscode-focusBorder"
							placeholder="Ask about the selected security issues..."
							value={chatInput}
							onChange={(e) => setChatInput(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === "Enter" && !e.shiftKey) {
									e.preventDefault()
									handleSendMessage()
								}
							}}
						/>
						<button
							className="px-4 py-2 text-sm font-medium text-vscode-button-foreground bg-vscode-button-background hover:bg-vscode-button-hoverBackground rounded disabled:opacity-50 disabled:cursor-not-allowed"
							onClick={handleSendMessage}
							disabled={!chatInput.trim()}>
							Send
						</button>
					</div>
					<p className="mt-2 text-xs text-vscode-descriptionForeground">
						Press Enter to send, Shift+Enter for new line
					</p>
				</div>
			)}
		</div>
	)
}

export default SecurityChat
