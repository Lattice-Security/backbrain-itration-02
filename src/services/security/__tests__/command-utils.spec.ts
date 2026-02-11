// kilocode_change - new file
import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { mkdtemp, writeFile, chmod, rm } from "fs/promises"
import * as path from "path"
import * as os from "os"
import { resolveCommandPath, runCommand } from "../scanners/command-utils"

const isWindows = process.platform === "win32"

async function createFakeCommand(dir: string, name: string): Promise<string> {
	if (isWindows) {
		const filePath = path.join(dir, `${name}.cmd`)
		await writeFile(filePath, "@echo off\r\necho ok\r\n")
		return filePath
	}

	const filePath = path.join(dir, name)
	await writeFile(filePath, "#!/bin/sh\necho ok\n")
	await chmod(filePath, 0o755)
	return filePath
}

function buildEnvWithEmptyPath(): NodeJS.ProcessEnv {
	const env = { ...process.env }
	const pathKey = process.platform === "win32" ? "Path" : "PATH"
	env[pathKey] = ""
	return env
}

describe("command-utils", () => {
	let tempDir = ""

	beforeEach(async () => {
		tempDir = await mkdtemp(path.join(os.tmpdir(), "kilocode-cmd-utils-"))
	})

	afterEach(async () => {
		if (tempDir) {
			await rm(tempDir, { recursive: true, force: true })
		}
	})

	it("resolves commands from extraPaths", async () => {
		const commandName = "fakecmd"
		const commandPath = await createFakeCommand(tempDir, commandName)
		const env = buildEnvWithEmptyPath()

		const resolved = await resolveCommandPath(commandName, { env, extraPaths: [tempDir] })

		expect(resolved).toBe(commandPath)
	})

	it("returns undefined when command is missing", async () => {
		const env = buildEnvWithEmptyPath()

		const resolved = await resolveCommandPath("definitely-not-a-command", { env, extraPaths: [tempDir] })

		expect(resolved).toBeUndefined()
	})

	it("runCommand executes commands found in extraPaths", async () => {
		const commandName = "fakecmd"
		await createFakeCommand(tempDir, commandName)
		const env = buildEnvWithEmptyPath()

		const result = await runCommand(commandName, [], { cwd: tempDir, env, extraPaths: [tempDir] })

		expect(result.exitCode).toBe(0)
		expect(result.stdout.trim()).toBe("ok")
	})
})
