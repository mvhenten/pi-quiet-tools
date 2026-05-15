# pi-quiet-tools

A [pi](https://github.com/earendil-works/pi-mono/tree/main/packages/agent) extension that decorates built-in tool output rendering to be quieter in collapsed mode.

## What it does

Pi already collapses tool output by default. This extension makes the collapsed state even more minimal: instead of showing a truncated multi-line preview, it displays a single summary line like:

```
✓ bash · 0.4s · 42 lines
✓ read path/to/file.ts · 150 lines
✓ edit path/to/file.ts · +5 -2
✗ bash · exit 1
```

When you expand the output (press `Ctrl+O` or click), it falls through to pi's original built-in renderer with full syntax highlighting, diffs, and formatting.

## Installation

### Option 1: Drop in extensions directory

```bash
git clone https://github.com/mvhenten/pi-quiet-tools.git ~/.pi/agent/extensions/pi-quiet-tools
cd ~/.pi/agent/extensions/pi-quiet-tools
npm install
```

### Option 2: Install as a pi package

```bash
pi install git:github.com/mvhenten/pi-quiet-tools
```

## Usage

Once installed, the extension automatically registers quiet renderers for all built-in tools on session start:

- `bash` - show exit status, duration, line count
- `read` - show path and line count  
- `write` - show path
- `edit` - show path and diff stats (+/-)
- `find` / `grep` / `ls` - show result count

Use `/quiet-tools` command to check status.

## Trade-offs

**Pros:**
- Cleaner, more focused conversation view
- Easier to scan past tool calls
- Still fully expanded on demand

**Cons:**
- Less context visible at a glance  
- Need to expand to see actual output
- Relies on pi's default collapsed behavior

## How it works

The extension re-registers each built-in tool with the same name, delegating execution to the original tool but overriding only `renderResult`. The custom renderer:

1. Checks if `options.expanded === true`
2. If expanded AND base tool has `renderResult`, delegates to the original renderer
3. Otherwise returns a single-line `Text` component with a summary

This pattern preserves full tool behavior and only changes the TUI representation.

## Commands

- `/quiet-tools` - Display extension status

## License

MIT © 2026 Matthijs van Henten
