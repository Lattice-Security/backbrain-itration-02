// kilocode_change - new file
import { SecurityIssue } from "../types"
import { isCommandAvailable } from "./command-utils"

export class JoernScanner {
	private readonly binaryName = "joern"
	private readonly parseBinaryName = "joern-parse"

	constructor(private readonly workspacePath: string) {}

	async isAvailable(): Promise<boolean> {
		const [joernAvailable, parseAvailable] = await Promise.all([
			isCommandAvailable(this.binaryName, ["--version"]),
			isCommandAvailable(this.parseBinaryName, ["--version"]),
		])
		return joernAvailable || parseAvailable
	}

	async scan(files: string[]): Promise<SecurityIssue[]> {
		if (files.length === 0) {
			return []
		}

		const available = await this.isAvailable()
		if (!available) {
			return []
		}

		console.warn(
			`[JoernScanner] Joern is available for ${this.workspacePath}, but no default query set is configured. Skipping Joern scan.`,
		)
		return []
	}
}
