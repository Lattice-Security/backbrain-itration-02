// kilocode_change - new file
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import SecurityChat from "../SecurityChat"
import type { SecurityIssue } from "../IssueList"
import { vscode } from "@src/utils/vscode"

// Mock vscode API
vi.mock("@src/utils/vscode", () => ({
	vscode: {
		postMessage: vi.fn(),
	},
}))

describe("SecurityChat", () => {
	const mockIssues: SecurityIssue[] = [
		{
			id: "1",
			severity: "critical",
			type: "SQL Injection",
			title: "SQL Injection in user query",
			description: "User input is directly concatenated into SQL query",
			file: "src/services/user-service.ts",
			line: 45,
			column: 12,
			cwe: "CWE-89",
		},
		{
			id: "2",
			severity: "high",
			type: "XSS",
			title: "Cross-Site Scripting vulnerability",
			description: "Unescaped user input rendered in HTML",
			file: "src/components/UserProfile.tsx",
			line: 78,
		},
	]

	beforeEach(() => {
		vi.clearAllMocks()
	})

	describe("Empty State", () => {
		it("should render empty state when no issues selected", () => {
			render(<SecurityChat selectedIssues={[]} />)

			expect(screen.getByText("Select Issues to Start Chat")).toBeInTheDocument()
			expect(screen.getByText(/Select one or more security issues from the list/i)).toBeInTheDocument()
		})

		it("should not show action buttons when no issues selected", () => {
			render(<SecurityChat selectedIssues={[]} />)

			expect(screen.queryByText("Fix Selected")).not.toBeInTheDocument()
			expect(screen.queryByText("Explain")).not.toBeInTheDocument()
			expect(screen.queryByText("Export")).not.toBeInTheDocument()
		})

		it("should not show chat input when no issues selected", () => {
			render(<SecurityChat selectedIssues={[]} />)

			expect(screen.queryByPlaceholderText(/Ask about the selected security issues/i)).not.toBeInTheDocument()
		})
	})

	describe("With Selected Issues", () => {
		it("should display single issue title in summary", () => {
			render(<SecurityChat selectedIssues={[mockIssues[0]]} />)

			// The title appears in both the header and the selected issues list
			const titles = screen.getAllByText("SQL Injection in user query")
			expect(titles.length).toBeGreaterThan(0)
		})

		it("should display count when multiple issues selected", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			expect(screen.getByText("2 issues selected")).toBeInTheDocument()
		})

		it("should show action buttons when issues selected", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			expect(screen.getByText("Fix Selected")).toBeInTheDocument()
			expect(screen.getByText("Explain")).toBeInTheDocument()
			expect(screen.getByText("Export")).toBeInTheDocument()
		})

		it("should show clear selection button when issues selected", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			const clearButton = screen.getByTitle("Clear selection")
			expect(clearButton).toBeInTheDocument()
		})

		it("should display selected issues context card", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			expect(screen.getByText("Selected Issues:")).toBeInTheDocument()
			expect(screen.getByText(/SQL Injection in user query/)).toBeInTheDocument()
			expect(screen.getByText(/Cross-Site Scripting vulnerability/)).toBeInTheDocument()
		})

		it("should show chat input when issues selected", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			expect(screen.getByPlaceholderText(/Ask about the selected security issues/i)).toBeInTheDocument()
		})
	})

	describe("User Interactions", () => {
		it("should call onClearSelection when clear button clicked", () => {
			const onClearSelection = vi.fn()
			render(<SecurityChat selectedIssues={mockIssues} onClearSelection={onClearSelection} />)

			const clearButton = screen.getByTitle("Clear selection")
			fireEvent.click(clearButton)

			expect(onClearSelection).toHaveBeenCalledTimes(1)
		})

		it("should call onFixSelected when Fix Selected button clicked", () => {
			const onFixSelected = vi.fn()
			render(<SecurityChat selectedIssues={mockIssues} onFixSelected={onFixSelected} />)

			const fixButton = screen.getByText("Fix Selected")
			fireEvent.click(fixButton)

			expect(onFixSelected).toHaveBeenCalledTimes(1)
			expect(vscode.postMessage).toHaveBeenCalledWith({
				type: "newTask",
				text: expect.stringContaining("I need help fixing the following security issues"),
			})
			expect(vscode.postMessage).toHaveBeenCalledWith({
				type: "newTask",
				text: expect.stringContaining("SQL Injection in user query"),
			})
		})

		it("should call onExplain when Explain button clicked", () => {
			const onExplain = vi.fn()
			render(<SecurityChat selectedIssues={mockIssues} onExplain={onExplain} />)

			const explainButton = screen.getByText("Explain")
			fireEvent.click(explainButton)

			expect(onExplain).toHaveBeenCalledTimes(1)
			expect(vscode.postMessage).toHaveBeenCalledWith({
				type: "newTask",
				text: expect.stringContaining("Please explain the following security issues in detail"),
			})
		})

		it("should call onExport when Export button clicked", () => {
			const onExport = vi.fn()
			render(<SecurityChat selectedIssues={mockIssues} onExport={onExport} />)

			const exportButton = screen.getByText("Export")
			fireEvent.click(exportButton)

			expect(onExport).toHaveBeenCalledTimes(1)
			expect(vscode.postMessage).toHaveBeenCalledWith({
				type: "exportSecurityIssues",
				issueIds: ["1", "2"],
				exportFormat: "kilocode-cli",
			})
		})

		it("should update chat input value when typing", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			const input = screen.getByPlaceholderText(/Ask about the selected security issues/i) as HTMLTextAreaElement
			fireEvent.change(input, { target: { value: "How do I fix this?" } })

			expect(input.value).toBe("How do I fix this?")
		})

		it("should clear input after sending message", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			const input = screen.getByPlaceholderText(/Ask about the selected security issues/i) as HTMLTextAreaElement
			const sendButton = screen.getByText("Send")

			fireEvent.change(input, { target: { value: "How do I fix this?" } })
			fireEvent.click(sendButton)

			expect(input.value).toBe("")
		})

		it("should send message when Enter key pressed", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			const input = screen.getByPlaceholderText(/Ask about the selected security issues/i)
			fireEvent.change(input, { target: { value: "How do I fix this?" } })
			fireEvent.keyDown(input, { key: "Enter", shiftKey: false })

			expect(vscode.postMessage).toHaveBeenCalledWith({
				type: "newTask",
				text: expect.stringContaining("How do I fix this?"),
			})
			expect(vscode.postMessage).toHaveBeenCalledWith({
				type: "newTask",
				text: expect.stringContaining("Security Context:"),
			})
		})

		it("should not send message when Shift+Enter pressed", () => {
			const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {})
			render(<SecurityChat selectedIssues={mockIssues} />)

			const input = screen.getByPlaceholderText(/Ask about the selected security issues/i) as HTMLTextAreaElement
			fireEvent.change(input, { target: { value: "How do I fix this?" } })
			fireEvent.keyDown(input, { key: "Enter", shiftKey: true })

			expect(consoleSpy).not.toHaveBeenCalled()
			expect(input.value).toBe("How do I fix this?")

			consoleSpy.mockRestore()
		})

		it("should disable send button when input is empty", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			const sendButton = screen.getByText("Send") as HTMLButtonElement
			expect(sendButton.disabled).toBe(true)
		})

		it("should enable send button when input has text", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			const input = screen.getByPlaceholderText(/Ask about the selected security issues/i)
			const sendButton = screen.getByText("Send") as HTMLButtonElement

			fireEvent.change(input, { target: { value: "How do I fix this?" } })

			expect(sendButton.disabled).toBe(false)
		})
	})

	describe("Context Building", () => {
		it("should include selected issues in chat context", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			const input = screen.getByPlaceholderText(/Ask about the selected security issues/i)
			const sendButton = screen.getByText("Send")

			fireEvent.change(input, { target: { value: "Test message" } })
			fireEvent.click(sendButton)

			expect(vscode.postMessage).toHaveBeenCalledWith({
				type: "newTask",
				text: expect.stringContaining("Test message"),
			})
			expect(vscode.postMessage).toHaveBeenCalledWith({
				type: "newTask",
				text: expect.stringContaining("SQL Injection in user query"),
			})
		})

		it("should send newTask message with formatted prompt", () => {
			const productProfile = {
				framework: "nextjs",
				language: "typescript",
				auth: "jwt",
				database: "postgres",
				features: ["api", "websocket"],
			}

			render(<SecurityChat selectedIssues={mockIssues} productProfile={productProfile} />)

			const input = screen.getByPlaceholderText(/Ask about the selected security issues/i)
			const sendButton = screen.getByText("Send")

			fireEvent.change(input, { target: { value: "Test message" } })
			fireEvent.click(sendButton)

			expect(vscode.postMessage).toHaveBeenCalledWith({
				type: "newTask",
				text: expect.stringContaining("Security Context:"),
			})
		})
	})

	describe("Issue Display", () => {
		it("should display severity badges for each issue", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			expect(screen.getByText("[CRITICAL]")).toBeInTheDocument()
			expect(screen.getByText("[HIGH]")).toBeInTheDocument()
		})

		it("should display file locations for each issue", () => {
			render(<SecurityChat selectedIssues={mockIssues} />)

			expect(screen.getByText(/src\/services\/user-service\.ts:45/)).toBeInTheDocument()
			expect(screen.getByText(/src\/components\/UserProfile\.tsx:78/)).toBeInTheDocument()
		})
	})
})
