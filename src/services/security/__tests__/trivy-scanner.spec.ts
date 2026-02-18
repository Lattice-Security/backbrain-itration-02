// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { TrivyScanner } from "../scanners/trivy-scanner"
import { runCommand, isCommandAvailable } from "../scanners/command-utils"

vi.mock("../scanners/command-utils", () => ({
	runCommand: vi.fn(),
	isCommandAvailable: vi.fn(),
}))

describe("TrivyScanner", () => {
	const workspacePath = "/test/workspace"

	beforeEach(() => {
		vi.clearAllMocks()
	})

	it("parses trivy JSON output into security issues", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(true)
		vi.mocked(runCommand).mockResolvedValue({
			stdout: JSON.stringify({
				Results: [
					{
						Target: "package-lock.json",
						Vulnerabilities: [
							{
								VulnerabilityID: "CVE-2024-0001",
								Title: "Test vuln",
								Severity: "HIGH",
								PkgName: "left-pad",
								FixedVersion: "1.2.3",
							},
						],
						Misconfigurations: [
							{
								ID: "CFG-001",
								Title: "Bad config",
								Severity: "LOW",
								CauseMetadata: { Resource: "config.yml", StartLine: 3 },
							},
						],
						Secrets: [
							{
								RuleID: "secret-rule",
								Title: "Secret detected",
								Severity: "CRITICAL",
								StartLine: 7,
							},
						],
					},
				],
			}),
			stderr: "",
			exitCode: 0,
		})

		const scanner = new TrivyScanner(workspacePath)
		const results = await scanner.scan()

		expect(results.length).toBeGreaterThan(0)
		expect(results.some((issue) => issue.type === "CVE-2024-0001")).toBe(true)
		expect(results.some((issue) => issue.id.includes("CFG-001"))).toBe(true)
		expect(results.some((issue) => issue.type === "secret-rule")).toBe(true)
		const [, args] = vi.mocked(runCommand).mock.calls[0]
		expect(args).toContain("--scanners")
		expect(args).toContain("vuln,misconfig,secret")
	})

	it("retries without --scanners when trivy does not support the flag", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(true)
		vi.mocked(runCommand)
			.mockResolvedValueOnce({
				stdout: "",
				stderr: "unknown flag: --scanners",
				exitCode: 1,
			})
			.mockResolvedValueOnce({
				stdout: JSON.stringify({ Results: [] }),
				stderr: "",
				exitCode: 0,
			})

		const scanner = new TrivyScanner(workspacePath)
		await scanner.scan()

		expect(vi.mocked(runCommand)).toHaveBeenCalledTimes(2)
		const [, firstArgs] = vi.mocked(runCommand).mock.calls[0]
		const [, secondArgs] = vi.mocked(runCommand).mock.calls[1]
		expect(firstArgs).toContain("--scanners")
		expect(secondArgs).not.toContain("--scanners")
	})
})
