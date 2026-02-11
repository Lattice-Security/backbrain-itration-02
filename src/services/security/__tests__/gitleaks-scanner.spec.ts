// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { GitleaksScanner } from "../scanners/gitleaks-scanner"
import { runCommand, isCommandAvailable } from "../scanners/command-utils"

vi.mock("../scanners/command-utils", () => ({
	runCommand: vi.fn(),
	isCommandAvailable: vi.fn(),
}))

describe("GitleaksScanner", () => {
	const workspacePath = "/test/workspace"

	beforeEach(() => {
		vi.clearAllMocks()
	})

	it("parses gitleaks JSON output into security issues", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(true)
		vi.mocked(runCommand).mockResolvedValue({
			stdout: JSON.stringify([
				{
					Description: "Found secret",
					StartLine: 12,
					RuleID: "test-secret",
					File: "/test/workspace/src/config.ts",
				},
			]),
			stderr: "",
			exitCode: 1,
		})

		const scanner = new GitleaksScanner(workspacePath)
		const results = await scanner.scan()

		expect(results).toHaveLength(1)
		expect(results[0].type).toBe("test-secret")
		expect(results[0].severity).toBe("critical")
		expect(results[0].file).toBe("src/config.ts")
		expect(results[0].line).toBe(12)
	})
})
