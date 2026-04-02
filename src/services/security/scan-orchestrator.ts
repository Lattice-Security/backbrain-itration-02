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
import { promises as fs } from "fs"
import * as path from "path"
import { ScanStateManager } from "./scan-state-manager"
import { ProductProfiler } from "./product-profiler"
import { ThreatModeler, SecurityChecklist } from "./threat-modeler"
import { ConfigRulesScanner } from "./config-rules-scanner"
import { ContextCurator } from "./context-curator"
import { RalphLoop, RalphLoopOptions, ProviderSettings } from "./ralph-loop"
import { AgenticSecurityScanner } from "./agentic-scanner"
import { SemgrepScanner } from "./scanners/semgrep-scanner"
import { GitleaksScanner } from "./scanners/gitleaks-scanner"
import { TrivyScanner } from "./scanners/trivy-scanner"
import { JoernScanner } from "./scanners/joern-scanner"
import { StaticToolInstaller } from "./static-tool-installer"
import type {
	ScanOptions,
	ScanProgress,
	ScanPhase,
	ScanResult,
	SecurityIssue,
	ProductProfile,
	ScanState,
	AnalysisTask,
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

export type SecurityLogLevel = "info" | "warn" | "error" | "debug"
export type SecurityLogger = (level: SecurityLogLevel, message: string) => void

/**
 * ScanOrchestrator coordinates all scan phases and emits progress events
 */
export class ScanOrchestrator extends EventEmitter {
	private workspacePath: string
	private stateManager: ScanStateManager
	private productProfiler: ProductProfiler
	private threatModeler: ThreatModeler
	private configScanner: ConfigRulesScanner
	private semgrepScanner: SemgrepScanner
	private gitleaksScanner: GitleaksScanner
	private trivyScanner: TrivyScanner
	private joernScanner: JoernScanner
	private providerSettings?: ProviderSettings
	private logger?: SecurityLogger
	private allowSystemPackageManagers: boolean
	private staticSetupWeight: number = 0
	private staticSetupProgress: number = 0

	constructor(
		workspacePath: string,
		providerSettings?: ProviderSettings,
		options?: { logger?: SecurityLogger; allowSystemPackageManagers?: boolean },
	) {
		super()
		this.workspacePath = workspacePath
		this.stateManager = new ScanStateManager(workspacePath)
		this.productProfiler = new ProductProfiler(workspacePath)
		this.threatModeler = new ThreatModeler()
		this.configScanner = new ConfigRulesScanner(workspacePath)
		this.semgrepScanner = new SemgrepScanner(workspacePath)
		this.gitleaksScanner = new GitleaksScanner(workspacePath)
		this.trivyScanner = new TrivyScanner(workspacePath)
		this.joernScanner = new JoernScanner(workspacePath)
		this.providerSettings = providerSettings
		this.logger = options?.logger
		this.allowSystemPackageManagers = options?.allowSystemPackageManagers ?? false
	}

	/**
	 * Execute the full 7-phase scan pipeline
	 */
	async scan(options: ScanOptions): Promise<ExtendedScanResult> {
		const startTime = Date.now()
		const aiMode = options.aiMode ?? "agentic"
		let allIssues: SecurityIssue[] = []
		let staticIssues: SecurityIssue[] = []
		let resultMetadata: ScanResult["metadata"] | undefined
		let productProfile: ProductProfile | undefined
		let checklist: SecurityChecklist | undefined

		try {
			// Phase 0: Change Detection
			this.emitProgress("change-detection", 0, "Detecting file changes...")
			this.log(
				"info",
				`[SecurityScan] Starting scan with fullScan=${options.fullScan}, skipStatic=${options.skipStatic}, skipAI=${options.skipAI}, workspace=${this.workspacePath}`,
			)

			const scanScope = await this.stateManager.computeScanScope(options.fullScan)
			this.log(
				"info",
				`[SecurityScan] Scan scope: changed=${scanScope.changedFiles.length}, new=${scanScope.newFiles.length}, impacted=${scanScope.impactedFiles.length}`,
			)

			const filesToScan = [...scanScope.changedFiles, ...scanScope.newFiles, ...scanScope.impactedFiles]
			this.log("info", `[SecurityScan] Total files to scan: ${filesToScan.length}`)

			if (filesToScan.length === 0 && !options.fullScan) {
				const state = await this.stateManager.load()
				const previousFindings = Array.from(state.findings.values()).flat()

				// Only use cached results if we have actual findings to show
				// Don't return empty cached results, run a scan instead to find issues
				if (previousFindings.length > 0) {
					this.emitProgress("change-detection", 100, "No changes detected, using cached results")
					this.log("info", "[SecurityScan] Using cached results from previous scan")
					return this.buildResult(
						previousFindings,
						state.productProfile!,
						{ categories: [], totalChecks: 0, estimatedTime: "0 minutes" },
						startTime,
						0,
					)
				}

				// No previous findings or no previous scan, auto-switch to full scan
				this.emitProgress("change-detection", 50, "No cached findings, switching to full scan...")
				this.log("info", "[SecurityScan] No cached findings, switching to full scan")
				const allFilesScope = await this.stateManager.computeScanScope(true)
				filesToScan.push(...allFilesScope.newFiles)
				this.emitProgress("change-detection", 100, `Found ${filesToScan.length} files to scan`)
			}

			this.emitProgress("change-detection", 100, `Found ${filesToScan.length} files to scan`)

			// Phase 1: Static Analysis (parallel with other phases)
			if (!options.skipStatic && filesToScan.length > 0) {
				this.staticSetupWeight = options.autoInstallTools ? 30 : 0
				this.staticSetupProgress = 0

				if (options.autoInstallTools) {
					this.emitProgress("static-analysis", 0, "Preparing static analysis tools...")
					await this.ensureStaticTools(options.installJoern ?? false)
				}

				this.emitProgress("static-analysis", this.staticSetupProgress, "Running static analysis tools...")
				this.log("info", `[SecurityScan] Running static analysis on ${filesToScan.length} files...`)

				staticIssues = await this.runStaticAnalysis(filesToScan, options)
				this.log("info", `[SecurityScan] Static analysis found ${staticIssues.length} issues`)
				this.emitProgress("static-analysis", 100, `Found ${staticIssues.length} static issues`)
			} else if (filesToScan.length === 0) {
				this.log("info", "[SecurityScan] Skipping static analysis - no files to scan")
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
				if (aiMode === "agentic") {
					try {
						const agenticResult = await this.runAgenticAnalysis(
							filesToScan,
							[...scanScope.changedFiles, ...scanScope.newFiles],
							staticIssues,
							productProfile,
						)
						allIssues = agenticResult.issues
						resultMetadata = agenticResult.metadata
						this.emitProgress("ralph-loop", 100, `Aggregated ${agenticResult.issues.length} findings`)
					} catch (error) {
						this.log(
							"error",
							`[SecurityScan] Agentic scan failed, using static findings only: ${error instanceof Error ? error.message : String(error)}`,
						)
						allIssues = [...staticIssues]
						resultMetadata = {
							aiMode: "agentic",
							staticFindingsCount: staticIssues.length,
							aiFindingsCount: 0,
							aggregatedFindingsCount: staticIssues.length,
						}
						this.emitProgress("ralph-loop", 100, "Agentic analysis failed, using static findings")
					}
				} else {
					const ralphIssues = await this.runRalphLoop(filesToScan, flowGroups, checklist)
					allIssues = [...staticIssues, ...ralphIssues]
					resultMetadata = {
						aiMode: "legacy",
						staticFindingsCount: staticIssues.length,
						aiFindingsCount: ralphIssues.length,
						aggregatedFindingsCount: staticIssues.length + ralphIssues.length,
					}
					this.emitProgress("ralph-loop", 100, `Found ${ralphIssues.length} AI-detected issues`)
				}
			} else {
				allIssues = [...staticIssues]
				resultMetadata = {
					aiMode,
					staticFindingsCount: staticIssues.length,
					aiFindingsCount: 0,
					aggregatedFindingsCount: staticIssues.length,
				}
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
			this.log(
				"info",
				`[SecurityScan] Scan completed: ${deduplicatedIssues.length} issues found in ${duration}ms`,
			)
			return this.buildResult(
				deduplicatedIssues,
				productProfile,
				checklist,
				startTime,
				filesToScan.length,
				resultMetadata,
			)
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : String(error)
			this.log("error", `[SecurityScan] Scan failed with error: ${errorMessage}`)
			this.emit("error", new Error(`Scan failed: ${errorMessage}`))
			throw error
		}
	}

	private async ensureStaticTools(installJoern: boolean): Promise<void> {
		const setupWeight = this.staticSetupWeight
		const installer = new StaticToolInstaller({
			workspacePath: this.workspacePath,
			onProgress: (message, progress) => {
				if (setupWeight === 0) {
					return
				}

				if (typeof progress === "number") {
					const clamped = Math.max(0, Math.min(100, progress))
					this.staticSetupProgress = Math.round((clamped / 100) * setupWeight)
				}

				this.emitProgress("static-analysis", this.staticSetupProgress, message)
			},
			logger: this.logger,
			allowSystemPackageManagers: this.allowSystemPackageManagers,
			installJoern,
		})

		const results = await installer.ensureTools()
		this.log(
			"info",
			`[SecurityScan] Static tool status: ${results
				.map(
					(result) =>
						`${result.displayName}=${result.available ? "available" : "missing"} (${result.method ?? "n/a"})`,
				)
				.join(", ")}`,
		)
		const unavailable = results.filter((result) => !result.available).map((result) => result.displayName)

		if (unavailable.length > 0) {
			this.log("warn", `[SecurityScan] Static tools unavailable after install: ${unavailable.join(", ")}`)
			this.emitProgress(
				"static-analysis",
				this.staticSetupProgress,
				"Some static analysis tools are unavailable.",
			)
		}

		if (setupWeight > 0) {
			this.staticSetupProgress = setupWeight
			this.emitProgress("static-analysis", this.staticSetupProgress, "Static analysis tools ready.")
		}
	}

	private async runStaticAnalysis(filesToScan: string[], options: ScanOptions): Promise<SecurityIssue[]> {
		if (filesToScan.length === 0) {
			return []
		}

		const [semgrepAvailable, gitleaksAvailable, trivyAvailable, joernAvailable] = await Promise.all([
			this.semgrepScanner.isAvailable(),
			this.gitleaksScanner.isAvailable(),
			this.trivyScanner.isAvailable(),
			options.installJoern ? this.joernScanner.isAvailable() : Promise.resolve(false),
		])

		const tools: Array<{
			name: string
			enabled: boolean
			run: () => Promise<SecurityIssue[]>
		}> = [
			{
				name: "Config rules",
				enabled: true,
				run: () => this.configScanner.scan(filesToScan),
			},
			{
				name: "Semgrep",
				enabled: semgrepAvailable,
				run: () => this.semgrepScanner.scan(filesToScan),
			},
			{
				name: "Gitleaks",
				enabled: gitleaksAvailable,
				run: () => this.gitleaksScanner.scan(),
			},
			{
				name: "Trivy",
				enabled: trivyAvailable,
				run: () => this.trivyScanner.scan(),
			},
		]

		if (options.installJoern ?? false) {
			tools.push({
				name: "Joern",
				enabled: joernAvailable,
				run: () => this.joernScanner.scan(filesToScan),
			})
		}

		const availableTools = tools.filter((tool) => tool.enabled)
		const missingTools = tools.filter((tool) => !tool.enabled).map((tool) => tool.name)

		if (missingTools.length > 0) {
			this.log("warn", `[SecurityScan] Static tools unavailable: ${missingTools.join(", ")}`)
			this.emitProgress(
				"static-analysis",
				this.staticSetupProgress,
				"Skipping unavailable static analysis tools.",
			)
		}

		if (availableTools.length === 0) {
			this.log("warn", "[SecurityScan] No static analysis tools available")
			this.emitProgress("static-analysis", 100, "No static analysis tools available")
			return []
		}

		const totalTools = availableTools.length
		const baseProgress = this.staticSetupProgress
		const remainingRange = Math.max(0, 100 - baseProgress)
		let completed = 0

		const results = await Promise.allSettled(
			availableTools.map(async (tool) => {
				this.log("info", `[SecurityScan] Running ${tool.name}...`)
				this.emitProgress(
					"static-analysis",
					baseProgress + Math.round((completed / totalTools) * remainingRange),
					"Running static analysis tools...",
				)
				const issues = await tool.run()
				completed += 1
				this.log("info", `[SecurityScan] ${tool.name} complete (${issues.length} issues)`)
				this.emitProgress(
					"static-analysis",
					baseProgress + Math.round((completed / totalTools) * remainingRange),
					`Static analysis tool complete (${issues.length} issues)`,
				)
				return issues
			}),
		)

		const issues: SecurityIssue[] = []
		for (const result of results) {
			if (result.status === "fulfilled") {
				issues.push(...result.value)
			} else {
				this.log("error", `[SecurityScan] Static analysis tool failed: ${result.reason}`)
			}
		}

		return issues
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
			const scanRoot = path.join(this.workspacePath, ".backbrain")
			await fs.mkdir(scanRoot, { recursive: true })

			// Create context curator
			const progressFile = path.join(scanRoot, "progress.txt")
			const agentsFile = path.join(scanRoot, "AGENTS.md")
			const contextCurator = new ContextCurator({
				progressFile,
				agentsFile,
				maxTokens: 8000,
			})

			const tasks = await this.resolveAnalysisTasks(files, flowGroups)
			if (tasks.length === 0) {
				this.log("info", "[SecurityScan] Ralph Loop skipped - no tasks available")
				return []
			}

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
			this.log(
				"error",
				`[SecurityScan] Ralph Loop failed: ${error instanceof Error ? error.message : String(error)}`,
			)
			// Return empty array on failure - graceful degradation
			return []
		}
	}

	private async runAgenticAnalysis(
		filesToScan: string[],
		changedFiles: string[],
		staticIssues: SecurityIssue[],
		productProfile?: ProductProfile,
	) {
		const scanner = new AgenticSecurityScanner({
			workspacePath: this.workspacePath,
			providerSettings: this.providerSettings,
			logger: this.logger,
		})

		return scanner.scan({
			filesToScan,
			changedFiles,
			staticIssues,
			productProfile,
		})
	}

	private async resolveAnalysisTasks(files: string[], flowGroups: any[]): Promise<AnalysisTask[]> {
		return this.buildFallbackTasks(files, flowGroups)
	}

	private buildFallbackTasks(files: string[], flowGroups: any[]): AnalysisTask[] {
		const tasks: AnalysisTask[] = []
		const assignedFiles = new Set<string>()
		let taskIndex = 1

		const normalizedFlowGroups = Array.isArray(flowGroups) && flowGroups.length > 0 ? flowGroups : []

		for (const flow of normalizedFlowGroups) {
			const flowFiles: string[] = Array.isArray(flow.files) ? flow.files : []
			for (const file of flowFiles) {
				tasks.push({
					id: `auto-${taskIndex}`,
					name: path.basename(file),
					flowName: flow.name || "General",
					contextRequired: [file],
					dependencies: [],
				})
				assignedFiles.add(file)
				taskIndex += 1
			}
		}

		const remainingFiles = files.filter((file) => !assignedFiles.has(file))
		for (const file of remainingFiles) {
			tasks.push({
				id: `auto-${taskIndex}`,
				name: path.basename(file),
				flowName: "General",
				contextRequired: [file],
				dependencies: [],
			})
			taskIndex += 1
		}

		return tasks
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
		metadata?: ScanResult["metadata"],
	): ExtendedScanResult {
		const duration = Date.now() - startTime

		// Calculate verified checklist items
		// Match issues to checklist items by ID or description similarity
		const verifiedItems = new Set<string>()

		for (const category of checklist.categories) {
			for (const check of category.checks) {
				// Check if any issue addresses this checklist item
				const hasMatchingIssue = issues.some((issue) => {
					// Match by check ID (e.g., "auth-jwt-secret" matches "jwt" or "secret" in issue type)
					const checkIdParts = check.id.split("-")
					const matchesId = checkIdParts.some(
						(part) =>
							issue.type.toLowerCase().includes(part.toLowerCase()) ||
							issue.title.toLowerCase().includes(part.toLowerCase()),
					)

					if (matchesId) {
						return true
					}

					// Match by CWE if available in issue
					if (issue.cwe && check.description.includes(issue.cwe)) {
						return true
					}

					// Match by description similarity (case-insensitive partial match)
					const descWords = check.description.toLowerCase().split(" ")
					const issueWords = [
						...issue.type.toLowerCase().split(/[-_\s]/),
						...issue.title.toLowerCase().split(" "),
					]

					// If at least 2 significant words match, consider it a match
					const matchingWords = descWords.filter(
						(word) => word.length > 4 && issueWords.some((iw) => iw.includes(word) || word.includes(iw)),
					)

					return matchingWords.length >= 2
				})

				if (hasMatchingIssue) {
					verifiedItems.add(`${category.name}:${check.id}`)
				}
			}
		}

		// Build verification report
		const verificationReport: VerificationReport = {
			totalIssues: issues.length,
			criticalIssues: issues.filter((i) => i.severity === "critical").length,
			highIssues: issues.filter((i) => i.severity === "high").length,
			mediumIssues: issues.filter((i) => i.severity === "medium").length,
			lowIssues: issues.filter((i) => i.severity === "low").length,
			filesScanned,
			checklistItemsVerified: verifiedItems.size,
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
			metadata,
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

	private log(level: SecurityLogLevel, message: string): void {
		if (this.logger) {
			this.logger(level, message)
			return
		}

		switch (level) {
			case "error":
				console.error(message)
				break
			case "warn":
				console.warn(message)
				break
			default:
				console.log(message)
				break
		}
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
