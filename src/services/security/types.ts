// kilocode_change - new file
export type SecuritySeverity = "critical" | "high" | "medium" | "low"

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
}

export interface ScanOptions {
	fullScan: boolean
	skipStatic?: boolean
	skipAI?: boolean
}

export type ExportFormat = "cursor" | "antigravity" | "windsurf" | "cline" | "roo-code" | "kilocode-cli"
