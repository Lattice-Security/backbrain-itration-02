// kilocode_change - new file
import { spawn } from "child_process"
import * as os from "os"
import * as path from "path"
import { constants as fsConstants } from "fs"
import { access, stat } from "fs/promises"

export interface CommandResult {
	stdout: string
	stderr: string
	exitCode: number
}

export interface CommandOptions {
	cwd: string
	env?: NodeJS.ProcessEnv
	timeoutMs?: number
	extraPaths?: string[]
}

export interface ResolveCommandOptions {
	env?: NodeJS.ProcessEnv
	extraPaths?: string[]
}

export async function resolveCommandPath(
	command: string,
	options: ResolveCommandOptions = {},
): Promise<string | undefined> {
	const env = options.env ?? process.env
	const pathKey = process.platform === "win32" ? "Path" : "PATH"
	const pathValue = env[pathKey] ?? ""
	const pathEntries = pathValue.split(path.delimiter).filter(Boolean)
	const extraPaths = options.extraPaths ?? getDefaultExtraPaths()
	const searchPaths = dedupePaths([...pathEntries, ...extraPaths])

	const hasSeparator = command.includes(path.sep) || command.includes(path.posix.sep)
	const candidates = expandCommandCandidates(command, env)

	if (hasSeparator || path.isAbsolute(command)) {
		for (const candidate of candidates) {
			if (await isExecutableFile(candidate)) {
				return candidate
			}
		}
		return undefined
	}

	for (const dir of searchPaths) {
		for (const candidate of candidates) {
			const fullPath = path.join(dir, candidate)
			if (await isExecutableFile(fullPath)) {
				return fullPath
			}
		}
	}

	return undefined
}

export async function runCommand(command: string, args: string[], options: CommandOptions): Promise<CommandResult> {
	const resolvedCommand = await resolveCommandPath(command, {
		env: options.env,
		extraPaths: options.extraPaths,
	})
	if (!resolvedCommand) {
		const error = new Error(`Command not found: ${command}`) as NodeJS.ErrnoException
		error.code = "ENOENT"
		throw error
	}

	return new Promise((resolve, reject) => {
		const child = spawn(resolvedCommand, args, {
			cwd: options.cwd,
			env: { ...process.env, ...options.env },
			shell: false,
		})

		let stdout = ""
		let stderr = ""
		let settled = false

		const timeout = options.timeoutMs
			? setTimeout(() => {
					if (!settled) {
						child.kill("SIGTERM")
					}
				}, options.timeoutMs)
			: undefined

		child.stdout.on("data", (data) => {
			stdout += data.toString()
		})

		child.stderr.on("data", (data) => {
			stderr += data.toString()
		})

		child.on("error", (error) => {
			if (timeout) clearTimeout(timeout)
			settled = true
			reject(error)
		})

		child.on("close", (code) => {
			if (timeout) clearTimeout(timeout)
			settled = true
			resolve({
				stdout,
				stderr,
				exitCode: code ?? 0,
			})
		})
	})
}

export async function isCommandAvailable(command: string, args: string[] = ["--version"]): Promise<boolean> {
	try {
		const result = await runCommand(command, args, { cwd: process.cwd(), timeoutMs: 5000 })
		return result.exitCode === 0
	} catch (error) {
		if (error instanceof Error && "code" in error) {
			return false
		}
		return false
	}
}

function expandCommandCandidates(command: string, env: NodeJS.ProcessEnv): string[] {
	if (process.platform !== "win32") {
		return [command]
	}

	const ext = path.extname(command)
	if (ext) {
		return [command]
	}

	const pathExtValue = env.PATHEXT ?? ".EXE;.CMD;.BAT;.COM"
	const pathExts = pathExtValue
		.split(";")
		.map((value) => value.trim())
		.filter(Boolean)
	return pathExts.map((suffix) => `${command}${suffix.toLowerCase()}`)
}

async function isExecutableFile(filePath: string): Promise<boolean> {
	try {
		const mode = process.platform === "win32" ? fsConstants.F_OK : fsConstants.X_OK
		await access(filePath, mode)
		const fileStat = await stat(filePath)
		return fileStat.isFile()
	} catch (error) {
		return false
	}
}

function getDefaultExtraPaths(): string[] {
	const home = os.homedir()
	const extraPaths: string[] = []

	if (home) {
		extraPaths.push(
			path.join(home, "bin"),
			path.join(home, ".local", "bin"),
			path.join(home, ".cargo", "bin"),
			path.join(home, ".npm-global", "bin"),
			path.join(home, ".pnpm"),
			path.join(home, ".yarn", "bin"),
			path.join(home, ".asdf", "shims"),
			path.join(home, ".backbrain", "tools", "bin"),
		)

		if (process.platform === "win32") {
			extraPaths.push(
				path.join(home, "AppData", "Local", "Programs", "Python", "Scripts"),
				path.join(home, "AppData", "Local", "pipx", "bin"),
			)
		}
	}

	if (process.platform === "darwin") {
		extraPaths.push("/opt/homebrew/bin", "/usr/local/bin")
	}

	if (process.platform !== "win32") {
		extraPaths.push("/usr/local/bin", "/usr/local/sbin", "/usr/bin", "/usr/sbin", "/bin", "/sbin")
	}

	return dedupePaths(extraPaths)
}

function dedupePaths(values: string[]): string[] {
	const seen = new Set<string>()
	const result: string[] = []
	for (const value of values) {
		if (!value) continue
		const normalized = path.normalize(value)
		if (seen.has(normalized)) continue
		seen.add(normalized)
		result.push(normalized)
	}
	return result
}
