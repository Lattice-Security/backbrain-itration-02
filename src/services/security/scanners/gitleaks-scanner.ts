// kilocode_change - new file
import * as path from "path"
import { promises as fs } from "fs"
import { SecurityIssue } from "../types"
import { runCommand, isCommandAvailable } from "./command-utils"

interface GitleaksFinding {
	Description?: string
	StartLine?: number
	EndLine?: number
	RuleID?: string
	File?: string
	Match?: string
}

export class GitleaksScanner {
	private readonly binaryName = "gitleaks"

	constructor(private readonly workspacePath: string) {}

	async isAvailable(): Promise<boolean> {
		return isCommandAvailable(this.binaryName, ["version"])
	}

	async scan(): Promise<SecurityIssue[]> {
		const available = await this.isAvailable()
		if (!available) {
			return []
		}

		const reportPath = await this.createReportPath()
		const args = [
			"detect",
			"--no-git",
			"--source",
			this.workspacePath,
			"--report-format",
			"json",
			"--report-path",
			reportPath,
		]
		const result = await runCommand(this.binaryName, args, {
			cwd: this.workspacePath,
			timeoutMs: 2 * 60_000,
		})

		if (result.exitCode !== 0 && result.exitCode !== 1) {
			const message = result.stderr?.trim() || result.stdout?.trim() || "Unknown gitleaks error"
			throw new Error(`Gitleaks failed (exit ${result.exitCode}): ${message}`)
		}

		const reportOutput = await this.readReport(reportPath)
		const output = reportOutput || result.stdout.trim()

		if (!output) {
			return []
		}

		let findings: GitleaksFinding[]
		try {
			findings = JSON.parse(output) as GitleaksFinding[]
		} catch (error) {
			return []
		}

		return findings.map((finding, index) => {
			const filePath = finding.File
				? path.isAbsolute(finding.File)
					? path.relative(this.workspacePath, finding.File)
					: finding.File
				: "unknown"
			const line = finding.StartLine ?? 1
			const title = finding.Description || "Secret detected"
			return {
				id: `gitleaks-${finding.RuleID ?? "secret"}-${filePath}-${line}-${index}`,
				severity: "critical",
				type: finding.RuleID ?? "secret",
				title,
				description: finding.Description || finding.Match || title,
				file: filePath,
				line,
				column: undefined,
				cwe: "CWE-798",
				fixSuggestion: "Remove the secret from code and rotate the credential immediately.",
			}
		})
	}

	private async createReportPath(): Promise<string> {
		const reportDir = path.join(this.workspacePath, ".backbrain", "security-scan")
		await fs.mkdir(reportDir, { recursive: true })
		const fileName = `gitleaks-report-${Date.now()}-${Math.random().toString(16).slice(2)}.json`
		return path.join(reportDir, fileName)
	}

	private async readReport(reportPath: string): Promise<string> {
		try {
			const content = await fs.readFile(reportPath, "utf8")
			return content.trim()
		} catch (error) {
			return ""
		} finally {
			try {
				await fs.unlink(reportPath)
			} catch (error) {
				// Ignore cleanup errors
			}
		}
	}
}
