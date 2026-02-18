// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"

vi.mock("fs", () => ({
	promises: {
		mkdir: vi.fn(),
		readFile: vi.fn(),
		unlink: vi.fn(),
	},
}))

vi.mock("../scanners/command-utils", () => ({
	runCommand: vi.fn(),
	isCommandAvailable: vi.fn(),
}))

import { promises as fs } from "fs"
import { GitleaksScanner } from "../scanners/gitleaks-scanner"
import { runCommand, isCommandAvailable } from "../scanners/command-utils"

describe("GitleaksScanner", () => {
	const workspacePath = "/test/workspace"

	beforeEach(() => {
		vi.clearAllMocks()
	})

	it("reads findings from report file and cleans up", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(true)
		vi.mocked(runCommand).mockResolvedValue({
			stdout: "",
			stderr: "",
			exitCode: 1,
		})
		vi.mocked(fs.readFile).mockResolvedValue(
			JSON.stringify([
				{
					Description: "GitHub Personal Access Token",
					StartLine: 4,
					RuleID: "github-pat",
					File: "/test/workspace/src/file.env",
					Match: "ghp_123",
				},
			]),
		)

		const scanner = new GitleaksScanner(workspacePath)
		const results = await scanner.scan()

		expect(results).toHaveLength(1)
		expect(vi.mocked(runCommand)).toHaveBeenCalledTimes(1)

		const [, args] = vi.mocked(runCommand).mock.calls[0]
		const reportIndex = args.indexOf("--report-path")
		expect(reportIndex).toBeGreaterThan(-1)
		const reportPath = args[reportIndex + 1]

		expect(vi.mocked(fs.readFile)).toHaveBeenCalledWith(reportPath, "utf8")
		expect(vi.mocked(fs.unlink)).toHaveBeenCalledWith(reportPath)
	})

	it("falls back to stdout when report file cannot be read", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(true)
		vi.mocked(runCommand).mockResolvedValue({
			stdout: JSON.stringify([
				{
					Description: "GitHub Personal Access Token",
					StartLine: 4,
					RuleID: "github-pat",
					File: "/test/workspace/src/file.env",
					Match: "ghp_123",
				},
			]),
			stderr: "",
			exitCode: 1,
		})
		vi.mocked(fs.readFile).mockRejectedValue(new Error("missing"))

		const scanner = new GitleaksScanner(workspacePath)
		const results = await scanner.scan()

		expect(results).toHaveLength(1)
		expect(vi.mocked(runCommand)).toHaveBeenCalledTimes(1)
	})
})
