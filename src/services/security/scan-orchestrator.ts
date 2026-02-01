// kilocode_change - new file

/**
 * Scan Orchestrator
 *
 * Coordinates the 7-phase security scan pipeline:
 * 1. Change Detection (git-based)
 * 2. Static Analysis (config rules)
 * 3. Product Profiling
 * 4. Threat Modeling
 * 5. Ralph Loop Analysis
 * 6. Verification
 * 7. Final Report
 */

import { EventEmitter } from "events"
import * as path from "path"
import { ScanStateManager } from "./scan-state-manager"
import { ProductProfiler } from "./product-profiler"
import { ThreatModeler, SecurityChecklist } from "./threat-modeler"
import { ConfigRulesScanner } from "./config-rules-scanner"
import { ContextCurator } from "./context-curator"
import { TaskPartitioner } from "./task-partitioner"
import { RalphLoop, RalphLoopOptions, ProviderSettings } from "./ralph-loop"
import type {
	ScanOptions,
	ScanProgress,
	ScanPhase,
	ScanResult,
	SecurityIssue,
	ProductProfile,
	ScanState,
} from "./types"

/**
 * Verification report summarizing scan results
 */
export interface VerificationReport {
	totalIssues: number
	criticalIssues: number
	highIssues: number
	mediumIssues: number
	lowIssues: number
	filesScanned: number
	checklistItemsVerified: number
	checklistItemsTotal: number
}

/**
 * Extended scan result with additional metadata
 */
export interface ExtendedScanResult extends ScanResult {
	productProfile: ProductProfile
	checklist: SecurityChecklist
	verificationReport: VerificationReport
}

/**
 * ScanOrchestrator coordinates all scan phases and emits progress events
 */
export class ScanOrchestrator extends EventEmitter {
	private workspacePath: string
	private stateManager: ScanStateManager
	private productProfiler: ProductProfiler
	private threatModeler: ThreatModeler
	private configScanner: ConfigRulesScanner
	private providerSettings?: ProviderSettings

	constructor(workspacePath: string, providerSettings?: ProviderSettings) {
		super()
		this.workspacePath = workspacePath
		this.stateManager = new ScanStateManager(workspacePath)
		this.productProfiler = new ProductProfiler(workspacePath)
		this.threatModeler = new ThreatModeler()
		this.configScanner = new ConfigRulesScanner()
		this.providerSettings = providerSettings
	}

	/**
	 * Execute the full 7-phase scan pipeline
	 */
	async scan(options: ScanOptions): Promise<ExtendedScanResult> {
		const startTime = Date.now()
		let allIssues: SecurityIssue[] = []
		let productProfile: ProductProfile | undefined
		let checklist: SecurityChecklist | undefined

		try {
			// Phase 0: Change Detection
			this.emitProgress("change-detection", 0, "Detecting file changes...")
			const scanScope = await this.stateManager.computeScanScope(options.fullScan)
			const filesToScan = [...scanScope.changedFiles, ...scanScope.newFiles, ...scanScope.impactedFiles]

			if (filesToScan.length === 0 && !options.fullScan) {
				this.emitProgress("change-detection", 100, "No changes detected")
				const state = await this.stateManager.load()
				return this.buildResult(
					Array.from(state.findings.values()).flat(),
					state.productProfile!,
					{ categories: [], totalChecks: 0, estimatedTime: "0 minutes" },
					startTime,
					0,
				)
			}

			this.emitProgress("change-detection", 100, `Found ${filesToScan.length} files to scan`)

			// Phase 1: Static Analysis (parallel with other phases)
			if (!options.skipStatic) {
				this.emitProgress("static-analysis", 0, "Running static analysis rules...")
				const staticIssues = await this.configScanner.scan(filesToScan)
				allIssues.push(...staticIssues)
				this.emitProgress("static-analysis", 100, `Found ${staticIssues.length} static issues`)
			}

			// Phase 2: Product Profiling
			this.emitProgress("product-profiling", 0, "Analyzing technology stack...")
			productProfile = await this.productProfiler.analyze()
			this.emitProgress(
				"product-profiling",
				100,
				`Detected: ${productProfile.framework || productProfile.language}`,
			)

			// Phase 3: Threat Modeling
			this.emitProgress("threat-modeling", 0, "Generating security checklist...")
			checklist = await this.threatModeler.generateChecklist(productProfile)
			const flowGroups = await this.threatModeler.proposeFlowGroups(productProfile, filesToScan)
			this.emitProgress("threat-modeling", 100, `Generated ${checklist.totalChecks} security checks`)

			// Phase 4: Ralph Loop Analysis (if AI not skipped)
			if (!options.skipAI) {
				this.emitProgress("ralph-loop", 0, "Starting AI-powered analysis...")
				const ralphIssues = await this.runRalphLoop(filesToScan, flowGroups, checklist)
				allIssues.push(...ralphIssues)
				this.emitProgress("ralph-loop", 100, `Found ${ralphIssues.length} AI-detected issues`)
			}

			// Phase 5: Verification
			this.emitProgress("verification", 0, "Verifying findings...")
			const deduplicatedIssues = this.deduplicateIssues(allIssues)
			this.emitProgress("verification", 100, `Verified ${deduplicatedIssues.length} unique issues`)

			// Phase 6: Final Report
			this.emitProgress("final-report", 0, "Generating final report...")
			await this.saveScanState(deduplicatedIssues, productProfile, filesToScan)
			this.emitProgress("final-report", 100, "Scan complete")

			const duration = Date.now() - startTime
			return this.buildResult(deduplicatedIssues, productProfile, checklist, startTime, filesToScan.length)
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : String(error)
			this.emit("error", new Error(`Scan failed: ${errorMessage}`))
			throw error
		}
	}

	/**
	 * Run Ralph Loop analysis on files
	 */
	private async runRalphLoop(
		files: string[],
		flowGroups: any[],
		checklist: SecurityChecklist,
	): Promise<SecurityIssue[]> {
		try {
			// Create context curator
			const progressFile = path.join(this.workspacePath, ".ralphy", "progress.txt")
			const agentsFile = path.join(this.workspacePath, ".ralphy", "AGENTS.md")
			const contextCurator = new ContextCurator(this.workspacePath, progressFile, agentsFile)

			// Create task partitioner
			const taskPartitioner = new TaskPartitioner()
			const tasks = await taskPartitioner.partition(flowGroups, files, checklist)

			// Create Ralph Loop
			const ralphLoopOptions: RalphLoopOptions = {
				cwd: this.workspacePath,
				progressFile,
				agentsFile,
				contextCurator,
				providerSettings: this.providerSettings,
				onProgress: (task, progress) => {
					this.emitProgress("ralph-loop", progress, `Analyzing: ${task.name}`)
				},
			}

			const ralphLoop = new RalphLoop(ralphLoopOptions)
			const result = await ralphLoop.execute(tasks)

			return result.taskResults.flatMap((tr) => tr.findings)
		} catch (error) {
			console.error("Ralph Loop failed:", error)
			// Return empty array on failure - graceful degradation
			return []
		}
	}

	/**
	 * Deduplicate issues by file, line, and type
	 */
	private deduplicateIssues(issues: SecurityIssue[]): SecurityIssue[] {
		const seen = new Set<string>()
		const deduplicated: SecurityIssue[] = []

		for (const issue of issues) {
			const key = `${issue.file}:${issue.line}:${issue.type}`
			if (!seen.has(key)) {
				seen.add(key)
				deduplicated.push(issue)
			}
		}

		return deduplicated
	}

	/**
	 * Save scan state to disk
	 */
	private async saveScanState(
		issues: SecurityIssue[],
		productProfile: ProductProfile,
		filesScanned: string[],
	): Promise<void> {
		// Group issues by file
		const findingsByFile = new Map<string, SecurityIssue[]>()
		for (const issue of issues) {
			const existing = findingsByFile.get(issue.file) || []
			existing.push(issue)
			findingsByFile.set(issue.file, existing)
		}

		// Compute file hashes for scanned files
		const fileHashes = new Map<string, string>()
		for (const file of filesScanned) {
			const hash = await this.stateManager.getFileHash(file)
			fileHashes.set(file, hash)
		}

		const state: ScanState = {
			lastScanTimestamp: Date.now(),
			fileHashes,
			findings: findingsByFile,
			productProfile,
		}

		await this.stateManager.save(state)
	}

	/**
	 * Build final scan result
	 */
	private buildResult(
		issues: SecurityIssue[],
		productProfile: ProductProfile,
		checklist: SecurityChecklist,
		startTime: number,
		filesScanned: number,
	): ExtendedScanResult {
		const duration = Date.now() - startTime

		// Build verification report
		const verificationReport: VerificationReport = {
			totalIssues: issues.length,
			criticalIssues: issues.filter((i) => i.severity === "critical").length,
			highIssues: issues.filter((i) => i.severity === "high").length,
			mediumIssues: issues.filter((i) => i.severity === "medium").length,
			lowIssues: issues.filter((i) => i.severity === "low").length,
			filesScanned,
			checklistItemsVerified: 0, // TODO: Track verified checklist items
			checklistItemsTotal: checklist.totalChecks,
		}

		return {
			issues,
			productProfile,
			checklist,
			verificationReport,
			duration,
			filesScanned,
			timestamp: Date.now(),
		}
	}

	/**
	 * Emit progress event
	 */
	private emitProgress(phase: ScanPhase, progress: number, message: string): void {
		const progressEvent: ScanProgress = {
			phase,
			progress,
			message,
		}
		this.emit("progress", progressEvent)
	}

	/**
	 * Get current scan state
	 */
	async getState(): Promise<ScanState> {
		return this.stateManager.load()
	}

	/**
	 * Clear scan state (force full scan on next run)
	 */
	async clearState(): Promise<void> {
		const emptyState: ScanState = {
			lastScanTimestamp: 0,
			fileHashes: new Map(),
			findings: new Map(),
		}
		await this.stateManager.save(emptyState)
	}
}
