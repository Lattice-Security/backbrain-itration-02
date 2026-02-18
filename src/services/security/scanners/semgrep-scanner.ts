// kilocode_change - new file
import * as path from "path"
import { promises as fs } from "fs"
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

		const config = this.selectConfig(files)
		const baseArgs = ["--config", config, "--json", "--quiet"]
		let result =
			config === "auto"
				? await this.runSemgrepWithFallback(baseArgs, files)
				: await this.runSemgrep(baseArgs, files)

		if (this.shouldFallbackToOfflineRules(result)) {
			const offlineConfigPath = await this.ensureOfflineRulesConfig()
			const offlineArgs = ["--config", offlineConfigPath, "--json", "--quiet"]
			result = await this.runSemgrep(offlineArgs, files)
		}

		if (result.exitCode !== 0 && result.exitCode !== 1) {
			const message = result.stderr?.trim() || result.stdout?.trim() || "Unknown semgrep error"
			throw new Error(`Semgrep failed (exit ${result.exitCode}): ${message}`)
		}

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

	private async runSemgrepWithFallback(baseArgs: string[], files: string[]) {
		const metricsOffArgs = [...baseArgs, "--metrics", "off", ...files]
		let result = await runCommand(this.binaryName, metricsOffArgs, {
			cwd: this.workspacePath,
			timeoutMs: 2 * 60_000,
		})

		if (this.shouldRetryWithMetrics(result)) {
			const metricsAutoArgs = [...baseArgs, "--metrics", "auto", ...files]
			result = await runCommand(this.binaryName, metricsAutoArgs, {
				cwd: this.workspacePath,
				timeoutMs: 2 * 60_000,
			})
		}

		return result
	}

	private async runSemgrep(baseArgs: string[], files: string[]) {
		const args = [...baseArgs, "--metrics", "off", ...files]
		return runCommand(this.binaryName, args, {
			cwd: this.workspacePath,
			timeoutMs: 2 * 60_000,
		})
	}

	private shouldRetryWithMetrics(result: { stderr: string; stdout: string; exitCode: number }): boolean {
		if (result.exitCode === 0 || result.exitCode === 1) {
			return false
		}

		const combined = `${result.stderr}\n${result.stdout}`.toLowerCase()
		return combined.includes("cannot create auto config") && combined.includes("metrics")
	}

	private selectConfig(files: string[]): string {
		const languages = new Set<string>()
		for (const file of files) {
			const ext = path.extname(file).toLowerCase()
			const language = this.mapExtensionToLanguage(ext)
			if (language) {
				languages.add(language)
			}
		}

		return languages.size > 1 ? "p/ci" : "auto"
	}

	private shouldFallbackToOfflineRules(result: { stderr: string; stdout: string; exitCode: number }): boolean {
		if (result.exitCode === 0 || result.exitCode === 1) {
			return false
		}

		const combined = `${result.stderr}\n${result.stdout}`.toLowerCase()
		return (
			combined.includes("max retries exceeded") ||
			combined.includes("failed to resolve") ||
			combined.includes("connectionerror") ||
			combined.includes("name or service not known") ||
			combined.includes("httpsconnectionpool")
		)
	}

	private async ensureOfflineRulesConfig(): Promise<string> {
		const rulesDir = path.join(this.workspacePath, ".backbrain", "security-scan")
		const rulesPath = path.join(rulesDir, "semgrep-offline-rules.yml")
		await fs.mkdir(rulesDir, { recursive: true })
		await fs.writeFile(rulesPath, this.getOfflineRulesConfig(), "utf8")
		return rulesPath
	}

	private getOfflineRulesConfig(): string {
		return [
			"rules:",
			"  - id: python-eval-user-input",
			"    languages: [python]",
			"    message: Avoid eval() on untrusted input.",
			"    severity: ERROR",
			"    pattern: eval($X)",
			"",
			"  - id: python-shell-true-subprocess",
			"    languages: [python]",
			"    message: Avoid shell=True with untrusted commands.",
			"    severity: WARNING",
			"    pattern-either:",
			"      - pattern: subprocess.check_output($CMD, shell=True, ...)",
			"      - pattern: subprocess.Popen($CMD, shell=True, ...)",
			"      - pattern: subprocess.run($CMD, shell=True, ...)",
			"",
			"  - id: python-md5-weak-hash",
			"    languages: [python]",
			"    message: md5 is weak for security-sensitive usage.",
			"    severity: WARNING",
			"    pattern: hashlib.md5(...)",
			"",
			"  - id: python-unsafe-pickle-loads",
			"    languages: [python]",
			"    message: pickle.loads on untrusted data is unsafe.",
			"    severity: ERROR",
			"    pattern: pickle.loads(...)",
			"",
			"  - id: python-unsafe-yaml-load",
			"    languages: [python]",
			"    message: Use safe YAML loaders for untrusted data.",
			"    severity: WARNING",
			"    pattern: yaml.load(...)",
			"",
			"  - id: javascript-eval",
			"    languages: [javascript, typescript]",
			"    message: Avoid eval() on untrusted input.",
			"    severity: ERROR",
			"    pattern: eval($X)",
			"",
			"  - id: javascript-command-exec",
			"    languages: [javascript, typescript]",
			"    message: child_process command execution is dangerous with untrusted input.",
			"    severity: WARNING",
			"    pattern-either:",
			"      - pattern: exec($CMD, ...)",
			"      - pattern: execSync($CMD, ...)",
			"",
			"  - id: javascript-md5-weak-hash",
			"    languages: [javascript, typescript]",
			"    message: md5 is weak for security-sensitive usage.",
			"    severity: WARNING",
			'    pattern: crypto.createHash("md5")',
			"",
		].join("\n")
	}

	private mapExtensionToLanguage(ext: string): string | undefined {
		switch (ext) {
			case ".js":
			case ".jsx":
			case ".ts":
			case ".tsx":
			case ".mjs":
			case ".cjs":
				return "javascript"
			case ".py":
				return "python"
			case ".go":
				return "go"
			case ".rs":
				return "rust"
			case ".java":
				return "java"
			case ".kt":
			case ".kts":
				return "kotlin"
			case ".scala":
				return "scala"
			case ".cs":
				return "csharp"
			case ".c":
			case ".cpp":
			case ".h":
			case ".hpp":
				return "c"
			case ".rb":
				return "ruby"
			case ".php":
				return "php"
			case ".swift":
				return "swift"
			default:
				return undefined
		}
	}
}
