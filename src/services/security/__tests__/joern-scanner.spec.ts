// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { JoernScanner } from "../scanners/joern-scanner"
import { isCommandAvailable } from "../scanners/command-utils"

vi.mock("../scanners/command-utils", () => ({
	isCommandAvailable: vi.fn(),
}))

describe("JoernScanner", () => {
	const workspacePath = "/test/workspace"

	beforeEach(() => {
		vi.clearAllMocks()
	})

	it("returns empty results when joern is not available", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(false)

		const scanner = new JoernScanner(workspacePath)
		const results = await scanner.scan(["src/file.ts"])

		expect(results).toEqual([])
	})

	it("returns empty results when joern is available but no queries are configured", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(true)
		const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {})

		const scanner = new JoernScanner(workspacePath)
		const results = await scanner.scan(["src/file.ts"])

		expect(results).toEqual([])
		expect(warnSpy).toHaveBeenCalled()

		warnSpy.mockRestore()
	})
})
