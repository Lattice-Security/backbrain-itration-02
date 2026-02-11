// kilocode_change - new file
import { z } from "zod"

/**
 * Security Issue Severity Levels
 */
export const securitySeveritySchema = z.enum(["critical", "high", "medium", "low"])
export type SecuritySeverity = z.infer<typeof securitySeveritySchema>

/**
 * Security Issue
 */
export const securityIssueSchema = z.object({
	id: z.string(),
	severity: securitySeveritySchema,
	type: z.string(),
	title: z.string(),
	description: z.string(),
	file: z.string(),
	line: z.number(),
	column: z.number().optional(),
	cwe: z.string().optional(),
	fixSuggestion: z.string().optional(),
})

export type SecurityIssue = z.infer<typeof securityIssueSchema>

/**
 * Scan Phase
 */
export const scanPhaseSchema = z.enum([
	"change-detection",
	"static-analysis",
	"product-profiling",
	"threat-modeling",
	"ralph-loop",
	"verification",
	"final-report",
])

export type ScanPhase = z.infer<typeof scanPhaseSchema>

/**
 * Scan Progress
 */
export const scanProgressSchema = z.object({
	phase: scanPhaseSchema,
	progress: z.number().min(0).max(100),
	message: z.string(),
})

export type ScanProgress = z.infer<typeof scanProgressSchema>

/**
 * Export Format
 */
export const exportFormatSchema = z.enum([
	"cursor",
	"antigravity",
	"windsurf",
	"cline",
	"roo-code",
	"kilocode-cli",
	"plain",
])

export type ExportFormat = z.infer<typeof exportFormatSchema>

/**
 * Security Scan Result
 */
export const scanResultSchema = z.object({
	issues: z.array(securityIssueSchema),
	duration: z.number(),
	filesScanned: z.number(),
	timestamp: z.number(),
})

export type ScanResult = z.infer<typeof scanResultSchema>
