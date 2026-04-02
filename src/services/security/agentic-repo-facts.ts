// kilocode_change - new file
import { promises as fs } from "fs"
import * as path from "path"
import type {
	DerivedReviewArea,
	DocumentSnippet,
	NormalizedStaticFinding,
	RepoContextArtifact,
	RepoFactCollection,
} from "./agentic-types"
import type { SecurityIssue } from "./types"

const MAX_TREE_ENTRIES = 48
const MAX_SNIPPETS = 12
const MAX_SNIPPET_CHARS = 6000
const MAX_AREA_REVIEWERS = 4

export async function collectRepoFacts(cwd: string, changedFiles: string[]): Promise<RepoFactCollection> {
	const topLevelEntries = await readTopLevelEntries(cwd)
	const treePreview = await readTreePreview(cwd)
	const snippets = await readHighSignalSnippets(cwd, topLevelEntries)

	return {
		cwd,
		topLevelEntries,
		treePreview,
		changedFiles,
		snippets,
	}
}

export function deriveReviewAreas(repoContext: RepoContextArtifact): DerivedReviewArea[] {
	const features = [...repoContext.majorFeatures].sort((left, right) => {
		return severityScore(right.severity) - severityScore(left.severity) || left.title.localeCompare(right.title)
	})

	const areas = features.slice(0, MAX_AREA_REVIEWERS).map((feature, index) => ({
		areaId: `area-${index + 1}`,
		title: feature.title,
		severity: feature.severity,
		rationale: feature.rationale,
		relevantPaths: feature.relevantPaths,
		focusQuestions: feature.focusQuestions,
	}))

	if (areas.length > 0) {
		return areas
	}

	return [
		{
			areaId: "area-1",
			title: "Repository-wide trust boundaries",
			severity: "medium",
			rationale: "Fallback area when repo context does not identify major security-relevant features.",
			relevantPaths: [],
			focusQuestions: [
				"Which code paths accept untrusted input?",
				"Where could privilege boundaries be crossed incorrectly?",
			],
		},
	]
}

export function renderRepoFacts(facts: RepoFactCollection): string {
	const sections = [
		renderList("Top-level entries", facts.topLevelEntries),
		renderList("Tree preview", facts.treePreview),
		renderList("Changed files", facts.changedFiles),
		renderSnippets(facts.snippets),
	]

	return sections.filter(Boolean).join("\n\n")
}

export function normalizeStaticFindings(issues: SecurityIssue[]): NormalizedStaticFinding[] {
	return issues.map((issue) => ({
		tool: inferStaticTool(issue),
		severity: issue.severity,
		type: issue.type,
		title: issue.title,
		body: issue.description,
		file: issue.file,
		line: issue.line,
		fixSuggestion: issue.fixSuggestion,
	}))
}

function inferStaticTool(issue: SecurityIssue): string {
	const type = issue.type.toLowerCase()
	if (type.includes("semgrep")) {
		return "semgrep"
	}
	if (type.includes("gitleaks") || type.includes("secret")) {
		return "gitleaks"
	}
	if (type.includes("trivy") || type.includes("dependency")) {
		return "trivy"
	}
	if (type.includes("joern")) {
		return "joern"
	}
	if (type.includes("config")) {
		return "config-rules"
	}

	return "static-analysis"
}

function renderList(title: string, items: string[]): string {
	if (items.length === 0) {
		return ""
	}

	return `${title}:\n${items.map((item) => `- ${item}`).join("\n")}`
}

function renderSnippets(snippets: DocumentSnippet[]): string {
	if (snippets.length === 0) {
		return ""
	}

	return `High-signal files:\n${snippets
		.map((snippet) => `FILE: ${snippet.relativePath}\n${snippet.contents}\n---`)
		.join("\n")}`
}

async function readTopLevelEntries(cwd: string): Promise<string[]> {
	const entries = await fs.readdir(cwd)
	return entries.sort()
}

async function readTreePreview(cwd: string): Promise<string[]> {
	const preview: string[] = []
	await appendChildren(cwd, "", preview)
	return preview.sort().slice(0, MAX_TREE_ENTRIES)
}

async function appendChildren(root: string, relative: string, preview: string[]): Promise<void> {
	if (preview.length >= MAX_TREE_ENTRIES) {
		return
	}

	const currentPath = relative ? path.join(root, relative) : root
	let entries: string[] = []

	try {
		entries = await fs.readdir(currentPath)
	} catch {
		return
	}

	entries.sort()

	for (const entry of entries) {
		if (preview.length >= MAX_TREE_ENTRIES) {
			return
		}
		if (
			entry === ".git" ||
			entry === "node_modules" ||
			entry === "dist" ||
			entry === "build" ||
			entry === "target"
		) {
			continue
		}

		const entryRelative = relative ? path.join(relative, entry) : entry
		const normalized = entryRelative.replace(/\\/g, "/")
		preview.push(normalized)

		if (normalized.split("/").length >= 3) {
			continue
		}

		try {
			const stats = await fs.stat(path.join(root, entryRelative))
			if (stats.isDirectory()) {
				await appendChildren(root, entryRelative, preview)
			}
		} catch {
			continue
		}
	}
}

async function readHighSignalSnippets(cwd: string, topLevelEntries: string[]): Promise<DocumentSnippet[]> {
	const candidates: string[] = []

	for (const entry of topLevelEntries) {
		const lower = entry.toLowerCase()
		const fullPath = path.join(cwd, entry)

		if (
			lower.startsWith("readme") ||
			lower === "security.md" ||
			lower === "cargo.toml" ||
			lower === "package.json" ||
			lower === "pnpm-workspace.yaml" ||
			lower === "pyproject.toml" ||
			lower === "go.mod" ||
			lower === "dockerfile" ||
			lower === "compose.yaml" ||
			lower === "compose.yml" ||
			lower === "agents.md"
		) {
			candidates.push(fullPath)
			continue
		}

		if (lower === "docs") {
			try {
				const docsEntries = (await fs.readdir(fullPath)).sort()
				for (const doc of docsEntries) {
					if (doc.toLowerCase().endsWith(".md")) {
						candidates.push(path.join(fullPath, doc))
					}
				}
			} catch {
				continue
			}
		}
	}

	const snippets: DocumentSnippet[] = []
	for (const candidate of candidates.slice(0, MAX_SNIPPETS)) {
		try {
			const stats = await fs.stat(candidate)
			if (!stats.isFile()) {
				continue
			}
			const contents = await fs.readFile(candidate, "utf-8")
			snippets.push({
				relativePath: path.relative(cwd, candidate).replace(/\\/g, "/"),
				contents: contents.slice(0, MAX_SNIPPET_CHARS),
			})
		} catch {
			continue
		}
	}

	return snippets
}

function severityScore(severity: DerivedReviewArea["severity"]): number {
	switch (severity) {
		case "critical":
			return 4
		case "high":
			return 3
		case "medium":
			return 2
		case "low":
			return 1
	}
}
