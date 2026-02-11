# Cursor-Inspired Design Tokens

This document describes the design token system used in the BackBrain extension to match Cursor IDE's interface patterns.

## Overview

The design token system follows a three-tier hierarchy:

1. **Raw Tokens** - Source of truth values (colors, spacing, etc.)
2. **Semantic Tokens** - Mapped to specific use cases
3. **VS Code Integration** - Fallbacks to VS Code theme variables

## Color Tokens

### Raw Color Tokens

#### Grays (Neutral Palette)

- `--cursor-color-raw-gray-50` through `--cursor-color-raw-gray-900`
- Used as base neutral colors

#### Blues (Primary Actions)

- `--cursor-color-raw-blue-50` through `--cursor-color-raw-blue-900`
- Primary action colors

#### Semantic Status Colors

- `--cursor-color-raw-red-500/600/700` - Critical/danger
- `--cursor-color-raw-orange-500/600/700` - High severity
- `--cursor-color-raw-yellow-500/600/700` - Warning/medium severity
- `--cursor-color-raw-green-500/600/700` - Success/low severity

### Semantic Color Tokens

#### Action Colors

- `--cursor-color-action-primary` - Primary button background
- `--cursor-color-action-primary-hover` - Primary button hover state
- `--cursor-color-action-primary-text` - Primary button text
- `--cursor-color-action-secondary` - Secondary button background
- `--cursor-color-action-secondary-hover` - Secondary button hover
- `--cursor-color-action-secondary-text` - Secondary button text

#### Text Colors

- `--cursor-color-text-primary` - Primary text color
- `--cursor-color-text-secondary` - Secondary/description text
- `--cursor-color-text-link` - Link color
- `--cursor-color-text-link-hover` - Link hover color

#### Background Colors

- `--cursor-color-bg-primary` - Primary background
- `--cursor-color-bg-secondary` - Secondary background
- `--cursor-color-bg-elevated` - Elevated/card background
- `--cursor-color-bg-selected` - Selected item background
- `--cursor-color-bg-disabled` - Disabled state background

#### Border Colors

- `--cursor-color-border-primary` - Primary border color
- `--cursor-color-border-secondary` - Secondary border color
- `--cursor-color-border-focus` - Focus indicator color

#### Severity Colors

- `--cursor-color-severity-critical` - Critical severity
- `--cursor-color-severity-high` - High severity
- `--cursor-color-severity-medium` - Medium severity
- `--cursor-color-severity-low` - Low severity
- `--cursor-color-severity-info` - Info severity

## Spacing Tokens

### Raw Spacing Tokens

Base unit: 4px

- `--cursor-spacing-raw-xs` - 2px
- `--cursor-spacing-raw-sm` - 4px
- `--cursor-spacing-raw-md` - 8px
- `--cursor-spacing-raw-lg` - 12px
- `--cursor-spacing-raw-xl` - 16px
- `--cursor-spacing-raw-2xl` - 20px
- `--cursor-spacing-raw-3xl` - 24px
- `--cursor-spacing-raw-4xl` - 32px

### Semantic Spacing Tokens

#### Gaps

- `--cursor-spacing-gap-xs` through `--cursor-spacing-gap-xl`

#### Padding

- `--cursor-spacing-padding-xs` through `--cursor-spacing-padding-2xl`

#### Margins

- `--cursor-spacing-margin-xs` through `--cursor-spacing-margin-2xl`

## Typography Tokens

### Font Families

- `--cursor-font-family-base` - Primary UI font (VS Code font family)
- `--cursor-font-family-code` - Monospace font (editor font family)

### Font Sizes

- `--cursor-font-size-raw-xs` - 10px
- `--cursor-font-size-raw-sm` - 11px
- `--cursor-font-size-raw-base` - 13px
- `--cursor-font-size-raw-md` - 14px
- `--cursor-font-size-raw-lg` - 16px
- `--cursor-font-size-raw-xl` - 18px
- `--cursor-font-size-raw-2xl` - 20px
- `--cursor-font-size-raw-3xl` - 24px

### Font Weights

- `--cursor-font-weight-raw-normal` - 400
- `--cursor-font-weight-raw-medium` - 500
- `--cursor-font-weight-raw-semibold` - 600
- `--cursor-font-weight-raw-bold` - 700

### Semantic Typography Tokens

- `--cursor-font-size-body` - Body text size
- `--cursor-font-size-caption` - Caption/small text
- `--cursor-font-size-label` - Label text
- `--cursor-font-size-heading-sm/md/lg` - Heading sizes
- `--cursor-font-size-code` - Code text size
- `--cursor-font-size-button-sm/md/lg` - Button text sizes
- `--cursor-font-size-badge` - Badge text size

## Border Radius Tokens

### Raw Border Radius

- `--cursor-radius-raw-none` - 0
- `--cursor-radius-raw-xs` - 2px
- `--cursor-radius-raw-sm` - 4px
- `--cursor-radius-raw-md` - 6px
- `--cursor-radius-raw-lg` - 8px
- `--cursor-radius-raw-xl` - 10px
- `--cursor-radius-raw-2xl` - 12px
- `--cursor-radius-raw-full` - 9999px

### Semantic Border Radius

- `--cursor-radius-button` - Button border radius (2px)
- `--cursor-radius-card` - Card border radius (4px)
- `--cursor-radius-badge` - Badge border radius (10px)
- `--cursor-radius-input` - Input border radius (2px)
- `--cursor-radius-list-item` - List item border radius (4px)

## Shadow Tokens

### Raw Shadow Tokens

- `--cursor-shadow-raw-sm` - Small shadow
- `--cursor-shadow-raw-md` - Medium shadow
- `--cursor-shadow-raw-lg` - Large shadow
- `--cursor-shadow-raw-xl` - Extra large shadow

### Semantic Shadow Tokens

- `--cursor-shadow-card` - Card elevation shadow
- `--cursor-shadow-elevated` - Elevated element shadow
- `--cursor-shadow-overlay` - Overlay/modal shadow

## Transition Tokens

### Raw Transition Tokens

- `--cursor-transition-raw-fast` - 150ms
- `--cursor-transition-raw-base` - 200ms
- `--cursor-transition-raw-slow` - 300ms

### Easing Functions

- `--cursor-easing-raw-ease` - ease
- `--cursor-easing-raw-ease-in` - ease-in
- `--cursor-easing-raw-ease-out` - ease-out
- `--cursor-easing-raw-ease-in-out` - ease-in-out

### Semantic Transition Tokens

- `--cursor-transition-fast` - Fast transition (150ms ease)
- `--cursor-transition-base` - Base transition (200ms ease)
- `--cursor-transition-slow` - Slow transition (300ms ease)
- `--cursor-transition-hover` - Hover transition (200ms ease-out)

## Usage

### In CSS Files

```css
.my-component {
	padding: var(--cursor-spacing-padding-md);
	background-color: var(--cursor-color-bg-elevated);
	border-radius: var(--cursor-radius-card);
	color: var(--cursor-color-text-primary);
	transition: var(--cursor-transition-base);
}

.my-button {
	background-color: var(--cursor-color-action-primary);
	color: var(--cursor-color-action-primary-text);
	border-radius: var(--cursor-radius-button);
	padding: var(--cursor-spacing-padding-sm) var(--cursor-spacing-padding-md);
}
```

### In React Components

Design tokens are automatically available when you import the design token CSS files. Use them in inline styles or className with CSS:

```tsx
<div style={{ padding: "var(--cursor-spacing-padding-md)" }}>Content</div>
```

## VS Code Theme Integration

All semantic tokens have fallbacks to VS Code theme variables. For example:

```css
--cursor-color-text-primary: var(--vscode-foreground);
--cursor-color-bg-primary: var(--vscode-editor-background);
--cursor-color-action-primary: var(--vscode-button-background, var(--cursor-color-raw-blue-600));
```

This ensures seamless integration with VS Code's theme system while allowing customization.

## File Locations

- Raw and semantic tokens: `packages/extension/src/webview/styles/design-tokens.css`
- Typography tokens: `packages/extension/src/webview/styles/typography.css`
- Spacing utilities: `packages/extension/src/webview/styles/spacing.css`
- Animation tokens: `packages/extension/src/webview/styles/animations.css`
- Theme integration: `packages/extension/src/webview/styles/theme-integration.css`
