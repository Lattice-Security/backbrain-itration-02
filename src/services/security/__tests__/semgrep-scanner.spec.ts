// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { SemgrepScanner } from "../scanners/semgrep-scanner"
import { runCommand, isCommandAvailable } from "../scanners/command-utils"
import { promises as fs } from "fs"

vi.mock("fs", () => ({
	promises: {
		mkdir: vi.fn(),
		writeFile: vi.fn(),
	},
}))

vi.mock("../scanners/command-utils", () => ({
	runCommand: vi.fn(),
	isCommandAvailable: vi.fn(),
}))

describe("SemgrepScanner", () => {
	const workspacePath = "/test/workspace"

	beforeEach(() => {
		vi.clearAllMocks()
	})

	it("parses semgrep JSON output into security issues", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(true)
		vi.mocked(runCommand).mockResolvedValue({
			stdout: JSON.stringify({
				results: [
					{
						check_id: "test.rule",
						path: "src/file.ts",
						start: { line: 5, col: 3 },
						extra: {
							message: "Issue detected",
							metadata: { severity: "HIGH", cwe: ["CWE-79"] },
						},
					},
				],
			}),
			stderr: "",
			exitCode: 0,
		})

		const scanner = new SemgrepScanner(workspacePath)
		const results = await scanner.scan(["src/file.ts"])

		expect(results).toHaveLength(1)
		expect(results[0].type).toBe("test.rule")
		expect(results[0].severity).toBe("high")
		expect(results[0].file).toBe("src/file.ts")
		expect(results[0].line).toBe(5)
		expect(results[0].cwe).toBe("CWE-79")
	})

	it("returns empty results when semgrep is not available", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(false)

		const scanner = new SemgrepScanner(workspacePath)
		const results = await scanner.scan(["src/file.ts"])

		expect(results).toEqual([])
	})

	it("retries with metrics enabled when auto config requires it", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(true)
		vi.mocked(runCommand)
			.mockResolvedValueOnce({
				stdout: "",
				stderr: "Cannot create auto config when metrics are off",
				exitCode: 2,
			})
			.mockResolvedValueOnce({
				stdout: JSON.stringify({
					results: [
						{
							check_id: "test.rule",
							path: "src/file.ts",
							start: { line: 5, col: 3 },
							extra: {
								message: "Issue detected",
								metadata: { severity: "HIGH", cwe: ["CWE-79"] },
							},
						},
					],
				}),
				stderr: "",
				exitCode: 0,
			})

		const scanner = new SemgrepScanner(workspacePath)
		const results = await scanner.scan(["src/file.ts"])

		expect(results).toHaveLength(1)
		expect(vi.mocked(runCommand)).toHaveBeenCalledTimes(2)
	})

	it("uses p/ci config when multiple languages are detected", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(true)
		vi.mocked(runCommand).mockResolvedValue({
			stdout: JSON.stringify({ results: [] }),
			stderr: "",
			exitCode: 0,
		})

		const scanner = new SemgrepScanner(workspacePath)
		await scanner.scan(["src/file.ts", "scripts/tool.py"])

		expect(vi.mocked(runCommand)).toHaveBeenCalledTimes(1)
		const [, args] = vi.mocked(runCommand).mock.calls[0]
		expect(args).toContain("--config")
		expect(args).toContain("p/ci")
		expect(args).toContain("--metrics")
		expect(args).toContain("off")
	})

	it("falls back to local offline rules when registry config cannot be downloaded", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(true)
		vi.mocked(runCommand)
			.mockResolvedValueOnce({
				stdout: "",
				stderr: "HTTPSConnectionPool failed to resolve semgrep.dev",
				exitCode: 2,
			})
			.mockResolvedValueOnce({
				stdout: JSON.stringify({
					results: [
						{
							check_id: "python-eval-user-input",
							path: "security-test-fixtures/semgrep_more_targets.py",
							start: { line: 1, col: 1 },
							extra: {
								message: "Avoid eval() on untrusted input.",
								metadata: { severity: "ERROR", cwe: ["CWE-95"] },
							},
						},
					],
				}),
				stderr: "",
				exitCode: 0,
			})

		const scanner = new SemgrepScanner(workspacePath)
		const results = await scanner.scan(["security-test-fixtures/semgrep_more_targets.py"])

		expect(results).toHaveLength(1)
		expect(vi.mocked(runCommand)).toHaveBeenCalledTimes(2)
		expect(vi.mocked(fs.mkdir)).toHaveBeenCalledTimes(1)
		expect(vi.mocked(fs.writeFile)).toHaveBeenCalledTimes(1)
		const [, fallbackArgs] = vi.mocked(runCommand).mock.calls[1]
		expect(fallbackArgs).toContain("--config")
		expect(fallbackArgs.some((arg) => arg.includes("semgrep-offline-rules.yml"))).toBe(true)
	})
})
