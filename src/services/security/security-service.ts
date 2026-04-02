// kilocode_change - new file
import * as vscode from "vscode"
import * as path from "path"
import { WebviewMessage, ExtensionMessage } from "@roo-code/types"
import { SecurityAiMode, SecurityIssue, ScanOptions, ScanProgress, ScanResult, ExportFormat } from "./types"
import { ScanOrchestrator, ExtendedScanResult, SecurityLogLevel } from "./scan-orchestrator"
import { ProviderSettings } from "./ralph-loop"
import { IdeExportService } from "./ide-export"
import type { ClineProvider } from "../../core/webview/ClineProvider"

/**
 * SecurityService handles security scanning functionality and message protocol
 */
export class SecurityService {
	private currentIssues: SecurityIssue[] = []
	private selectedIssueIds: string[] = []
	private isScanning: boolean = false
	private onProgressCallback?: (progress: ScanProgress) => void
	private scanOrchestrator?: ScanOrchestrator
	private workspacePath?: string
	private provider?: ClineProvider
	private readonly logPrefix = "[SecurityScan]"

	constructor(private readonly context: vscode.ExtensionContext) {
		// Get workspace path
		const workspaceFolders = vscode.workspace.workspaceFolders
		if (workspaceFolders && workspaceFolders.length > 0) {
			this.workspacePath = workspaceFolders[0].uri.fsPath
		}
	}

	/**
	 * Set the provider reference for accessing state
	 */
	setProvider(provider: ClineProvider): void {
		this.provider = provider
	}

	/**
	 * Handle incoming webview messages related to security
	 */
	async handleMessage(message: WebviewMessage): Promise<ExtensionMessage | undefined> {
		switch (message.type) {
			case "startSecurityScan":
				return await this.handleStartScan(
					message.fullScan ?? false,
					(message.aiMode as SecurityAiMode | undefined) ?? "agentic",
				)

			case "getSecurityIssues":
				return this.handleGetIssues()

			case "selectSecurityIssues":
				return this.handleSelectIssues(message.issueIds ?? [])

			case "exportSecurityIssues":
				return await this.handleExportIssues(message.issueIds ?? [], message.exportFormat ?? "kilocode-cli")

			case "navigateToSecurityIssue":
				return await this.handleNavigateToIssue(message.issueId ?? "")

			default:
				return undefined
		}
	}

	/**
	 * Set callback for scan progress updates
	 */
	onProgress(callback: (progress: ScanProgress) => void): void {
		this.onProgressCallback = callback
	}

	/**
	 * Start a security scan
	 */
	private async handleStartScan(fullScan: boolean, aiMode: SecurityAiMode): Promise<ExtensionMessage> {
		if (this.isScanning) {
			return {
				type: "securityScanError",
				error: "A scan is already in progress",
			}
		}

		if (!this.workspacePath) {
			return {
				type: "securityScanError",
				error: "No workspace folder open",
			}
		}

		try {
			this.isScanning = true

			// Get provider settings from context
			const providerSettings = await this.getProviderSettings()

			const scanOptions: ScanOptions = {
				fullScan,
				skipStatic: false,
				skipAI: false,
				autoInstallTools: true,
				installJoern: this.isJoernInstallEnabled(),
				aiMode,
			}

			const promptDecision = await this.handleMissingApiKey(providerSettings)
			if (promptDecision === "cancel") {
				this.debugLog("warn", "Scan cancelled due to missing API key configuration")
				return {
					type: "securityScanError",
					error: "Scan cancelled. Configure an API key to enable agent analysis.",
				}
			}

			if (promptDecision === "skip") {
				this.debugLog("info", "Proceeding with scan without AI analysis")
				scanOptions.skipAI = true
			}

			this.debugLog(
				"info",
				`Starting scan (fullScan=${scanOptions.fullScan}, skipStatic=${scanOptions.skipStatic}, skipAI=${scanOptions.skipAI}, aiMode=${scanOptions.aiMode})`,
			)

			// Initialize scan orchestrator
			this.scanOrchestrator = new ScanOrchestrator(this.workspacePath, providerSettings, {
				logger: this.isSecurityDebugEnabled()
					? (level, message) => {
							this.debugLog(level, message)
						}
					: undefined,
				allowSystemPackageManagers: this.isSystemPackageManagersEnabled(),
			})

			// Wire up progress events
			this.scanOrchestrator.on("progress", (progress: ScanProgress) => {
				this.emitProgress(progress)
				this.debugLog("debug", `Progress: ${progress.phase} ${progress.progress}% - ${progress.message}`)
			})

			this.scanOrchestrator.on("error", (error: Error) => {
				this.debugLog("error", `Scan error: ${error.message}`)
			})

			const result: ExtendedScanResult = await this.scanOrchestrator.scan(scanOptions)

			// Store issues
			this.currentIssues = result.issues

			// Return simplified result to webview
			const scanResult: ScanResult = {
				issues: result.issues,
				duration: result.duration,
				filesScanned: result.filesScanned,
				timestamp: result.timestamp,
				metadata: result.metadata,
			}

			return {
				type: "securityScanComplete",
				scanResult,
			}
		} catch (error) {
			return {
				type: "securityScanError",
				error: error instanceof Error ? error.message : "Unknown error occurred",
			}
		} finally {
			this.isScanning = false
			this.debugLog("info", "Scan finished")
		}
	}

	private async handleMissingApiKey(providerSettings?: ProviderSettings): Promise<"continue" | "skip" | "cancel"> {
		if (!this.requiresApiKey(providerSettings)) {
			return "continue"
		}

		const choice = await vscode.window.showWarningMessage(
			"No API key is configured for agent-based security scanning. Configure a provider to enable agent analysis.",
			{ modal: true },
			"Open Settings",
			"Scan without AI",
		)

		if (choice === "Open Settings") {
			if (this.provider) {
				await vscode.commands.executeCommand("kilo-code.SidebarProvider.focus")
				await this.provider.postMessageToWebview({
					type: "action",
					action: "settingsButtonClicked",
					values: { section: "providers" },
				})
				await this.provider.postMessageToWebview({ type: "action", action: "didBecomeVisible" })
			}
			return "cancel"
		}

		if (choice === "Scan without AI") {
			return "skip"
		}

		return "cancel"
	}

	private requiresApiKey(providerSettings?: ProviderSettings): boolean {
		if (!providerSettings?.apiProvider) {
			return true
		}

		const provider = providerSettings.apiProvider.toLowerCase()
		const localProviders = new Set(["ollama", "lm-studio", "vscode-llm", "vscode-llm-proxy", "local"])

		if (localProviders.has(provider)) {
			return false
		}

		return !providerSettings.apiKey
	}

	private isSecurityDebugEnabled(): boolean {
		try {
			const config = vscode.workspace.getConfiguration("kilo-code")
			return config.get<boolean>("securityScanDebug") ?? false
		} catch (error) {
			return false
		}
	}

	private isSystemPackageManagersEnabled(): boolean {
		try {
			const config = vscode.workspace.getConfiguration("kilo-code")
			return config.get<boolean>("securityScanUseSystemPackageManagers") ?? false
		} catch (error) {
			return false
		}
	}

	private isJoernInstallEnabled(): boolean {
		try {
			const config = vscode.workspace.getConfiguration("kilo-code")
			return config.get<boolean>("securityScanInstallJoern") ?? false
		} catch (error) {
			return false
		}
	}

	private debugLog(level: SecurityLogLevel, message: string): void {
		if (!this.isSecurityDebugEnabled()) {
			return
		}

		const normalizedMessage = message.startsWith(this.logPrefix)
			? message.slice(this.logPrefix.length).trimStart()
			: message
		const formatted = `${this.logPrefix} [${level.toUpperCase()}] ${normalizedMessage}`
		if (this.provider) {
			this.provider.log(formatted)
		} else {
			console.log(formatted)
		}
	}

	/**
	 * Get provider settings from extension context
	 */
	private async getProviderSettings(): Promise<ProviderSettings | undefined> {
		try {
			// If provider is available, get settings from it
			if (this.provider) {
				const state = await this.provider.getState()
				if (state.apiConfiguration?.apiProvider) {
					return state.apiConfiguration as ProviderSettings
				}
			}

			// Fallback to workspace configuration
			const config = vscode.workspace.getConfiguration("kilo-code")
			const apiProvider = config.get<string>("apiProvider")
			const apiKey = config.get<string>("apiKey")

			// Return undefined if no provider is configured
			if (!apiProvider) {
				return undefined
			}

			// At this point, apiProvider is guaranteed to be a string
			return {
				apiProvider: apiProvider as string,
				apiKey: apiKey,
			}
		} catch (error) {
			console.error("Failed to get provider settings:", error)
			return undefined
		}
	}

	/**
	 * Get current security issues
	 */
	private handleGetIssues(): ExtensionMessage {
		return {
			type: "securityIssuesResponse",
			securityIssues: this.currentIssues,
		}
	}

	/**
	 * Handle issue selection (for context in chat)
	 */
	private handleSelectIssues(issueIds: string[]): ExtensionMessage | undefined {
		// Store selected issue IDs for context
		this.selectedIssueIds = issueIds
		return undefined
	}

	/**
	 * Get selected issues
	 */
	getSelectedIssues(): SecurityIssue[] {
		return this.currentIssues.filter((issue) => this.selectedIssueIds.includes(issue.id))
	}

	/**
	 * Export security issues to specified format
	 */
	private async handleExportIssues(issueIds: string[], format: ExportFormat): Promise<ExtensionMessage> {
		try {
			// Filter issues by provided IDs (or use all if none provided)
			const issuesToExport =
				issueIds.length > 0 ? this.currentIssues.filter((i) => issueIds.includes(i.id)) : this.currentIssues

			if (issuesToExport.length === 0) {
				return {
					type: "securityClipboardCopyError",
					error: "No issues to export",
				}
			}

			// Create IDE export service
			const exportService = new IdeExportService(this.context)

			// Format issues for batch fix
			const formattedContent = exportService.formatBatchFix(issuesToExport)

			// Copy to clipboard with auto-detection
			const result = await exportService.copyToClipboard(formattedContent, {
				preferredFormat: format,
				autoDetect: true,
			})

			if (result.success) {
				return {
					type: "securityClipboardCopySuccess",
					format: result.format,
					detectedIde: result.detectedIde,
				}
			} else {
				return {
					type: "securityClipboardCopyError",
					error: result.error || "Export failed",
				}
			}
		} catch (error) {
			return {
				type: "securityClipboardCopyError",
				error: error instanceof Error ? error.message : "Export failed",
			}
		}
	}

	/**
	 * Navigate to a security issue in the editor
	 */
	private async handleNavigateToIssue(issueId: string): Promise<ExtensionMessage | undefined> {
		const issue = this.currentIssues.find((i) => i.id === issueId)
		if (!issue) {
			return {
				type: "securityScanError",
				error: `Issue ${issueId} not found`,
			}
		}

		try {
			// Open the file and navigate to the line
			const filePath =
				this.workspacePath && !path.isAbsolute(issue.file)
					? path.join(this.workspacePath, issue.file)
					: issue.file
			const uri = vscode.Uri.file(filePath)
			const document = await vscode.workspace.openTextDocument(uri)
			const editor = await vscode.window.showTextDocument(document)

			// Navigate to the specific line
			const position = new vscode.Position(Math.max(0, issue.line - 1), issue.column ?? 0)
			editor.selection = new vscode.Selection(position, position)
			editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter)

			return undefined
		} catch (error) {
			return {
				type: "securityScanError",
				error: `Failed to navigate to ${issue.file}:${issue.line}`,
			}
		}
	}

	/**
	 * Emit progress update
	 */
	private emitProgress(progress: ScanProgress): void {
		if (this.onProgressCallback) {
			this.onProgressCallback(progress)
		}
	}

	/**
	 * Get current scan status
	 */
	isCurrentlyScanning(): boolean {
		return this.isScanning
	}

	/**
	 * Get current issues
	 */
	getCurrentIssues(): SecurityIssue[] {
		return [...this.currentIssues]
	}
}
