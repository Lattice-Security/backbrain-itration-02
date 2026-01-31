// kilocode_change - new file
import React, { useState, useCallback } from "react"
import IssueList, { type SecurityIssue } from "./IssueList"
import SecurityChat from "./SecurityChat"
import { Play, Download } from "lucide-react"

interface SecurityPanelProps {
	onDone: () => void
}

/**
 * SecurityPanel - Main container for security scanning features
 *
 * Features:
 * - Two-column layout: IssueList (left) + SecurityChat (right)
 * - Responsive design (collapses to single column on narrow screens)
 * - Scan control buttons (Start Scan, Export)
 * - Issue selection management
 * - VSCode theming
 */
const SecurityPanel: React.FC<SecurityPanelProps> = () => {
	// State
	const [issues, setIssues] = useState<SecurityIssue[]>([])
	const [selectedIssueIds, setSelectedIssueIds] = useState<Set<string>>(new Set())
	const [isScanning, setIsScanning] = useState(false)

	// Get selected issues
	const selectedIssues = issues.filter((issue) => selectedIssueIds.has(issue.id))

	// Handle scan start
	const handleStartScan = useCallback(() => {
		setIsScanning(true)
		console.log("Start scan clicked")

		// TODO: Send message to extension to start scan
		// For now, simulate scan with mock data
		setTimeout(() => {
			const mockIssues: SecurityIssue[] = [
				{
					id: "1",
					severity: "critical",
					type: "SQL Injection",
					title: "Potential SQL Injection vulnerability",
					description: "User input is directly concatenated into SQL query without sanitization",
					file: "src/database/queries.ts",
					line: 42,
					column: 15,
					cwe: "CWE-89",
					fixSuggestion: "Use parameterized queries or prepared statements",
				},
				{
					id: "2",
					severity: "high",
					type: "XSS",
					title: "Cross-Site Scripting (XSS) vulnerability",
					description: "User input rendered without proper escaping",
					file: "src/components/UserProfile.tsx",
					line: 128,
					column: 8,
					cwe: "CWE-79",
					fixSuggestion: "Use React's built-in XSS protection or sanitize user input",
				},
				{
					id: "3",
					severity: "medium",
					type: "Hardcoded Secret",
					title: "Hardcoded API key detected",
					description: "API key found in source code",
					file: "src/config/api.ts",
					line: 5,
					column: 20,
					cwe: "CWE-798",
					fixSuggestion: "Move API keys to environment variables",
				},
			]
			setIssues(mockIssues)
			setIsScanning(false)
		}, 2000)
	}, [])

	// Handle export
	const handleExport = useCallback(() => {
		console.log("Export clicked")
		// TODO: Implement export functionality
	}, [])

	// Handle issue selection
	const handleIssueSelect = useCallback((issueIds: string[]) => {
		setSelectedIssueIds(new Set(issueIds))
	}, [])

	// Handle issue click (navigate to code)
	const handleIssueClick = useCallback((issue: SecurityIssue) => {
		console.log("Navigate to:", issue.file, issue.line)
		// TODO: Send message to extension to navigate to file location
	}, [])

	// Handle clear selection
	const handleClearSelection = useCallback(() => {
		setSelectedIssueIds(new Set())
	}, [])

	// Handle fix selected
	const handleFixSelected = useCallback(() => {
		console.log("Fix selected issues:", selectedIssues)
		// TODO: Send message to extension to fix selected issues
	}, [selectedIssues])

	// Handle explain
	const handleExplain = useCallback(() => {
		console.log("Explain selected issues:", selectedIssues)
		// TODO: Send message to extension to explain selected issues
	}, [selectedIssues])

	// Handle export from chat
	const handleExportFromChat = useCallback(() => {
		console.log("Export from chat:", selectedIssues)
		// TODO: Send message to extension to export selected issues
	}, [selectedIssues])

	return (
		<div className="flex flex-col h-full bg-vscode-editor-background">
			{/* Header with scan controls */}
			<div className="flex-shrink-0 flex items-center justify-between p-4 border-b border-vscode-panel-border bg-vscode-sideBar-background">
				<div className="flex items-center gap-3">
					<h1 className="text-lg font-semibold text-vscode-foreground">Security Scanner</h1>
					<span className="text-sm text-vscode-descriptionForeground">
						{issues.length > 0
							? `${issues.length} issue${issues.length === 1 ? "" : "s"} found`
							: "No scan results"}
					</span>
				</div>
				<div className="flex items-center gap-2">
					<button
						className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-vscode-button-foreground bg-vscode-button-background hover:bg-vscode-button-hoverBackground rounded disabled:opacity-50 disabled:cursor-not-allowed"
						onClick={handleStartScan}
						disabled={isScanning}>
						<Play size={14} />
						{isScanning ? "Scanning..." : "Start Scan"}
					</button>
					{issues.length > 0 && (
						<button
							className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-vscode-button-foreground bg-vscode-button-secondaryBackground hover:bg-vscode-button-secondaryHoverBackground rounded"
							onClick={handleExport}>
							<Download size={14} />
							Export
						</button>
					)}
				</div>
			</div>

			{/* Main content: Two-column layout */}
			<div className="flex-1 flex overflow-hidden">
				{/* Left column: Issue List */}
				<div className="w-1/2 border-r border-vscode-panel-border overflow-hidden">
					<IssueList
						issues={issues}
						selectedIds={selectedIssueIds}
						onIssueSelect={handleIssueSelect}
						onIssueClick={handleIssueClick}
					/>
				</div>

				{/* Right column: Security Chat */}
				<div className="w-1/2 overflow-hidden">
					<SecurityChat
						selectedIssues={selectedIssues}
						onClearSelection={handleClearSelection}
						onFixSelected={handleFixSelected}
						onExplain={handleExplain}
						onExport={handleExportFromChat}
					/>
				</div>
			</div>
		</div>
	)
}

export default SecurityPanel
