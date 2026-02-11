# Cursor Component Patterns

This document describes the component patterns and usage guidelines for the Cursor-inspired component library in BackBrain.

## Component Library Overview

The component library is located in `packages/extension/src/webview/components/cursor/` and provides React components styled to match Cursor IDE's interface patterns.

## Components

### CursorButton

A button component with variants matching Cursor's button styles.

**Props:**

- `variant?: 'primary' | 'secondary' | 'icon'` - Button style variant
- `size?: 'sm' | 'md' | 'lg'` - Button size
- `loading?: boolean` - Show loading state
- `fullWidth?: boolean` - Make button full width
- `icon?: React.ReactNode` - Icon element
- Standard button HTML attributes

**Usage:**

```tsx
import { CursorButton } from './components/cursor';

<CursorButton variant="primary" size="md" onClick={handleClick}>
  Click Me
</CursorButton>

<CursorButton variant="icon" size="md" title="Export">
  <span className="codicon codicon-export"></span>
</CursorButton>
```

**Visual Pattern:**

- Primary: Solid background with primary color, white text
- Secondary: Subtle background, follows VS Code secondary button style
- Icon: Transparent background, icon only

### CursorBadge

A badge component for displaying labels, counts, or status indicators.

**Props:**

- `variant?: 'default' | 'critical' | 'high' | 'medium' | 'low' | 'info' | 'success' | 'warning'` - Badge color variant
- `size?: 'sm' | 'md'` - Badge size
- `outlined?: boolean` - Use outlined style
- Standard span HTML attributes

**Usage:**

```tsx
import { CursorBadge } from './components/cursor';

<CursorBadge variant="critical" size="sm">
  5 critical
</CursorBadge>

<CursorBadge variant="success" size="sm" outlined>
  ✓ Fixed
</CursorBadge>
```

**Visual Pattern:**

- Solid background with severity color for status badges
- White text on colored backgrounds
- Uppercase text transform
- Rounded pill shape (10px border radius)

### CursorListItem

A list item component styled to match Cursor's list patterns.

**Props:**

- `severity?: 'critical' | 'high' | 'medium' | 'low' | 'info' | 'success' | 'warning' | 'none'` - Left border accent color
- `selected?: boolean` - Selected state
- `interactive?: boolean` - Whether item is clickable
- `fixed?: boolean` - Fixed state styling
- `reverted?: boolean` - Reverted state styling
- Standard div HTML attributes

**Usage:**

```tsx
import { CursorListItem } from "./components/cursor"
;<CursorListItem severity="high" interactive onClick={handleClick}>
	<div className="issue-item-header">
		<CursorBadge variant="high">High</CursorBadge>
		<span>Issue Title</span>
	</div>
	<div>Issue description</div>
</CursorListItem>
```

**Visual Pattern:**

- Left border accent (3px) with severity color
- Elevated background color
- Hover state changes background to selected color
- Transitions on hover

### CursorCard

A card component for grouping content with elevation.

**Props:**

- `elevation?: 'none' | 'sm' | 'md' | 'lg'` - Card elevation/shadow
- `interactive?: boolean` - Whether card is clickable
- Standard div HTML attributes

**Usage:**

```tsx
import { CursorCard } from "./components/cursor"
;<CursorCard elevation="sm">
	<h3>Card Title</h3>
	<p>Card content</p>
</CursorCard>
```

**Visual Pattern:**

- Subtle border
- Optional shadow elevation
- Padding for content spacing
- Rounded corners (4px)

### CursorInput / CursorSelect

Input and select components styled to match Cursor's form patterns.

**Props:**

- `size?: 'sm' | 'md' | 'lg'` - Input size
- Standard input/select HTML attributes

**Usage:**

```tsx
import { CursorInput, CursorSelect } from './components/cursor';

<CursorInput
  type="text"
  placeholder="Enter text"
  size="md"
/>

<CursorSelect size="md" value={value} onChange={handleChange}>
  <option value="1">Option 1</option>
  <option value="2">Option 2</option>
</CursorSelect>
```

**Visual Pattern:**

- Border follows VS Code input styling
- Focus state shows focus border color
- Monospace font family available for code inputs

### CursorProgress

A progress indicator component.

**Props:**

- `value?: number` - Progress value (0-100)
- `max?: number` - Maximum value (default: 100)
- `variant?: 'default' | 'success' | 'warning' | 'danger'` - Progress bar color
- `showLabel?: boolean` - Show percentage label
- `label?: string` - Custom label
- Standard div HTML attributes

**Usage:**

```tsx
import { CursorProgress } from "./components/cursor"
;<CursorProgress value={75} max={100} variant="default" showLabel />
```

**Visual Pattern:**

- Horizontal progress bar (4px height)
- Smooth width transition
- Optional header with label
- Color variants for different states

## Typography Components

Typography utility classes are available via the typography CSS file:

- `.cursor-text-body` - Body text
- `.cursor-text-caption` - Small caption text
- `.cursor-text-label` - Label text
- `.cursor-text-heading-sm/md/lg` - Heading sizes
- `.cursor-text-code` - Code/monospace text

**Usage:**

```tsx
<div className="cursor-text-heading-md">Title</div>
<div className="cursor-text-body">Body text</div>
<div className="cursor-text-code">code()</div>
```

## Spacing Utilities

Spacing utility classes are available:

- Gap: `.cursor-gap-xs` through `.cursor-gap-xl`
- Padding: `.cursor-p-xs` through `.cursor-p-2xl`
- Margin: `.cursor-m-xs` through `.cursor-m-2xl`
- Directional variants: `.cursor-px-*`, `.cursor-py-*`, `.cursor-mb-*`, `.cursor-mt-*`

**Usage:**

```tsx
<div className="cursor-gap-md cursor-p-lg">Content with gap and padding</div>
```

## Component Patterns

### List Pattern

```tsx
<div className="issue-list">
	{items.map((item) => (
		<CursorListItem key={item.id} severity={item.severity} interactive onClick={() => handleClick(item)}>
			<div className="issue-item-header">
				<CursorBadge variant={item.severity}>{item.severity}</CursorBadge>
				<span>{item.title}</span>
			</div>
			<div>{item.description}</div>
		</CursorListItem>
	))}
</div>
```

### Button Group Pattern

```tsx
<div className="app-actions">
	<CursorButton variant="secondary" size="md">
		Cancel
	</CursorButton>
	<CursorButton variant="primary" size="md">
		Save
	</CursorButton>
</div>
```

### Badge Group Pattern

```tsx
<div className="summary-badges">
	<CursorBadge variant="critical">{criticalCount}</CursorBadge>
	<CursorBadge variant="high">{highCount}</CursorBadge>
	<CursorBadge variant="default" className="summary-total">
		Total: {total}
	</CursorBadge>
</div>
```

## Styling Guidelines

1. **Use Design Tokens**: Always use design tokens instead of hardcoded values
2. **Component First**: Use Cursor components when available
3. **Consistent Spacing**: Use spacing tokens (4px base unit)
4. **Interactive States**: Components handle hover/focus/active states
5. **Theme Integration**: Components automatically respect VS Code theme

## Migration from Old Components

When migrating existing components:

1. Replace `<button>` with `<CursorButton>`
2. Replace `<span className="badge">` with `<CursorBadge>`
3. Replace list item divs with `<CursorListItem>`
4. Update CSS to use design tokens instead of hardcoded values
5. Remove redundant CSS that's now handled by components

## File Locations

- Component definitions: `packages/extension/src/webview/components/cursor/*.tsx`
- Component styles: `packages/extension/src/webview/components/cursor/*.css`
- Component exports: `packages/extension/src/webview/components/cursor/index.ts`
