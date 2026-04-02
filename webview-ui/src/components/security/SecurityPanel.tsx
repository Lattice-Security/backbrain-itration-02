// kilocode_change - new file
import React, { useState, useCallback, useEffect, useRef } from "react"
import IssueList, { type SecurityIssue } from "./IssueList"
import SecurityChat from "./SecurityChat"
import { Play, Copy, ChevronDown } from "lucide-react"
import { vscode } from "@/utils/vscode"

type ExportFormat = "cursor" | "antigravity" | "windsurf" | "cline" | "roo-code" | "kilocode-cli" | "plain"
type SecurityAiMode = "legacy" | "agentic"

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
const SecurityPanel: React.FC<SecurityPanelProps> = ({ onDone }) => {
	// State
	const [issues, setIssues] = useState<SecurityIssue[]>([])
	const [selectedIssueIds, setSelectedIssueIds] = useState<Set<string>>(new Set())
	const [isScanning, setIsScanning] = useState(false)
	const [scanProgress, setScanProgress] = useState<{
		phase: string
		progress: number
		message: string
	} | null>(null)
	const [error, setError] = useState<string | null>(null)
	const [showFormatMenu, setShowFormatMenu] = useState(false)
	const [notification, setNotification] = useState<{
		type: "success" | "error"
		message: string
	} | null>(null)
	const [aiMode, setAiMode] = useState<SecurityAiMode>("agentic")

	// Ref for dropdown menu
	const formatMenuRef = useRef<HTMLDivElement>(null)

	// Listen for messages from extension
	useEffect(() => {
		const handleMessage = (event: MessageEvent) => {
			const message = event.data

			switch (message.type) {
				case "securityScanComplete":
					setIssues(message.scanResult.issues)
					setIsScanning(false)
					setScanProgress(null)
					setNotification({
						type: "success",
						message: `Scan complete: ${message.scanResult.issues.length} issue${message.scanResult.issues.length === 1 ? "" : "s"} found`,
					})
					setTimeout(() => setNotification(null), 5000)
					break

				case "securityScanError":
					setIsScanning(false)
					setScanProgress(null)
					setError(message.error)
					setNotification({
						type: "error",
						message: `Scan failed: ${message.error}`,
					})
					setTimeout(() => setNotification(null), 5000)
					break

				case "securityScanProgress":
					setScanProgress(message.scanProgress)
					break

				case "securityIssuesResponse":
					setIssues(message.securityIssues)
					break

				case "securityClipboardCopySuccess": {
					const formatName = message.format.charAt(0).toUpperCase() + message.format.slice(1)
					let msg = `Copied to clipboard in ${formatName} format`
					if (message.detectedIde?.detected) {
						msg += ` (detected ${message.detectedIde.name})`
					}
					setNotification({ type: "success", message: msg })
					setTimeout(() => setNotification(null), 5000)
					break
				}
				case "securityClipboardCopyError": {
					setNotification({
						type: "error",
						message: `Failed to copy: ${message.error}`,
					})
					setTimeout(() => setNotification(null), 5000)
					break
				}
			}
		}

		window.addEventListener("message", handleMessage)
		return () => window.removeEventListener("message", handleMessage)
	}, [])

	// Load existing issues on mount
	useEffect(() => {
		vscode.postMessage({ type: "getSecurityIssues" })
	}, [])

	// Close dropdown when clicking outside
	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			if (formatMenuRef.current && !formatMenuRef.current.contains(event.target as Node)) {
				setShowFormatMenu(false)
			}
		}

		if (showFormatMenu) {
			document.addEventListener("mousedown", handleClickOutside)
		}

		return () => {
			document.removeEventListener("mousedown", handleClickOutside)
		}
	}, [showFormatMenu])

	// Get selected issues
	const selectedIssues = issues.filter((issue) => selectedIssueIds.has(issue.id))

	// Handle scan start
	const handleStartScan = useCallback(
		(fullScan: boolean = false) => {
			setIsScanning(true)
			setScanProgress(null)
			setError(null)

			vscode.postMessage({
				type: "startSecurityScan",
				fullScan,
				aiMode,
			})
		},
		[aiMode],
	)

	// Handle copy to clipboard with format
	const handleCopyToClipboard = useCallback(
		(format: ExportFormat) => {
			const issuesToExport = selectedIssueIds.size > 0 ? selectedIssues : issues

			if (issuesToExport.length === 0) {
				return
			}

			// Send message to extension to copy to clipboard
			vscode.postMessage({
				type: "copySecurityIssuesToClipboard",
				payload: {
					format,
					issues: issuesToExport,
				},
			})

			setShowFormatMenu(false)
		},
		[selectedIssues, issues, selectedIssueIds.size],
	)

	// Handle issue selection
	const handleIssueSelect = useCallback((issueIds: string[]) => {
		setSelectedIssueIds(new Set(issueIds))

		// Notify backend of selection for context
		vscode.postMessage({
			type: "selectSecurityIssues",
			issueIds,
		})
	}, [])

	// Handle issue click (navigate to code)
	const handleIssueClick = useCallback((issue: SecurityIssue) => {
		vscode.postMessage({
			type: "navigateToSecurityIssue",
			issueId: issue.id,
		})
	}, [])

	// Handle clear selection
	const handleClearSelection = useCallback(() => {
		setSelectedIssueIds(new Set())
	}, [])

	return (
		<div className="flex flex-col h-full bg-vscode-editor-background">
			{/* Notification banner */}
			{notification && (
				<div
					className={`flex-shrink-0 px-4 py-2 text-sm ${
						notification.type === "success" ? "bg-green-600 text-white" : "bg-red-600 text-white"
					}`}>
					{notification.message}
				</div>
			)}

			{/* Error banner */}
			{error && (
				<div className="flex-shrink-0 px-4 py-2 bg-red-600 text-white flex items-center justify-between">
					<span className="text-sm">{error}</span>
					<button
						onClick={() => setError(null)}
						className="p-1 hover:bg-red-700 rounded"
						aria-label="Dismiss error">
						×
					</button>
				</div>
			)}

			{/* Progress indicator */}
			{isScanning && scanProgress && (
				<div className="flex-shrink-0 px-4 py-2 bg-vscode-editor-background border-b border-vscode-panel-border">
					<div className="flex items-center justify-between mb-1">
						<span className="text-xs text-vscode-descriptionForeground">
							{scanProgress.phase}: {scanProgress.message}
						</span>
						<span className="text-xs text-vscode-descriptionForeground">{scanProgress.progress}%</span>
					</div>
					<div className="w-full bg-vscode-progressBar-background rounded-full h-1.5">
						<div
							className="bg-vscode-progressBar-foreground h-1.5 rounded-full transition-all duration-300"
							style={{ width: `${scanProgress.progress}%` }}
						/>
					</div>
				</div>
			)}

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
					<select
						className="px-3 py-1.5 text-sm rounded bg-vscode-dropdown-background text-vscode-dropdown-foreground border border-vscode-dropdown-border disabled:opacity-50"
						value={aiMode}
						onChange={(event) => setAiMode(event.target.value as SecurityAiMode)}
						disabled={isScanning}
						aria-label="AI scan mode">
						<option value="agentic">Agentic AI</option>
						<option value="legacy">Legacy AI</option>
					</select>
					<button
						className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-vscode-button-foreground bg-vscode-button-background hover:bg-vscode-button-hoverBackground rounded disabled:opacity-50 disabled:cursor-not-allowed"
						onClick={() => handleStartScan(false)}
						disabled={isScanning}
						title="Scan changed files">
						<Play size={14} />
						{isScanning ? "Scanning..." : "Start Scan"}
					</button>
					<button
						className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-vscode-button-foreground bg-vscode-button-secondaryBackground hover:bg-vscode-button-secondaryHoverBackground rounded disabled:opacity-50 disabled:cursor-not-allowed"
						onClick={() => handleStartScan(true)}
						disabled={isScanning}
						title="Scan all files (ignores change detection)">
						<Play size={14} />
						Full Scan
					</button>
					{issues.length > 0 && (
						<div className="relative" ref={formatMenuRef}>
							<button
								className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-vscode-button-foreground bg-vscode-button-secondaryBackground hover:bg-vscode-button-secondaryHoverBackground rounded"
								onClick={() => setShowFormatMenu(!showFormatMenu)}>
								<Copy size={14} />
								Copy {selectedIssueIds.size > 0 ? `(${selectedIssueIds.size})` : "All"}
								<ChevronDown size={14} />
							</button>

							{/* Format selection dropdown */}
							{showFormatMenu && (
								<div className="absolute right-0 mt-1 w-48 bg-vscode-dropdown-background border border-vscode-dropdown-border rounded shadow-lg z-10">
									<div className="py-1">
										<button
											className="w-full text-left px-3 py-2 text-sm text-vscode-dropdown-foreground hover:bg-vscode-list-hoverBackground"
											onClick={() => handleCopyToClipboard("cursor")}>
											Copy for Cursor
										</button>
										<button
											className="w-full text-left px-3 py-2 text-sm text-vscode-dropdown-foreground hover:bg-vscode-list-hoverBackground"
											onClick={() => handleCopyToClipboard("windsurf")}>
											Copy for Windsurf
										</button>
										<button
											className="w-full text-left px-3 py-2 text-sm text-vscode-dropdown-foreground hover:bg-vscode-list-hoverBackground"
											onClick={() => handleCopyToClipboard("cline")}>
											Copy for Cline
										</button>
										<button
											className="w-full text-left px-3 py-2 text-sm text-vscode-dropdown-foreground hover:bg-vscode-list-hoverBackground"
											onClick={() => handleCopyToClipboard("roo-code")}>
											Copy for Roo Code
										</button>
										<div className="border-t border-vscode-dropdown-border my-1"></div>
										<button
											className="w-full text-left px-3 py-2 text-sm text-vscode-dropdown-foreground hover:bg-vscode-list-hoverBackground"
											onClick={() => handleCopyToClipboard("plain")}>
											Copy as Plain Text
										</button>
									</div>
								</div>
							)}
						</div>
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
						onFixSelected={onDone}
						onExplain={onDone}
					/>
				</div>
			</div>
		</div>
	)
}

export default SecurityPanel
