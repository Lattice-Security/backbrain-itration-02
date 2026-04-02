// kilocode_change - new file
export type SecuritySeverity = "critical" | "high" | "medium" | "low"
export type SecurityAiMode = "legacy" | "agentic"

export interface SecurityIssue {
	id: string
	severity: SecuritySeverity
	type: string
	title: string
	description: string
	file: string
	line: number
	column?: number
	cwe?: string
	fixSuggestion?: string
}

export interface ProductProfile {
	framework?: "nextjs" | "express" | "nestjs" | "react" | "vue" | "angular"
	language: "typescript" | "javascript" | "python" | "go" | "rust"
	auth?: "jwt" | "oauth" | "session" | "nextauth" | "passport"
	database?: "postgres" | "mysql" | "mongodb" | "prisma" | "typeorm"
	deployment?: "aws" | "azure" | "gcp" | "docker" | "vercel" | "netlify"
	features: string[] // detected features like 'api', 'websocket', 'graphql'
}

export interface ScanState {
	lastScanTimestamp: number
	fileHashes: Map<string, string>
	findings: Map<string, SecurityIssue[]>
	productProfile?: ProductProfile
}

export interface ScanScope {
	changedFiles: string[]
	newFiles: string[]
	deletedFiles: string[]
	impactedFiles: string[] // files that import changed files
}

export type ScanPhase =
	| "change-detection"
	| "static-analysis"
	| "product-profiling"
	| "threat-modeling"
	| "ralph-loop"
	| "verification"
	| "final-report"

export interface ScanProgress {
	phase: ScanPhase
	progress: number // 0-100
	message: string
}

export interface ScanResult {
	issues: SecurityIssue[]
	duration: number
	filesScanned: number
	timestamp: number
	metadata?: {
		aiMode?: SecurityAiMode
		repoContextSummary?: string
		derivedAreas?: string[]
		staticFindingsCount?: number
		aiFindingsCount?: number
		aggregatedFindingsCount?: number
	}
}

export interface ScanOptions {
	fullScan: boolean
	skipStatic?: boolean
	skipAI?: boolean
	autoInstallTools?: boolean
	installJoern?: boolean
	aiMode?: SecurityAiMode
}

export type ExportFormat = "cursor" | "antigravity" | "windsurf" | "cline" | "roo-code" | "kilocode-cli" | "plain"

// Task Partitioner Types
export interface FlowGroup {
	name: string
	priority: number
	files: string[]
	checklist: string[]
}

export interface AnalysisTask {
	id: string
	name: string
	flowName: string
	contextRequired: string[]
	dependencies: string[] // Task IDs this depends on
	estimatedTime?: string
}

export interface OrderedFlow {
	name: string
	priority: number
	tasks: AnalysisTask[]
	dependencies: string[] // Flow names this depends on
}

export interface ExecutionPlan {
	flows: OrderedFlow[]
	totalTasks: number
	estimatedTime: string
}

export interface PRDConfig {
	project: {
		name: string
		version: string
		description: string
	}
	context: {
		max_tokens: number
		priority_order: string[]
	}
	flows: FlowGroup[]
	tasks: PRDTask[]
}

export interface PRDTask {
	id: string
	name: string
	flow: string
	status: string
	context_required: string[]
}
