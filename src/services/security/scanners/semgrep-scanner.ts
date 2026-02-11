// kilocode_change - new file
import * as path from "path"
import { SecurityIssue, SecuritySeverity } from "../types"
import { runCommand, isCommandAvailable } from "./command-utils"

interface SemgrepJsonResult {
	results?: Array<{
		check_id?: string
		path?: string
		start?: { line?: number; col?: number }
		end?: { line?: number; col?: number }
		extra?: {
			message?: string
			metadata?: {
				cwe?: string[] | string
				severity?: string
				category?: string
				likelihood?: string
				impact?: string
				confidence?: string
				references?: string[]
				description?: string
			}
			severity?: string
			fix?: {
				text?: string
			}
		}
	}>
}

export class SemgrepScanner {
	private readonly binaryName = "semgrep"

	constructor(private readonly workspacePath: string) {}

	async isAvailable(): Promise<boolean> {
		return isCommandAvailable(this.binaryName, ["--version"])
	}

	async install(): Promise<boolean> {
		const installAttempts: Array<{ command: string; args: string[] }> = [
			{ command: "python3", args: ["-m", "pip", "install", "--user", "semgrep"] },
			{ command: "python", args: ["-m", "pip", "install", "--user", "semgrep"] },
			{ command: "pip", args: ["install", "--user", "semgrep"] },
		]

		for (const attempt of installAttempts) {
			try {
				const result = await runCommand(attempt.command, attempt.args, {
					cwd: this.workspacePath,
					timeoutMs: 5 * 60_000,
				})
				if (result.exitCode === 0) {
					return await this.isAvailable()
				}
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error)
				console.warn(`[SemgrepScanner] Install attempt failed (${attempt.command}): ${message}`)
			}
		}

		return false
	}

	async scan(files: string[]): Promise<SecurityIssue[]> {
		if (files.length === 0) {
			return []
		}

		const available = await this.isAvailable()
		if (!available) {
			return []
		}

		const args = ["--config", "auto", "--json", "--quiet", "--metrics", "off", ...files]
		const result = await runCommand(this.binaryName, args, {
			cwd: this.workspacePath,
			timeoutMs: 2 * 60_000,
		})

		if (!result.stdout.trim()) {
			return []
		}

		let parsed: SemgrepJsonResult
		try {
			parsed = JSON.parse(result.stdout) as SemgrepJsonResult
		} catch (error) {
			return []
		}

		const findings = parsed.results ?? []

		return findings.map((finding, index) => {
			const relativePath = finding.path
				? path.isAbsolute(finding.path)
					? path.relative(this.workspacePath, finding.path)
					: finding.path
				: "unknown"
			const line = finding.start?.line ?? 1
			const column = finding.start?.col
			const metadata = finding.extra?.metadata
			const title = metadata?.description || finding.extra?.message || finding.check_id || "Semgrep finding"

			return {
				id: `semgrep-${finding.check_id ?? "issue"}-${relativePath}-${line}-${index}`,
				severity: this.mapSeverity(finding.extra?.severity ?? metadata?.severity),
				type: finding.check_id ?? "semgrep",
				title,
				description: finding.extra?.message || metadata?.description || title,
				file: relativePath,
				line,
				column,
				cwe: this.normalizeCwe(metadata?.cwe),
				fixSuggestion: finding.extra?.fix?.text,
			}
		})
	}

	private mapSeverity(value?: string): SecuritySeverity {
		if (!value) return "medium"
		const normalized = value.toLowerCase()
		if (normalized.includes("critical")) return "critical"
		if (normalized.includes("high") || normalized.includes("error")) return "high"
		if (normalized.includes("low") || normalized.includes("info")) return "low"
		return "medium"
	}

	private normalizeCwe(value?: string[] | string): string | undefined {
		if (!value) return undefined
		if (Array.isArray(value)) {
			return value[0]
		}
		return value
	}
}
