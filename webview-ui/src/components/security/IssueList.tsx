// kilocode_change - new file
import React, { useState, useMemo } from "react"
import { Virtuoso } from "react-virtuoso"

/**
 * SecurityIssue - Represents a single security issue found during scanning
 */
export interface SecurityIssue {
	id: string
	severity: "critical" | "high" | "medium" | "low"
	type: string
	title: string
	description: string
	file: string
	line: number
	column?: number
	cwe?: string
	fixSuggestion?: string
}

/**
 * IssueFilters - Filter criteria for the issue list
 */
export interface IssueFilters {
	severity?: ("critical" | "high" | "medium" | "low")[]
	type?: string[]
	file?: string
	searchText?: string
}

/**
 * IssueListProps - Props for the IssueList component
 */
export interface IssueListProps {
	issues: SecurityIssue[]
	selectedIds?: Set<string>
	onIssueSelect?: (issueIds: string[]) => void
	onIssueClick?: (issue: SecurityIssue) => void
}

/**
 * IssueList - Displays a virtualized list of security issues with filtering and selection
 *
 * Features:
 * - Virtualized rendering for performance with large issue lists
 * - Multi-select with checkboxes
 * - Severity badges with color coding
 * - Filter controls (severity, type, file)
 * - Sort options (severity, file, type)
 * - Empty state UI
 * - Click to navigate to code location
 */
const IssueList: React.FC<IssueListProps> = ({
	issues = [],
	selectedIds: externalSelectedIds,
	onIssueSelect,
	onIssueClick,
}) => {
	// Internal state
	const [internalSelectedIds, setInternalSelectedIds] = useState<Set<string>>(new Set())
	const [filters, setFilters] = useState<IssueFilters>({})
	const [sortBy, setSortBy] = useState<"severity" | "file" | "type">("severity")

	// Use external selectedIds if provided, otherwise use internal state
	const selectedIds = externalSelectedIds ?? internalSelectedIds

	// Filtered and sorted issues
	const filteredIssues = useMemo(() => {
		let result = [...issues]

		// Apply filters
		if (filters.severity && filters.severity.length > 0) {
			result = result.filter((issue) => filters.severity!.includes(issue.severity))
		}

		if (filters.type && filters.type.length > 0) {
			result = result.filter((issue) => filters.type!.includes(issue.type))
		}

		if (filters.file) {
			result = result.filter((issue) => issue.file.toLowerCase().includes(filters.file!.toLowerCase()))
		}

		if (filters.searchText) {
			const searchLower = filters.searchText.toLowerCase()
			result = result.filter(
				(issue) =>
					issue.title.toLowerCase().includes(searchLower) ||
					issue.description.toLowerCase().includes(searchLower) ||
					issue.file.toLowerCase().includes(searchLower),
			)
		}

		// Apply sorting
		const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 }
		result.sort((a, b) => {
			switch (sortBy) {
				case "severity":
					return severityOrder[a.severity] - severityOrder[b.severity]
				case "file":
					return a.file.localeCompare(b.file)
				case "type":
					return a.type.localeCompare(b.type)
				default:
					return 0
			}
		})

		return result
	}, [issues, filters, sortBy])

	// Handle issue selection
	const handleIssueSelect = (issueId: string, isSelected: boolean) => {
		const newSelectedIds = new Set(selectedIds)
		if (isSelected) {
			newSelectedIds.add(issueId)
		} else {
			newSelectedIds.delete(issueId)
		}

		if (!externalSelectedIds) {
			setInternalSelectedIds(newSelectedIds)
		}

		onIssueSelect?.(Array.from(newSelectedIds))
	}

	// Handle select all / deselect all
	const handleSelectAll = () => {
		if (selectedIds.size === filteredIssues.length) {
			// Deselect all
			if (!externalSelectedIds) {
				setInternalSelectedIds(new Set())
			}
			onIssueSelect?.([])
		} else {
			// Select all
			const allIds = new Set(filteredIssues.map((issue) => issue.id))
			if (!externalSelectedIds) {
				setInternalSelectedIds(allIds)
			}
			onIssueSelect?.(Array.from(allIds))
		}
	}

	// Handle issue click (navigate to code location)
	const handleIssueClick = (issue: SecurityIssue) => {
		onIssueClick?.(issue)
	}

	// Empty state
	if (issues.length === 0) {
		return (
			<div className="flex flex-col items-center justify-center h-full p-8 text-center">
				<div className="text-vscode-descriptionForeground mb-4">
					<svg
						className="w-16 h-16 mx-auto mb-4 opacity-50"
						fill="none"
						stroke="currentColor"
						viewBox="0 0 24 24">
						<path
							strokeLinecap="round"
							strokeLinejoin="round"
							strokeWidth={2}
							d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
						/>
					</svg>
					<h3 className="text-lg font-medium text-vscode-foreground mb-2">No Security Issues Found</h3>
					<p className="text-sm text-vscode-descriptionForeground">
						Run a security scan to identify potential vulnerabilities in your codebase.
					</p>
				</div>
			</div>
		)
	}

	// No issues after filtering
	if (filteredIssues.length === 0) {
		return (
			<div className="flex flex-col h-full">
				{/* Header with controls */}
				<div className="flex-shrink-0 p-4 border-b border-vscode-panel-border">
					<div className="flex items-center justify-between mb-2">
						<h3 className="text-sm font-medium text-vscode-foreground">Issues ({issues.length})</h3>
					</div>
				</div>

				{/* Empty filtered state */}
				<div className="flex-1 flex items-center justify-center p-8 text-center">
					<div className="text-vscode-descriptionForeground">
						<p className="text-sm">No issues match the current filters.</p>
						<button
							className="mt-4 text-sm text-vscode-textLink-foreground hover:underline"
							onClick={() => setFilters({})}>
							Clear filters
						</button>
					</div>
				</div>
			</div>
		)
	}

	return (
		<div className="flex flex-col h-full">
			{/* Header with controls */}
			<div className="flex-shrink-0 p-4 border-b border-vscode-panel-border">
				<div className="flex items-center justify-between mb-2">
					<h3 className="text-sm font-medium text-vscode-foreground">Issues ({filteredIssues.length})</h3>
					<button
						className="text-xs text-vscode-textLink-foreground hover:underline"
						onClick={handleSelectAll}>
						{selectedIds.size === filteredIssues.length ? "Deselect All" : "Select All"}
					</button>
				</div>

				{/* Sort controls - placeholder for now */}
				<div className="flex items-center gap-2 text-xs">
					<span className="text-vscode-descriptionForeground">Sort by:</span>
					<button
						className={`px-2 py-1 rounded ${
							sortBy === "severity"
								? "bg-vscode-button-background text-vscode-button-foreground"
								: "text-vscode-descriptionForeground hover:text-vscode-foreground"
						}`}
						onClick={() => setSortBy("severity")}>
						Severity
					</button>
					<button
						className={`px-2 py-1 rounded ${
							sortBy === "file"
								? "bg-vscode-button-background text-vscode-button-foreground"
								: "text-vscode-descriptionForeground hover:text-vscode-foreground"
						}`}
						onClick={() => setSortBy("file")}>
						File
					</button>
					<button
						className={`px-2 py-1 rounded ${
							sortBy === "type"
								? "bg-vscode-button-background text-vscode-button-foreground"
								: "text-vscode-descriptionForeground hover:text-vscode-foreground"
						}`}
						onClick={() => setSortBy("type")}>
						Type
					</button>
				</div>
			</div>

			{/* Virtualized issue list */}
			<div className="flex-1 overflow-hidden">
				<Virtuoso
					data={filteredIssues}
					itemContent={(_index, issue) => (
						<IssueListItem
							key={issue.id}
							issue={issue}
							isSelected={selectedIds.has(issue.id)}
							onSelect={(isSelected) => handleIssueSelect(issue.id, isSelected)}
							onClick={() => handleIssueClick(issue)}
						/>
					)}
					style={{ height: "100%" }}
				/>
			</div>
		</div>
	)
}

/**
 * IssueListItem - Individual issue row in the list
 */
interface IssueListItemProps {
	issue: SecurityIssue
	isSelected: boolean
	onSelect: (isSelected: boolean) => void
	onClick: () => void
}

const IssueListItem: React.FC<IssueListItemProps> = ({ issue, isSelected, onSelect, onClick }) => {
	// Severity badge color mapping
	const getSeverityColor = (severity: SecurityIssue["severity"]) => {
		switch (severity) {
			case "critical":
				return "bg-red-600 text-white"
			case "high":
				return "bg-orange-500 text-white"
			case "medium":
				return "bg-yellow-500 text-black"
			case "low":
				return "bg-blue-500 text-white"
			default:
				return "bg-gray-500 text-white"
		}
	}

	// Severity tooltip text
	const getSeverityTooltip = (severity: SecurityIssue["severity"]) => {
		switch (severity) {
			case "critical":
				return "Critical: Requires immediate attention. Exploitable vulnerability with severe impact."
			case "high":
				return "High: Should be addressed soon. Significant security risk."
			case "medium":
				return "Medium: Should be reviewed. Moderate security concern."
			case "low":
				return "Low: Minor issue. Consider addressing during regular maintenance."
			default:
				return ""
		}
	}

	return (
		<div
			className={`flex items-start gap-3 p-3 border-b border-vscode-panel-border hover:bg-vscode-list-hoverBackground cursor-pointer ${
				isSelected ? "bg-vscode-list-activeSelectionBackground" : ""
			}`}
			onClick={onClick}>
			{/* Checkbox */}
			<input
				type="checkbox"
				checked={isSelected}
				onChange={(e) => {
					e.stopPropagation()
					onSelect(e.target.checked)
				}}
				onClick={(e) => e.stopPropagation()}
				className="mt-1 cursor-pointer"
			/>

			{/* Issue content */}
			<div className="flex-1 min-w-0">
				{/* Title and severity badge */}
				<div className="flex items-center gap-2 mb-1">
					<span
						className={`px-2 py-0.5 text-xs font-medium rounded uppercase ${getSeverityColor(issue.severity)}`}
						title={getSeverityTooltip(issue.severity)}>
						{issue.severity}
					</span>
					<h4 className="text-sm font-medium text-vscode-foreground truncate" title={issue.title}>
						{issue.title}
					</h4>
				</div>

				{/* Description */}
				<p className="text-xs text-vscode-descriptionForeground line-clamp-2 mb-1" title={issue.description}>
					{issue.description}
				</p>

				{/* File location */}
				<div className="flex items-center gap-2 text-xs text-vscode-descriptionForeground">
					<span className="truncate" title={issue.file}>
						{issue.file}
					</span>
					<span>:</span>
					<span>{issue.line}</span>
					{issue.column && (
						<>
							<span>:</span>
							<span>{issue.column}</span>
						</>
					)}
				</div>

				{/* CWE if available */}
				{issue.cwe && (
					<div className="mt-1 text-xs text-vscode-descriptionForeground">
						<span className="font-mono" title={`Common Weakness Enumeration: ${issue.cwe}`}>
							{issue.cwe}
						</span>
					</div>
				)}
			</div>
		</div>
	)
}

export default IssueList
