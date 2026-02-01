// kilocode_change - new file
import * as vscode from "vscode"
import { WebviewMessage } from "@roo-code/types"
import { SecurityIssue, ScanOptions, ScanProgress, ScanResult, ExportFormat } from "./types"
import { ScanOrchestrator, ExtendedScanResult } from "./scan-orchestrator"
import { ProviderSettings } from "./ralph-loop"
import type { ClineProvider } from "../../core/webview/ClineProvider"

/**
 * SecurityService handles security scanning functionality and message protocol
 */
export class SecurityService {
	private currentIssues: SecurityIssue[] = []
	private isScanning: boolean = false
	private onProgressCallback?: (progress: ScanProgress) => void
	private scanOrchestrator?: ScanOrchestrator
	private workspacePath?: string
	private provider?: ClineProvider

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
	async handleMessage(message: WebviewMessage): Promise<WebviewMessage | undefined> {
		switch (message.type) {
			case "startSecurityScan":
				return await this.handleStartScan(message.fullScan ?? false)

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
	private async handleStartScan(fullScan: boolean): Promise<WebviewMessage> {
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

			// Initialize scan orchestrator
			this.scanOrchestrator = new ScanOrchestrator(this.workspacePath, providerSettings)

			// Wire up progress events
			this.scanOrchestrator.on("progress", (progress: ScanProgress) => {
				this.emitProgress(progress)
			})

			this.scanOrchestrator.on("error", (error: Error) => {
				console.error("Scan error:", error)
			})

			// Start scan
			const scanOptions: ScanOptions = {
				fullScan,
				skipStatic: false,
				skipAI: false,
			}

			const result: ExtendedScanResult = await this.scanOrchestrator.scan(scanOptions)

			// Store issues
			this.currentIssues = result.issues

			// Return simplified result to webview
			const scanResult: ScanResult = {
				issues: result.issues,
				duration: result.duration,
				filesScanned: result.filesScanned,
				timestamp: result.timestamp,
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
				if (state.apiConfiguration) {
					return {
						apiProvider: state.apiConfiguration.apiProvider,
						apiKey: state.apiConfiguration.apiKey,
					}
				}
			}

			// Fallback to workspace configuration
			const config = vscode.workspace.getConfiguration("kilo-code")
			const apiProvider = config.get<string>("apiProvider")
			const apiKey = config.get<string>("apiKey")

			if (!apiProvider) {
				return undefined
			}

			return {
				apiProvider,
				apiKey,
			}
		} catch (error) {
			console.error("Failed to get provider settings:", error)
			return undefined
		}
	}

	/**
	 * Get current security issues
	 */
	private handleGetIssues(): WebviewMessage {
		return {
			type: "securityIssuesResponse",
			securityIssues: this.currentIssues,
		}
	}

	/**
	 * Handle issue selection (for context in chat)
	 */
	private handleSelectIssues(issueIds: string[]): WebviewMessage | undefined {
		// TODO: Implement issue selection logic
		// This will be used to provide context to the security chat
		return undefined
	}

	/**
	 * Export security issues to specified format
	 */
	private async handleExportIssues(issueIds: string[], format: ExportFormat): Promise<WebviewMessage> {
		try {
			// TODO: Implement export logic in future tasks (task 6.1)
			// For now, just acknowledge the request
			return {
				type: "securityIssuesResponse",
				text: `Export to ${format} not yet implemented`,
			}
		} catch (error) {
			return {
				type: "securityScanError",
				error: error instanceof Error ? error.message : "Export failed",
			}
		}
	}

	/**
	 * Navigate to a security issue in the editor
	 */
	private async handleNavigateToIssue(issueId: string): Promise<WebviewMessage | undefined> {
		const issue = this.currentIssues.find((i) => i.id === issueId)
		if (!issue) {
			return {
				type: "securityScanError",
				error: `Issue ${issueId} not found`,
			}
		}

		try {
			// Open the file and navigate to the line
			const uri = vscode.Uri.file(issue.file)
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
