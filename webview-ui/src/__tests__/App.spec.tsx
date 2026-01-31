// npx vitest run src/__tests__/App.spec.tsx

import React from "react"
import { render, screen, act, cleanup } from "@/utils/test-utils"

import AppWithProviders from "../App"

vi.mock("@src/utils/vscode", () => ({
	vscode: {
		postMessage: vi.fn(),
	},
}))

// Mock the ErrorBoundary component
vi.mock("@src/components/ErrorBoundary", () => ({
	__esModule: true,
	default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

// Mock the telemetry client
vi.mock("@src/utils/TelemetryClient", () => ({
	telemetryClient: {
		capture: vi.fn(),
		updateTelemetryState: vi.fn(),
	},
}))

vi.mock("@src/components/chat/ChatView", () => ({
	__esModule: true,
	default: function ChatView({ isHidden }: { isHidden: boolean }) {
		return (
			<div data-testid="chat-view" data-hidden={isHidden}>
				Chat View
			</div>
		)
	},
}))

vi.mock("@src/components/settings/SettingsView", () => ({
	__esModule: true,
	default: function SettingsView({ onDone }: { onDone: () => void }) {
		return (
			<div data-testid="settings-view" onClick={onDone}>
				Settings View
			</div>
		)
	},
}))

vi.mock("@src/components/history/HistoryView", () => ({
	__esModule: true,
	default: function HistoryView({ onDone }: { onDone: () => void }) {
		return (
			<div data-testid="history-view" onClick={onDone}>
				History View
			</div>
		)
	},
}))

vi.mock("../components/kilocodeMcp/marketplace/McpMarketplaceView", () => ({
	__esModule: true,
	default: function McpMarketplaceView() {
		return <div data-testid="mcp-marketplace-view">MCP Marketplace View</div>
	},
}))

vi.mock("@src/components/modes/ModesView", () => ({
	__esModule: true,
	default: function ModesView() {
		return <div data-testid="prompts-view">Modes View</div>
	},
}))

vi.mock("@src/components/marketplace/MarketplaceView", () => ({
	MarketplaceView: function MarketplaceView({ onDone }: { onDone: () => void }) {
		return (
			<div data-testid="marketplace-view" onClick={onDone}>
				Marketplace View
			</div>
		)
	},
}))

// kilocode_change start: Mock SecurityPanel
vi.mock("@src/components/security/SecurityPanel", () => ({
	__esModule: true,
	default: function SecurityPanel({ onDone }: { onDone: () => void }) {
		return (
			<div data-testid="security-panel" onClick={onDone}>
				Security Panel
			</div>
		)
	},
}))
// kilocode_change end

vi.mock("@src/components/cloud/CloudView", () => ({
	CloudView: function CloudView() {
		return <div data-testid="cloud-view">Cloud View</div>
	},
}))

const mockUseExtensionState = vi.fn()

// Mock the HumanRelayDialog component
vi.mock("@src/components/human-relay/HumanRelayDialog", () => ({
	HumanRelayDialog: ({ _children, isOpen, onClose }: any) => (
		<div data-testid="human-relay-dialog" data-open={isOpen} onClick={onClose}>
			Human Relay Dialog
		</div>
	),
}))

// Mock i18next and react-i18next
vi.mock("i18next", () => {
	const tFunction = (key: string) => key
	const i18n = {
		t: tFunction,
		use: () => i18n,
		init: () => Promise.resolve(tFunction),
		changeLanguage: vi.fn(() => Promise.resolve()),
	}
	return { default: i18n }
})

vi.mock("react-i18next", () => {
	const tFunction = (key: string) => key
	return {
		withTranslation: () => (Component: any) => {
			const MockedComponent = (props: any) => {
				return <Component t={tFunction} i18n={{ t: tFunction }} tReady {...props} />
			}
			MockedComponent.displayName = `withTranslation(${Component.displayName || Component.name || "Component"})`
			return MockedComponent
		},
		Trans: ({ children }: { children: React.ReactNode }) => <>{children}</>,
		useTranslation: () => {
			return {
				t: tFunction,
				i18n: {
					t: tFunction,
					changeLanguage: vi.fn(() => Promise.resolve()),
				},
			}
		},
		initReactI18next: {
			type: "3rdParty",
			init: vi.fn(),
		},
	}
})

// Mock TranslationProvider to pass through children
vi.mock("@src/i18n/TranslationContext", () => {
	const tFunction = (key: string) => key
	return {
		__esModule: true,
		default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
		useAppTranslation: () => ({
			t: tFunction,
			i18n: {
				t: tFunction,
				changeLanguage: vi.fn(() => Promise.resolve()),
			},
		}),
	}
})

vi.mock("@src/context/ExtensionStateContext", () => ({
	useExtensionState: () => mockUseExtensionState(),
	ExtensionStateContextProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

// Mock environment variables
vi.mock("process.env", () => ({
	NODE_ENV: "test",
	PKG_VERSION: "1.0.0-test",
}))

describe("App", () => {
	beforeEach(() => {
		vi.clearAllMocks()
		window.removeEventListener("message", () => {})

		// Set up default mock return value
		mockUseExtensionState.mockReturnValue({
			didHydrateState: true,
			showWelcome: false,
			shouldShowAnnouncement: false,
			experiments: {},
			language: "en",
			telemetrySetting: "enabled",
		})
	})

	afterEach(() => {
		cleanup()
		window.removeEventListener("message", () => {})
	})

	const triggerMessage = (action: string) => {
		const messageEvent = new MessageEvent("message", {
			data: {
				type: "action",
				action,
			},
		})
		window.dispatchEvent(messageEvent)
	}

	it("shows chat view by default", () => {
		// kilocode_change: Clear localStorage to test default behavior
		localStorage.removeItem("kilocode.activeTab")
		render(<AppWithProviders />)

		// kilocode_change: Default is now security, not chat
		const securityPanel = screen.getByTestId("security-panel")
		expect(securityPanel).toBeInTheDocument()

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("true")
	})

	// kilocode_change start: Test security tab as default when localStorage is set
	it("shows security panel as default when localStorage has security tab", () => {
		localStorage.setItem("kilocode.activeTab", "security")
		render(<AppWithProviders />)

		const securityPanel = screen.getByTestId("security-panel")
		expect(securityPanel).toBeInTheDocument()

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("true")

		localStorage.removeItem("kilocode.activeTab")
	})
	// kilocode_change end

	it("switches to settings view when receiving settingsButtonClicked action", async () => {
		render(<AppWithProviders />)

		act(() => {
			triggerMessage("settingsButtonClicked")
		})

		const settingsView = await screen.findByTestId("settings-view")
		expect(settingsView).toBeInTheDocument()

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("true")
	})

	it("switches to history view when receiving historyButtonClicked action", async () => {
		render(<AppWithProviders />)

		act(() => {
			triggerMessage("historyButtonClicked")
		})

		const historyView = await screen.findByTestId("history-view")
		expect(historyView).toBeInTheDocument()

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("true")
	})

	// kilocode_change start: Test changed to expect settings-view instead of prompts-view
	it("switches to settings view with modes section when receiving promptsButtonClicked action", async () => {
		render(<AppWithProviders />)

		act(() => {
			triggerMessage("promptsButtonClicked")
		})

		const settingsView = await screen.findByTestId("settings-view")
		expect(settingsView).toBeInTheDocument()

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("true")
	})
	// kilocode_change end

	it("returns to chat view when clicking done in settings view", async () => {
		render(<AppWithProviders />)

		act(() => {
			triggerMessage("settingsButtonClicked")
		})

		const settingsView = await screen.findByTestId("settings-view")

		act(() => {
			settingsView.click()
		})

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("false")
		expect(screen.queryByTestId("settings-view")).not.toBeInTheDocument()
	})

	// kilocode_change start: Split tests for history view and settings view (via promptsButtonClicked)
	it("returns to chat view when clicking done in history view", async () => {
		render(<AppWithProviders />)

		act(() => {
			triggerMessage("historyButtonClicked")
		})

		const historyView = await screen.findByTestId("history-view")

		act(() => {
			historyView.click()
		})

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("false")
		expect(screen.queryByTestId("history-view")).not.toBeInTheDocument()
	})

	it("returns to chat view when clicking done in settings view (via promptsButtonClicked)", async () => {
		render(<AppWithProviders />)

		act(() => {
			triggerMessage("promptsButtonClicked")
		})

		const settingsView = await screen.findByTestId("settings-view")

		act(() => {
			settingsView.click()
		})

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("false")
		expect(screen.queryByTestId("settings-view")).not.toBeInTheDocument()
	})
	// kilocode_change end

	it.skip("switches to marketplace view when receiving marketplaceButtonClicked action", async () => {
		render(<AppWithProviders />)

		act(() => {
			triggerMessage("marketplaceButtonClicked")
		})

		const marketplaceView = await screen.findByTestId("marketplace-view")
		expect(marketplaceView).toBeInTheDocument()

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("true")
	})

	it.skip("returns to chat view when clicking done in marketplace view", async () => {
		render(<AppWithProviders />)

		act(() => {
			triggerMessage("marketplaceButtonClicked")
		})

		const marketplaceView = await screen.findByTestId("marketplace-view")

		act(() => {
			marketplaceView.click()
		})

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("false")
		expect(screen.queryByTestId("marketplace-view")).not.toBeInTheDocument()
	})

	// kilocode_change start: Test security tab navigation
	it("switches to security panel when receiving securityButtonClicked action", async () => {
		render(<AppWithProviders />)

		act(() => {
			triggerMessage("securityButtonClicked")
		})

		const securityPanel = await screen.findByTestId("security-panel")
		expect(securityPanel).toBeInTheDocument()

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("true")
	})

	it("returns to chat view when clicking done in security panel", async () => {
		render(<AppWithProviders />)

		act(() => {
			triggerMessage("securityButtonClicked")
		})

		const securityPanel = await screen.findByTestId("security-panel")

		act(() => {
			securityPanel.click()
		})

		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("false")
		expect(screen.queryByTestId("security-panel")).not.toBeInTheDocument()
	})

	it("persists active tab to localStorage", async () => {
		localStorage.removeItem("kilocode.activeTab")
		render(<AppWithProviders />)

		act(() => {
			triggerMessage("securityButtonClicked")
		})

		await screen.findByTestId("security-panel")

		expect(localStorage.getItem("kilocode.activeTab")).toBe("security")

		localStorage.removeItem("kilocode.activeTab")
	})

	it("renders TabBar when on security or chat tabs", async () => {
		render(<AppWithProviders />)

		// Should show TabBar on security tab (default)
		expect(screen.getByText("Security")).toBeInTheDocument()
		expect(screen.getByText("Agentic Development")).toBeInTheDocument()

		// Switch to chat tab
		act(() => {
			triggerMessage("chatButtonClicked")
		})

		// TabBar should still be visible
		expect(screen.getByText("Security")).toBeInTheDocument()
		expect(screen.getByText("Agentic Development")).toBeInTheDocument()

		// Switch to settings tab
		act(() => {
			triggerMessage("settingsButtonClicked")
		})

		// TabBar should not be visible on settings tab
		expect(screen.queryByText("Security")).not.toBeInTheDocument()
		expect(screen.queryByText("Agentic Development")).not.toBeInTheDocument()
	})

	it("switches tabs when clicking TabBar buttons", async () => {
		render(<AppWithProviders />)

		// Start on security tab
		expect(screen.getByTestId("security-panel")).toBeInTheDocument()

		// Click Agentic Development tab
		const agenticTab = screen.getByText("Agentic Development")
		act(() => {
			agenticTab.click()
		})

		// Should switch to chat view
		const chatView = screen.getByTestId("chat-view")
		expect(chatView.getAttribute("data-hidden")).toBe("false")
		expect(screen.queryByTestId("security-panel")).not.toBeInTheDocument()

		// Click Security tab
		const securityTab = screen.getByText("Security")
		act(() => {
			securityTab.click()
		})

		// Should switch back to security panel
		expect(screen.getByTestId("security-panel")).toBeInTheDocument()
		expect(chatView.getAttribute("data-hidden")).toBe("true")
	})
	// kilocode_change end
})
