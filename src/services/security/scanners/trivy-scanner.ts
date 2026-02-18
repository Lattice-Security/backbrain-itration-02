// kilocode_change - new file
import * as path from "path"
import { SecurityIssue, SecuritySeverity } from "../types"
import { runCommand, isCommandAvailable } from "./command-utils"

interface TrivyVulnerability {
	VulnerabilityID?: string
	Title?: string
	Description?: string
	Severity?: string
	PkgName?: string
	InstalledVersion?: string
	FixedVersion?: string
	CWEIDs?: string[]
	PrimaryURL?: string
}

interface TrivyMisconfiguration {
	ID?: string
	Title?: string
	Description?: string
	Severity?: string
	PrimaryURL?: string
	Type?: string
	Message?: string
	CauseMetadata?: {
		Resource?: string
		StartLine?: number
		EndLine?: number
	}
}

interface TrivySecret {
	RuleID?: string
	Title?: string
	Severity?: string
	Match?: string
	StartLine?: number
	EndLine?: number
}

interface TrivyResult {
	Target?: string
	Vulnerabilities?: TrivyVulnerability[]
	Misconfigurations?: TrivyMisconfiguration[]
	Secrets?: TrivySecret[]
}

interface TrivyJsonOutput {
	Results?: TrivyResult[]
}

export class TrivyScanner {
	private readonly binaryName = "trivy"

	constructor(private readonly workspacePath: string) {}

	async isAvailable(): Promise<boolean> {
		return isCommandAvailable(this.binaryName, ["--version"])
	}

	async scan(): Promise<SecurityIssue[]> {
		const available = await this.isAvailable()
		if (!available) {
			return []
		}

		const result = await this.runTrivy()

		if (result.exitCode !== 0) {
			const message = result.stderr?.trim() || result.stdout?.trim() || "Unknown trivy error"
			throw new Error(`Trivy failed (exit ${result.exitCode}): ${message}`)
		}

		if (!result.stdout.trim()) {
			return []
		}

		let parsed: TrivyJsonOutput
		try {
			parsed = JSON.parse(result.stdout) as TrivyJsonOutput
		} catch (error) {
			return []
		}

		const issues: SecurityIssue[] = []

		for (const entry of parsed.Results ?? []) {
			const targetPath = entry.Target ? this.normalizePath(entry.Target) : "unknown"

			for (const vuln of entry.Vulnerabilities ?? []) {
				issues.push({
					id: `trivy-${vuln.VulnerabilityID ?? "vuln"}-${targetPath}-${vuln.PkgName ?? "pkg"}`,
					severity: this.mapSeverity(vuln.Severity),
					type: vuln.VulnerabilityID ?? "dependency-vulnerability",
					title: vuln.Title || vuln.VulnerabilityID || "Dependency vulnerability",
					description: vuln.Description || vuln.PrimaryURL || "Trivy detected a dependency vulnerability.",
					file: targetPath,
					line: 1,
					cwe: vuln.CWEIDs?.[0],
					fixSuggestion: vuln.FixedVersion
						? `Update ${vuln.PkgName} to version ${vuln.FixedVersion}.`
						: undefined,
				})
			}

			for (const misconfig of entry.Misconfigurations ?? []) {
				const resourcePath = misconfig.CauseMetadata?.Resource
					? this.normalizePath(misconfig.CauseMetadata.Resource)
					: targetPath
				issues.push({
					id: `trivy-misconfig-${misconfig.ID ?? "config"}-${resourcePath}`,
					severity: this.mapSeverity(misconfig.Severity),
					type: misconfig.Type ?? "misconfiguration",
					title: misconfig.Title || misconfig.ID || "Configuration issue",
					description: misconfig.Description || misconfig.Message || "Trivy detected a configuration issue.",
					file: resourcePath,
					line: misconfig.CauseMetadata?.StartLine ?? 1,
					fixSuggestion: misconfig.PrimaryURL,
				})
			}

			for (const secret of entry.Secrets ?? []) {
				issues.push({
					id: `trivy-secret-${secret.RuleID ?? "secret"}-${targetPath}`,
					severity: this.mapSeverity(secret.Severity ?? "critical"),
					type: secret.RuleID ?? "secret",
					title: secret.Title || "Secret detected",
					description: secret.Match || "Trivy detected a potential secret.",
					file: targetPath,
					line: secret.StartLine ?? 1,
				})
			}
		}

		return issues
	}

	private async runTrivy() {
		const commonArgs = ["fs", "--format", "json", "--quiet"]
		const preferredArgs = [...commonArgs, "--scanners", "vuln,misconfig,secret", this.workspacePath]
		let result = await runCommand(this.binaryName, preferredArgs, {
			cwd: this.workspacePath,
			timeoutMs: 5 * 60_000,
		})

		if (this.shouldRetryWithoutScannersFlag(result)) {
			const fallbackArgs = [...commonArgs, this.workspacePath]
			result = await runCommand(this.binaryName, fallbackArgs, {
				cwd: this.workspacePath,
				timeoutMs: 5 * 60_000,
			})
		}

		return result
	}

	private shouldRetryWithoutScannersFlag(result: { stderr: string; stdout: string; exitCode: number }): boolean {
		if (result.exitCode === 0) {
			return false
		}

		const combined = `${result.stderr}\n${result.stdout}`.toLowerCase()
		return combined.includes("unknown flag") && combined.includes("--scanners")
	}

	private mapSeverity(value?: string): SecuritySeverity {
		if (!value) return "medium"
		const normalized = value.toLowerCase()
		if (normalized.includes("critical")) return "critical"
		if (normalized.includes("high")) return "high"
		if (normalized.includes("low") || normalized.includes("info")) return "low"
		return "medium"
	}

	private normalizePath(rawPath: string): string {
		if (path.isAbsolute(rawPath)) {
			return path.relative(this.workspacePath, rawPath)
		}
		return rawPath
	}
}
