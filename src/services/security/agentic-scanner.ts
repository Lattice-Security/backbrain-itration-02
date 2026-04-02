// kilocode_change - new file
import { z } from "zod"
import { singleCompletionHandler } from "../../utils/single-completion-handler"
import { collectRepoFacts, deriveReviewAreas, normalizeStaticFindings, renderRepoFacts } from "./agentic-repo-facts"
import type {
	AggregatedFinding,
	AggregatedReviewOutput,
	AgenticScanResult,
	DerivedReviewArea,
	NormalizedStaticFinding,
	RepoContextArtifact,
	ReviewerOutput,
} from "./agentic-types"
import type { ProductProfile, SecurityIssue } from "./types"
import type { ProviderSettings } from "./ralph-loop"

const repoFeatureSchema = z.object({
	title: z.string(),
	severity: z.enum(["critical", "high", "medium", "low"]),
	rationale: z.string(),
	relevantPaths: z.array(z.string()),
	focusQuestions: z.array(z.string()),
})

const repoContextSchema = z.object({
	repoSummary: z.string(),
	architectureSummary: z.string(),
	trustBoundaries: z.array(z.string()),
	sensitiveAssets: z.array(z.string()),
	majorFeatures: z.array(repoFeatureSchema),
})

const reviewerFindingSchema = z.object({
	title: z.string(),
	body: z.string(),
	severity: z.enum(["critical", "high", "medium", "low"]),
	type: z.string(),
	file: z.string().optional(),
	line: z.number().int().positive().optional(),
	confidence: z.number().min(0).max(1).optional(),
	fixSuggestion: z.string().optional(),
})

const reviewerOutputSchema = z.object({
	findings: z.array(reviewerFindingSchema),
	overallExplanation: z.string(),
	overallConfidenceScore: z.number().min(0).max(1),
})

const aggregatedFindingSchema = z.object({
	title: z.string(),
	description: z.string(),
	severity: z.enum(["critical", "high", "medium", "low"]),
	type: z.string(),
	file: z.string().optional(),
	line: z.number().int().positive().optional(),
	confidence: z.number().min(0).max(1).optional(),
	fixSuggestion: z.string().optional(),
	sources: z.array(z.string()).default([]),
})

const aggregatedReviewOutputSchema = z.object({
	findings: z.array(aggregatedFindingSchema),
	overallExplanation: z.string(),
	overallConfidenceScore: z.number().min(0).max(1),
})

interface AgenticSecurityScannerOptions {
	workspacePath: string
	providerSettings?: ProviderSettings
	logger?: (level: "info" | "warn" | "error" | "debug", message: string) => void
}

interface AgenticScanRequest {
	filesToScan: string[]
	changedFiles: string[]
	staticIssues: SecurityIssue[]
	productProfile?: ProductProfile
}

export class AgenticSecurityScanner {
	constructor(private readonly options: AgenticSecurityScannerOptions) {}

	async scan(request: AgenticScanRequest): Promise<AgenticScanResult> {
		if (!this.options.providerSettings?.apiProvider) {
			throw new Error("Agentic security scan requires an API provider configuration")
		}

		const repoFacts = await collectRepoFacts(this.options.workspacePath, request.changedFiles)
		const staticFindings = normalizeStaticFindings(request.staticIssues)
		const repoContext = await this.runRepoContextStage(repoFacts, request.productProfile)
		const derivedAreas = deriveReviewAreas(repoContext)
		const reviewerOutputs: Array<{ name: string; output: ReviewerOutput }> = []

		for (const area of derivedAreas) {
			reviewerOutputs.push({
				name: area.title,
				output: await this.runReviewerStage(
					"area-reviewer",
					buildAreaReviewPrompt(repoContext, area, request.changedFiles),
				),
			})
		}

		reviewerOutputs.push({
			name: "changed-files",
			output: await this.runReviewerStage(
				"changed-files-reviewer",
				buildChangedFilesPrompt(request.changedFiles, repoContext),
			),
		})
		reviewerOutputs.push({
			name: "cross-file",
			output: await this.runReviewerStage("cross-file-reviewer", buildCrossFilePrompt(repoContext)),
		})

		const aggregated = await this.runAggregationStage(repoContext, derivedAreas, staticFindings, reviewerOutputs)
		const issues = normalizeAggregatedFindings(aggregated, staticFindings)

		return {
			issues,
			metadata: {
				aiMode: "agentic",
				repoContextSummary: repoContext.repoSummary,
				derivedAreas: derivedAreas.map((area) => area.title),
				staticFindingsCount: staticFindings.length,
				aiFindingsCount: reviewerOutputs.reduce((sum, item) => sum + item.output.findings.length, 0),
				aggregatedFindingsCount: issues.length,
			},
		}
	}

	private async runRepoContextStage(
		repoFacts: Awaited<ReturnType<typeof collectRepoFacts>>,
		productProfile?: ProductProfile,
	): Promise<RepoContextArtifact> {
		const prompt = [
			"AGENT_ROLE: repo-context",
			executionConstraints(),
			"Read the curated repository context below and infer the security-relevant architecture.",
			"If product profile hints are present, use them to focus, but prioritize the repository evidence.",
			"Return only JSON.",
			`JSON shape:\n${JSON.stringify(repoContextJsonShape, null, 2)}`,
			productProfile ? `Product profile hints:\n${JSON.stringify(productProfile, null, 2)}` : "",
			`Repository context:\n${renderRepoFacts(repoFacts)}`,
		]
			.filter(Boolean)
			.join("\n\n")

		return this.runJsonStage(prompt, repoContextSchema, "repo-context")
	}

	private async runReviewerStage(role: string, prompt: string): Promise<ReviewerOutput> {
		return this.runJsonStage(prompt, reviewerOutputSchema, role)
	}

	private async runAggregationStage(
		repoContext: RepoContextArtifact,
		derivedAreas: DerivedReviewArea[],
		staticFindings: NormalizedStaticFinding[],
		reviewerOutputs: Array<{ name: string; output: ReviewerOutput }>,
	): Promise<AggregatedReviewOutput> {
		const prompt = buildAggregatorPrompt(repoContext, derivedAreas, staticFindings, reviewerOutputs)
		return this.runJsonStage(prompt, aggregatedReviewOutputSchema, "aggregator")
	}

	private async runJsonStage<T>(prompt: string, schema: z.ZodSchema<T>, stage: string): Promise<T> {
		this.options.logger?.("debug", `[SecurityScan][Agentic] Running ${stage}`)
		const raw = await singleCompletionHandler(this.options.providerSettings as any, prompt)
		const parsed = parseStructuredJson(raw)
		return schema.parse(parsed)
	}
}

function executionConstraints(): string {
	return [
		"You are running inside an agentic security scan.",
		"Use only bounded read-only exploration from the provided context bundle.",
		"Do not modify files.",
		"Do not browse the network.",
		"Do not spawn sub-agents.",
		"Return only JSON that matches the requested shape.",
	].join(" ")
}

function buildAreaReviewPrompt(
	repoContext: RepoContextArtifact,
	area: DerivedReviewArea,
	changedFiles: string[],
): string {
	return [
		"AGENT_ROLE: area-reviewer",
		executionConstraints(),
		"Review the repository for security findings in this derived area only.",
		`Area: ${area.title}`,
		`Severity: ${area.severity}`,
		`Rationale: ${area.rationale}`,
		`Relevant paths:\n${renderList(area.relevantPaths)}`,
		`Focus questions:\n${renderList(area.focusQuestions)}`,
		`Changed files:\n${renderList(changedFiles)}`,
		`Repo summary: ${repoContext.repoSummary}`,
		`Architecture summary: ${repoContext.architectureSummary}`,
		`Trust boundaries:\n${renderList(repoContext.trustBoundaries)}`,
		`Sensitive assets:\n${renderList(repoContext.sensitiveAssets)}`,
		`JSON shape:\n${JSON.stringify(reviewerOutputJsonShape, null, 2)}`,
	].join("\n\n")
}

function buildChangedFilesPrompt(changedFiles: string[], repoContext: RepoContextArtifact): string {
	return [
		"AGENT_ROLE: changed-files-reviewer",
		executionConstraints(),
		"Review only the changed files listed below. If there are no changed files, return an empty findings list and explain that no changed files were present.",
		`Changed files:\n${renderList(changedFiles)}`,
		`Repo summary: ${repoContext.repoSummary}`,
		`Architecture summary: ${repoContext.architectureSummary}`,
		`JSON shape:\n${JSON.stringify(reviewerOutputJsonShape, null, 2)}`,
	].join("\n\n")
}

function buildCrossFilePrompt(repoContext: RepoContextArtifact): string {
	return [
		"AGENT_ROLE: cross-file-reviewer",
		executionConstraints(),
		"Review cross-file privilege boundaries, authentication flows, secret handling, and data-flow risks that require reasoning across multiple modules.",
		`Repo summary: ${repoContext.repoSummary}`,
		`Architecture summary: ${repoContext.architectureSummary}`,
		`Trust boundaries:\n${renderList(repoContext.trustBoundaries)}`,
		`Sensitive assets:\n${renderList(repoContext.sensitiveAssets)}`,
		`JSON shape:\n${JSON.stringify(reviewerOutputJsonShape, null, 2)}`,
	].join("\n\n")
}

function buildAggregatorPrompt(
	repoContext: RepoContextArtifact,
	derivedAreas: DerivedReviewArea[],
	staticFindings: NormalizedStaticFinding[],
	reviewerOutputs: Array<{ name: string; output: ReviewerOutput }>,
): string {
	return [
		"AGENT_ROLE: aggregator",
		executionConstraints(),
		"Merge, dedupe, and severity-rank the scanner findings.",
		"You must include the existing static scanner results in the final merged output.",
		"If a static finding and an AI finding describe the same problem, merge them and keep the strongest location data.",
		`Repo summary: ${repoContext.repoSummary}`,
		`Architecture summary: ${repoContext.architectureSummary}`,
		`Derived areas:\n${renderList(derivedAreas.map((area) => area.title))}`,
		`Static findings JSON:\n${JSON.stringify(staticFindings, null, 2)}`,
		`Reviewer outputs JSON:\n${JSON.stringify(reviewerOutputs, null, 2)}`,
		`JSON shape:\n${JSON.stringify(aggregatedOutputJsonShape, null, 2)}`,
	].join("\n\n")
}

function normalizeAggregatedFindings(
	aggregated: AggregatedReviewOutput,
	staticFindings: NormalizedStaticFinding[],
): SecurityIssue[] {
	const findings: AggregatedFinding[] =
		aggregated.findings.length > 0 ? aggregated.findings : fallbackStaticFindings(staticFindings)
	const deduplicatedFindings = deduplicateAggregatedFindings(findings)
	return deduplicatedFindings.map((finding, index) => ({
		id: `agentic-${index + 1}-${slugify(finding.title)}`,
		severity: finding.severity,
		type: finding.type || "agentic-security-review",
		title: finding.title,
		description: finding.description,
		file: finding.file || "workspace",
		line: finding.line || 1,
		fixSuggestion: finding.fixSuggestion,
	}))
}

function deduplicateAggregatedFindings(findings: AggregatedFinding[]): AggregatedFinding[] {
	const deduplicated = new Map<string, AggregatedFinding>()

	for (const finding of findings) {
		const key = [
			finding.file || "workspace",
			finding.line || 0,
			(finding.type || "").toLowerCase(),
			(finding.title || "").toLowerCase(),
		].join(":")
		const existing = deduplicated.get(key)

		if (!existing) {
			deduplicated.set(key, { ...finding, sources: [...(finding.sources ?? [])] })
			continue
		}

		deduplicated.set(key, {
			...existing,
			description:
				existing.description.length >= finding.description.length ? existing.description : finding.description,
			confidence: Math.max(existing.confidence ?? 0, finding.confidence ?? 0) || undefined,
			fixSuggestion: existing.fixSuggestion ?? finding.fixSuggestion,
			sources: Array.from(new Set([...(existing.sources ?? []), ...(finding.sources ?? [])])),
		})
	}

	return Array.from(deduplicated.values())
}

function fallbackStaticFindings(staticFindings: NormalizedStaticFinding[]): AggregatedFinding[] {
	return staticFindings.map((finding) => ({
		title: finding.title,
		description: finding.body,
		severity: finding.severity,
		type: finding.type,
		file: finding.file,
		line: finding.line,
		fixSuggestion: finding.fixSuggestion,
		sources: [finding.tool],
	}))
}

function parseStructuredJson(raw: string): unknown {
	const trimmed = raw.trim()
	const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
	const candidate = fenced?.[1]?.trim() || trimmed
	return JSON.parse(candidate)
}

function renderList(items: string[]): string {
	if (items.length === 0) {
		return "- none"
	}

	return items.map((item) => `- ${item}`).join("\n")
}

function slugify(input: string): string {
	return (
		input
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/(^-|-$)/g, "") || "finding"
	)
}

const repoContextJsonShape = {
	repoSummary: "string",
	architectureSummary: "string",
	trustBoundaries: ["string"],
	sensitiveAssets: ["string"],
	majorFeatures: [
		{
			title: "string",
			severity: "critical|high|medium|low",
			rationale: "string",
			relevantPaths: ["string"],
			focusQuestions: ["string"],
		},
	],
}

const reviewerOutputJsonShape = {
	findings: [
		{
			title: "string",
			body: "string",
			severity: "critical|high|medium|low",
			type: "string",
			file: "optional string",
			line: "optional positive integer",
			confidence: "optional 0-1 number",
			fixSuggestion: "optional string",
		},
	],
	overallExplanation: "string",
	overallConfidenceScore: "0-1 number",
}

const aggregatedOutputJsonShape = {
	findings: [
		{
			title: "string",
			description: "string",
			severity: "critical|high|medium|low",
			type: "string",
			file: "optional string",
			line: "optional positive integer",
			confidence: "optional 0-1 number",
			fixSuggestion: "optional string",
			sources: ["static-analysis", "area-reviewer"],
		},
	],
	overallExplanation: "string",
	overallConfidenceScore: "0-1 number",
}
