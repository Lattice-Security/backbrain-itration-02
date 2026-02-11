// kilocode_change - new file
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import * as path from "path"
import * as fs from "fs/promises"
import { StaticToolInstaller } from "../static-tool-installer"
import { runCommand, isCommandAvailable } from "../scanners/command-utils"

vi.mock("../scanners/command-utils", () => ({
	runCommand: vi.fn(),
	isCommandAvailable: vi.fn(),
}))

describe("StaticToolInstaller", () => {
	const workspacePath = process.cwd()
	const installDir = path.join(process.cwd(), ".tmp", "backbrain-tools")

	beforeEach(() => {
		vi.clearAllMocks()
	})

	afterEach(async () => {
		await fs.rm(installDir, { recursive: true, force: true })
	})

	it("returns already-installed results when tools are available", async () => {
		vi.mocked(isCommandAvailable).mockResolvedValue(true)

		const installer = new StaticToolInstaller({ workspacePath, installDir })
		const results = await installer.ensureTools()

		expect(results.length).toBeGreaterThan(0)
		expect(results.every((result) => result.method === "already" && result.available)).toBe(true)
		expect(vi.mocked(runCommand)).not.toHaveBeenCalled()
	})

	it("installs missing tools via package manager when available", async () => {
		const toolDefinition = {
			id: "semgrep",
			displayName: "Semgrep",
			binaryName: "semgrep",
			windowsBinaryName: "semgrep.exe",
			versionArgs: ["--version"],
			repo: "semgrep/semgrep",
			packageManagers: [{ manager: "brew", command: "brew", args: ["install", "semgrep"], system: true }],
			assetMatchers: { platform: { darwin: ["darwin"] }, arch: { x64: ["x64"] } },
		}

		const definitionsSpy = vi
			.spyOn(StaticToolInstaller.prototype as any, "getToolDefinitions")
			.mockReturnValue([toolDefinition])

		let semgrepAvailable = false
		vi.mocked(isCommandAvailable).mockImplementation(async (command: string) => {
			if (command === "semgrep") {
				return semgrepAvailable
			}
			if (command === "brew") {
				return true
			}
			return false
		})

		vi.mocked(runCommand).mockImplementation(async (command: string) => {
			if (command === "brew") {
				semgrepAvailable = true
			}
			return { stdout: "", stderr: "", exitCode: 0 }
		})

		const installer = new StaticToolInstaller({
			workspacePath,
			installDir,
			allowSystemPackageManagers: true,
			installJoern: true,
		})
		const results = await installer.ensureTools()

		expect(results).toHaveLength(1)
		expect(results[0].method).toBe("package-manager")
		expect(results[0].available).toBe(true)
		expect(vi.mocked(runCommand)).toHaveBeenCalled()

		definitionsSpy.mockRestore()
	})

	it("falls back to download when package managers are unavailable", async () => {
		const toolDefinition = {
			id: "semgrep",
			displayName: "Semgrep",
			binaryName: "semgrep",
			windowsBinaryName: "semgrep.exe",
			versionArgs: ["--version"],
			repo: "semgrep/semgrep",
			packageManagers: [{ manager: "brew", command: "brew", args: ["install", "semgrep"], system: true }],
			assetMatchers: { platform: { darwin: ["darwin"] }, arch: { x64: ["x64"] } },
		}

		const definitionsSpy = vi
			.spyOn(StaticToolInstaller.prototype as any, "getToolDefinitions")
			.mockReturnValue([toolDefinition])

		const downloadSpy = vi.spyOn(StaticToolInstaller.prototype as any, "installViaDownload").mockResolvedValue(true)

		vi.mocked(isCommandAvailable).mockResolvedValue(false)

		const installer = new StaticToolInstaller({
			workspacePath,
			installDir,
			allowSystemPackageManagers: true,
			installJoern: true,
		})
		const results = await installer.ensureTools()

		expect(results).toHaveLength(1)
		expect(results[0].method).toBe("download")
		expect(downloadSpy).toHaveBeenCalled()

		definitionsSpy.mockRestore()
		downloadSpy.mockRestore()
	})

	it("skips system package managers when disabled", async () => {
		const toolDefinition = {
			id: "semgrep",
			displayName: "Semgrep",
			binaryName: "semgrep",
			windowsBinaryName: "semgrep.exe",
			versionArgs: ["--version"],
			repo: "semgrep/semgrep",
			packageManagers: [{ manager: "brew", command: "brew", args: ["install", "semgrep"], system: true }],
			assetMatchers: { platform: { darwin: ["darwin"] }, arch: { x64: ["x64"] } },
		}

		const definitionsSpy = vi
			.spyOn(StaticToolInstaller.prototype as any, "getToolDefinitions")
			.mockReturnValue([toolDefinition])

		const downloadSpy = vi.spyOn(StaticToolInstaller.prototype as any, "installViaDownload").mockResolvedValue(true)

		vi.mocked(isCommandAvailable).mockImplementation(async (command: string) => {
			if (command === "brew") {
				return true
			}
			return false
		})

		const installer = new StaticToolInstaller({
			workspacePath,
			installDir,
			allowSystemPackageManagers: false,
			installJoern: true,
		})
		const results = await installer.ensureTools()

		expect(results).toHaveLength(1)
		expect(results[0].method).toBe("download")
		expect(downloadSpy).toHaveBeenCalled()
		expect(vi.mocked(runCommand)).not.toHaveBeenCalled()

		definitionsSpy.mockRestore()
		downloadSpy.mockRestore()
	})

	it("prefers supported archive formats when selecting assets", () => {
		const installer = new StaticToolInstaller({ workspacePath, installDir })
		const candidates = [
			{ name: "tool_1.0.0_linux_amd64.deb", browser_download_url: "https://example.com/tool.deb" },
			{ name: "tool_1.0.0_linux_amd64.tar.gz", browser_download_url: "https://example.com/tool.tar.gz" },
			{ name: "tool_1.0.0_linux_amd64.zip", browser_download_url: "https://example.com/tool.zip" },
		]

		const selected = (installer as any).pickPreferredArchive(candidates)

		expect(selected?.name).toBe("tool_1.0.0_linux_amd64.tar.gz")
	})

	it("forwards progress values to the onProgress callback", () => {
		const onProgress = vi.fn()
		const installer = new StaticToolInstaller({ workspacePath, installDir, onProgress })

		;(installer as any).reportProgress("Downloading security tools...", 42)

		expect(onProgress).toHaveBeenCalledWith("Downloading security tools...", 42)
	})
})
