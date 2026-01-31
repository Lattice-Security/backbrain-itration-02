// kilocode_change - new file
import React from "react"

export type AppTab = "security" | "chat"

interface TabBarProps {
	activeTab: AppTab
	onTabChange: (tab: AppTab) => void
}

/**
 * TabBar - Navigation component for switching between Security and Agentic Development tabs
 */
const TabBar: React.FC<TabBarProps> = ({ activeTab, onTabChange }) => {
	const tabs: { id: AppTab; label: string }[] = [
		{ id: "security", label: "Security" },
		{ id: "chat", label: "Agentic Development" },
	]

	return (
		<div className="flex border-b border-vscode-panel-border bg-vscode-editor-background">
			{tabs.map((tab) => {
				const isActive = activeTab === tab.id
				return (
					<button
						key={tab.id}
						onClick={() => onTabChange(tab.id)}
						className={`
							px-4 py-2 text-sm font-medium transition-colors
							border-b-2 -mb-px
							${
								isActive
									? "text-vscode-foreground border-vscode-focusBorder bg-vscode-tab-activeBackground"
									: "text-vscode-descriptionForeground border-transparent bg-vscode-tab-inactiveBackground hover:text-vscode-foreground hover:bg-vscode-tab-hoverBackground"
							}
						`}
						aria-selected={isActive}
						role="tab">
						{tab.label}
					</button>
				)
			})}
		</div>
	)
}

export default TabBar
