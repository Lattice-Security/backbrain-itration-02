// kilocode_change - new file
import React from "react"
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react"
import SecurityPanel from "../SecurityPanel"

vi.mock("@/utils/vscode", () => ({
	vscode: {
		postMessage: vi.fn(),
	},
}))

vi.mock("../IssueList", () => ({
	default: function MockIssueList({ onIssueSelect }: { onIssueSelect: (issueIds: string[]) => void }) {
		return <button onClick={() => onIssueSelect(["issue-1"])}>Select Issue</button>
	},
}))

vi.mock("../SecurityChat", () => ({
	default: function MockSecurityChat({
		selectedIssues,
		onFixSelected,
		onExplain,
	}: {
		selectedIssues: Array<{ id: string }>
		onFixSelected?: () => void
		onExplain?: () => void
	}) {
		return (
			<div>
				<div>Selected Count: {selectedIssues.length}</div>
				<button onClick={onFixSelected}>Fix Selected</button>
				<button onClick={onExplain}>Explain</button>
			</div>
		)
	},
}))

describe("SecurityPanel action callbacks", () => {
	it("returns to the main chat when Fix Selected is triggered", async () => {
		const onDone = vi.fn()
		render(<SecurityPanel onDone={onDone} />)

		act(() => {
			window.postMessage(
				{
					type: "securityIssuesResponse",
					securityIssues: [
						{
							id: "issue-1",
							severity: "high",
							type: "XSS",
							title: "Stored XSS",
							description: "Unescaped user input rendered in HTML",
							file: "src/routes/profile.tsx",
							line: 12,
							cwe: "CWE-79",
						},
					],
				},
				"*",
			)
		})

		fireEvent.click(screen.getByText("Select Issue"))

		await waitFor(() => {
			expect(screen.getByText("Selected Count: 1")).toBeInTheDocument()
		})

		fireEvent.click(screen.getByText("Fix Selected"))

		expect(onDone).toHaveBeenCalledTimes(1)
	})

	it("returns to the main chat when Explain is triggered", async () => {
		const onDone = vi.fn()
		render(<SecurityPanel onDone={onDone} />)

		act(() => {
			window.postMessage(
				{
					type: "securityIssuesResponse",
					securityIssues: [
						{
							id: "issue-1",
							severity: "high",
							type: "XSS",
							title: "Stored XSS",
							description: "Unescaped user input rendered in HTML",
							file: "src/routes/profile.tsx",
							line: 12,
							cwe: "CWE-79",
						},
					],
				},
				"*",
			)
		})

		fireEvent.click(screen.getByText("Select Issue"))

		await waitFor(() => {
			expect(screen.getByText("Selected Count: 1")).toBeInTheDocument()
		})

		fireEvent.click(screen.getByText("Explain"))

		expect(onDone).toHaveBeenCalledTimes(1)
	})
})
