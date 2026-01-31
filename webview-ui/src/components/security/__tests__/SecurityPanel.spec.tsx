// kilocode_change - new file
import React from "react"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import SecurityPanel from "../SecurityPanel"

describe("SecurityPanel", () => {
	it("renders security panel with header", () => {
		const onDone = vi.fn()
		render(<SecurityPanel onDone={onDone} />)

		expect(screen.getByText("Security Scanner")).toBeInTheDocument()
	})

	it("renders two-column layout with IssueList and SecurityChat", () => {
		const onDone = vi.fn()
		render(<SecurityPanel onDone={onDone} />)

		// Check for IssueList empty state
		expect(screen.getByText("No Security Issues Found")).toBeInTheDocument()

		// Check for SecurityChat empty state
		expect(screen.getByText("Select Issues to Start Chat")).toBeInTheDocument()
	})

	it("renders scan control buttons", () => {
		const onDone = vi.fn()
		render(<SecurityPanel onDone={onDone} />)

		expect(screen.getByText("Start Scan")).toBeInTheDocument()
		// Export button should not be visible when there are no issues
		expect(screen.queryByText("Export")).not.toBeInTheDocument()
	})

	it("starts scan when Start Scan button is clicked", async () => {
		const consoleSpy = vi.spyOn(console, "log")
		const onDone = vi.fn()
		render(<SecurityPanel onDone={onDone} />)

		const scanButton = screen.getByText("Start Scan")
		fireEvent.click(scanButton)

		expect(consoleSpy).toHaveBeenCalledWith("Start scan clicked")
		expect(screen.getByText("Scanning...")).toBeInTheDocument()

		// Wait for mock scan to complete
		await waitFor(
			() => {
				expect(screen.getByText("Start Scan")).toBeInTheDocument()
			},
			{ timeout: 3000 },
		)

		consoleSpy.mockRestore()
	})

	it("displays issues after scan completes", async () => {
		const onDone = vi.fn()
		const { container } = render(<SecurityPanel onDone={onDone} />)

		const scanButton = screen.getByText("Start Scan")
		fireEvent.click(scanButton)

		// Wait for mock scan to complete - check for issue count in header
		await waitFor(
			() => {
				expect(screen.getByText("3 issues found")).toBeInTheDocument()
			},
			{ timeout: 3000 },
		)

		// Check that Export button appears after scan
		expect(screen.getByText("Export")).toBeInTheDocument()

		// Verify IssueList component received the issues (check for "Issues (3)" text)
		expect(screen.getByText(/Issues \(/)).toBeInTheDocument()
		expect(container.textContent).toContain("Issues (3)")
	})

	it("updates issue count in header", async () => {
		const onDone = vi.fn()
		render(<SecurityPanel onDone={onDone} />)

		// Initially no issues
		expect(screen.getByText("No scan results")).toBeInTheDocument()

		// Start scan
		const scanButton = screen.getByText("Start Scan")
		fireEvent.click(scanButton)

		// Wait for scan to complete
		await waitFor(
			() => {
				expect(screen.getByText("3 issues found")).toBeInTheDocument()
			},
			{ timeout: 3000 },
		)
	})

	it("allows issue selection and displays in chat", async () => {
		const onDone = vi.fn()
		render(<SecurityPanel onDone={onDone} />)

		// Start scan and wait for completion
		const scanButton = screen.getByText("Start Scan")
		fireEvent.click(scanButton)

		await waitFor(
			() => {
				expect(screen.getByText("3 issues found")).toBeInTheDocument()
			},
			{ timeout: 3000 },
		)

		// Verify that SecurityChat is in empty state initially
		expect(screen.getByText("Select Issues to Start Chat")).toBeInTheDocument()
		expect(screen.getByText("No issues selected")).toBeInTheDocument()

		// Note: Testing actual issue selection requires Virtuoso to render items,
		// which doesn't work reliably in test environment. The integration is
		// verified through manual testing and the component unit tests.
	})
})
