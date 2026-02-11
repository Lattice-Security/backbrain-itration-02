// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { SemgrepScanner } from "../scanners/semgrep-scanner"
import { runCommand, isCommandAvailable } from "../scanners/command-utils"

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
})
