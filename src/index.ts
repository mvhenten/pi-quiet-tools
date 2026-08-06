/**
 * pi-quiet-tools - Minimal single-line tool output summaries
 *
 * Decorates built-in tool renderers to show one-line summaries when collapsed.
 * When expanded (Ctrl+O), delegates to the original built-in renderer.
 */

import type {
	BashToolDetails,
	EditToolDetails,
	ExtensionAPI,
	FindToolDetails,
	GrepToolDetails,
	LsToolDetails,
	ReadToolDetails,
	ToolRenderResultOptions,
} from "@earendil-works/pi-coding-agent";
import {
	createBashToolDefinition,
	createEditToolDefinition,
	createFindToolDefinition,
	createGrepToolDefinition,
	createLsToolDefinition,
	createReadToolDefinition,
	createWriteToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import type { Theme } from "@earendil-works/pi-coding-agent";
import type { Component } from "@earendil-works/pi-tui";

/**
 * Create a quiet renderer that shows a single-line summary when collapsed,
 * and delegates to the base renderer when expanded.
 */
function quietRenderer(
	baseTool: any,
	toolName: string,
	colorize?: (s: string, theme: Theme) => string
) {
	const baseRenderer = baseTool.renderResult;
	
	return function renderResult(
		result: any,
		options: ToolRenderResultOptions,
		theme: Theme,
		context: any
	): Component {
		// Handle partial results (tool still running) - show loading indicator
		if (options.isPartial) {
			const label = baseTool.label || toolName;
			return new Text(theme.fg("warning", `${label}...`), 0, 0);
		}

		// If expanded and base has a renderer, delegate to it
		if (options.expanded === true && baseRenderer) {
			return baseRenderer(result, options, theme, context);
		}

		// Otherwise, show single-line summary
		const icon = result.isError ? "✗" : "✓";
		const iconColor = result.isError ? "error" : "success";
		const summary = generateSummary(toolName, result);
		const summaryText = colorize ? colorize(summary, theme) : theme.fg("muted", summary);

		return new Text(theme.fg(iconColor, icon) + " " + summaryText, 0, 0);
	};
}

/**
 * Generate a one-line summary for a tool result
 */
function generateSummary(toolName: string, result: any): string {
	const content = result.content?.[0];
	const details = result.details;
	const text = content?.type === "text" ? content.text : "";

	switch (toolName) {
		case "bash": {
			const bashDetails = details as BashToolDetails | undefined;
			const lineCount = text.split("\n").filter((l: string) => l.trim()).length;
			
			// Try to extract exit code from output
			const exitMatch = text.match(/exit code: (\d+)/);
			const exitCode = exitMatch ? parseInt(exitMatch[1], 10) : null;
			
			if (result.isError || (exitCode !== null && exitCode !== 0)) {
				return `bash · ${exitCode !== null ? `exit ${exitCode}` : "error"}`;
			}
			
			const parts = ["bash"];
			if (lineCount > 0) parts.push(`${lineCount} lines`);
			if (bashDetails?.truncation?.truncated) parts.push("truncated");
			return parts.join(" · ");
		}

		case "read": {
			const readDetails = details as ReadToolDetails | undefined;
			const lineCount = text.split("\n").length;
			
			if (content?.type === "image") {
				return "read · image";
			}
			
			const parts = ["read", `${lineCount} lines`];
			if (readDetails?.truncation?.truncated) parts.push("truncated");
			return parts.join(" · ");
		}

		case "write": {
			return "write · done";
		}

		case "edit": {
			const editDetails = details as EditToolDetails | undefined;
			
			if (!editDetails?.diff) {
				return "edit · done";
			}
			
			// Count additions and removals from diff
			const diffLines = editDetails.diff.split("\n");
			let additions = 0;
			let removals = 0;
			for (const line of diffLines) {
				if (line.startsWith("+") && !line.startsWith("+++")) additions++;
				if (line.startsWith("-") && !line.startsWith("---")) removals++;
			}
			
			return `edit · +${additions} -${removals}`;
		}

		case "find": {
			const findDetails = details as FindToolDetails | undefined;
			// Count result lines in text output
			const count = text ? text.trim().split("\n").filter((l: string) => l.trim()).length : 0;
			const parts = [`find · ${count} result${count !== 1 ? "s" : ""}`];
			if (findDetails?.resultLimitReached) parts.push("limited");
			return parts.join(" · ");
		}

		case "grep": {
			const grepDetails = details as GrepToolDetails | undefined;
			// Count match lines in text output
			const count = text ? text.trim().split("\n").filter((l: string) => l.trim()).length : 0;
			const parts = [`grep · ${count} match${count !== 1 ? "es" : ""}`];
			if (grepDetails?.matchLimitReached) parts.push("limited");
			return parts.join(" · ");
		}

		case "ls": {
			const lsDetails = details as LsToolDetails | undefined;
			// Count entry lines in text output
			const count = text ? text.trim().split("\n").filter((l: string) => l.trim()).length : 0;
			const parts = [`ls · ${count} entr${count !== 1 ? "ies" : "y"}`];
			if (lsDetails?.entryLimitReached) parts.push("limited");
			return parts.join(" · ");
		}

		default:
			return `${toolName} · done`;
	}
}

export default function (pi: ExtensionAPI) {
	pi.on("session_start", async (_event, ctx) => {
		// Create base tool definitions
		const bashBase = createBashToolDefinition(ctx.cwd);
		const readBase = createReadToolDefinition(ctx.cwd);
		const writeBase = createWriteToolDefinition(ctx.cwd);
		const editBase = createEditToolDefinition(ctx.cwd);
		const findBase = createFindToolDefinition(ctx.cwd);
		const grepBase = createGrepToolDefinition(ctx.cwd);
		const lsBase = createLsToolDefinition(ctx.cwd);

		// Register decorated tools
		pi.registerTool({
			...bashBase,
			renderCall: (args: any, theme: Theme) => new Text(theme.fg("success", "bash"), 0, 0),
			renderResult: quietRenderer(bashBase, "bash"),
		});

		pi.registerTool({
			...readBase,
			renderCall: (args: any, theme: Theme) => new Text(theme.fg("success", "read"), 0, 0),
			renderResult: quietRenderer(readBase, "read"),
		});

		pi.registerTool({
			...writeBase,
			renderCall: (args: any, theme: Theme) => new Text(theme.fg("success", "write"), 0, 0),
			renderResult: quietRenderer(writeBase, "write"),
		});

		pi.registerTool({
			...editBase,
			renderResult: quietRenderer(editBase, "edit", (s, t) => {
				const parts = s.split(" ");
				let out = t.fg("muted", parts[0] + " ");
				for (let i = 1; i < parts.length; i++) {
					const p = parts[i];
					if (p.startsWith("+")) out += t.fg("success", p);
					else if (p.startsWith("-")) out += t.fg("error", p);
					else out += t.fg("muted", p);
					if (i < parts.length - 1) out += " ";
				}
				return out;
			}),
		});

		pi.registerTool({
			...findBase,
			renderCall: (args: any, theme: Theme) => new Text(theme.fg("success", "find"), 0, 0),
			renderResult: quietRenderer(findBase, "find"),
		});

		pi.registerTool({
			...grepBase,
			renderCall: (args: any, theme: Theme) => new Text(theme.fg("success", "grep"), 0, 0),
			renderResult: quietRenderer(grepBase, "grep"),
		});

		pi.registerTool({
			...lsBase,
			renderCall: (args: any, theme: Theme) => new Text(theme.fg("success", "ls"), 0, 0),
			renderResult: quietRenderer(lsBase, "ls"),
		});
	});

	// Register status command
	pi.registerCommand("quiet-tools", {
		description: "Show pi-quiet-tools status",
		handler: async (_args, ctx) => {
			ctx.ui.notify("pi-quiet-tools active: quiet renderers registered for all built-in tools", "info");
		},
	});
}
