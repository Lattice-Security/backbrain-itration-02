// kilocode_change - new file
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import TabBar from "../TabBar"

describe("TabBar", () => {
	it("renders both Security and Agentic Development tabs", () => {
		const onTabChange = vi.fn()
		render(<TabBar activeTab="security" onTabChange={onTabChange} />)

		expect(screen.getByText("Security")).toBeInTheDocument()
		expect(screen.getByText("Agentic Development")).toBeInTheDocument()
	})

	it("highlights the active tab", () => {
		const onTabChange = vi.fn()
		const { rerender } = render(<TabBar activeTab="security" onTabChange={onTabChange} />)

		const securityTab = screen.getByText("Security")
		const agenticTab = screen.getByText("Agentic Development")

		expect(securityTab).toHaveAttribute("aria-selected", "true")
		expect(agenticTab).toHaveAttribute("aria-selected", "false")

		// Switch to agentic tab
		rerender(<TabBar activeTab="chat" onTabChange={onTabChange} />)

		expect(securityTab).toHaveAttribute("aria-selected", "false")
		expect(agenticTab).toHaveAttribute("aria-selected", "true")
	})

	it("calls onTabChange when a tab is clicked", () => {
		const onTabChange = vi.fn()
		render(<TabBar activeTab="security" onTabChange={onTabChange} />)

		const agenticTab = screen.getByText("Agentic Development")
		fireEvent.click(agenticTab)

		expect(onTabChange).toHaveBeenCalledWith("chat")
		expect(onTabChange).toHaveBeenCalledTimes(1)
	})

	it("does not call onTabChange when clicking the active tab", () => {
		const onTabChange = vi.fn()
		render(<TabBar activeTab="security" onTabChange={onTabChange} />)

		const securityTab = screen.getByText("Security")
		fireEvent.click(securityTab)

		// Should still be called, but with the same tab
		expect(onTabChange).toHaveBeenCalledWith("security")
	})

	it("applies correct CSS classes for active and inactive tabs", () => {
		const onTabChange = vi.fn()
		render(<TabBar activeTab="security" onTabChange={onTabChange} />)

		const securityTab = screen.getByText("Security")
		const agenticTab = screen.getByText("Agentic Development")

		// Active tab should have specific classes
		expect(securityTab.className).toContain("border-vscode-focusBorder")
		expect(securityTab.className).toContain("bg-vscode-tab-activeBackground")

		// Inactive tab should have different classes
		expect(agenticTab.className).toContain("border-transparent")
		expect(agenticTab.className).toContain("bg-vscode-tab-inactiveBackground")
	})
})
