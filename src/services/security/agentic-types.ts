// kilocode_change - new file
import type { SecurityAiMode, SecurityIssue, SecuritySeverity } from "./types"

export interface DocumentSnippet {
	relativePath: string
	contents: string
}

export interface RepoFactCollection {
	cwd: string
	topLevelEntries: string[]
	treePreview: string[]
	changedFiles: string[]
	snippets: DocumentSnippet[]
}

export interface RepoFeature {
	title: string
	severity: SecuritySeverity
	rationale: string
	relevantPaths: string[]
	focusQuestions: string[]
}

export interface RepoContextArtifact {
	repoSummary: string
	architectureSummary: string
	trustBoundaries: string[]
	sensitiveAssets: string[]
	majorFeatures: RepoFeature[]
}

export interface DerivedReviewArea {
	areaId: string
	title: string
	severity: SecuritySeverity
	rationale: string
	relevantPaths: string[]
	focusQuestions: string[]
}

export interface NormalizedStaticFinding {
	tool: string
	severity: SecuritySeverity
	type: string
	title: string
	body: string
	file?: string
	line?: number
	fixSuggestion?: string
}

export interface ReviewerFinding {
	title: string
	body: string
	severity: SecuritySeverity
	type: string
	file?: string
	line?: number
	confidence?: number
	fixSuggestion?: string
}

export interface ReviewerOutput {
	findings: ReviewerFinding[]
	overallExplanation: string
	overallConfidenceScore: number
}

export interface AggregatedFinding {
	title: string
	description: string
	severity: SecuritySeverity
	type: string
	file?: string
	line?: number
	confidence?: number
	fixSuggestion?: string
	sources?: string[]
}

export interface AggregatedReviewOutput {
	findings: AggregatedFinding[]
	overallExplanation: string
	overallConfidenceScore: number
}

export interface AgenticScanMetadata {
	aiMode: SecurityAiMode
	repoContextSummary: string
	derivedAreas: string[]
	staticFindingsCount: number
	aiFindingsCount: number
	aggregatedFindingsCount: number
}

export interface AgenticScanResult {
	issues: SecurityIssue[]
	metadata: AgenticScanMetadata
}
