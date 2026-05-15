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
	ToolDefinition,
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
function quietRenderer(base: ToolDefinition) {
	return function renderResult(
		result: any,
		options: ToolRenderResultOptions,
		theme: Theme,
		context: any
	): Component {
		// If expanded and base has a renderer, delegate to it
		if (options.expanded === true && base.renderResult) {
			return base.renderResult(result, options, theme, context);
		}

		// Otherwise, show single-line summary
		const icon = result.isError ? "✗" : "✓";
		const iconColor = result.isError ? "error" : "success";
		const summary = generateSummary(base.name, result);

		return new Text(theme.fg(iconColor, icon) + " " + theme.fg("muted", summary), 0, 0);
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
			const duration = bashDetails?.duration ? `${(bashDetails.duration / 1000).toFixed(1)}s` : "";
			
			// Try to extract exit code from output
			const exitMatch = text.match(/exit code: (\d+)/);
			const exitCode = exitMatch ? parseInt(exitMatch[1], 10) : null;
			
			if (result.isError || (exitCode !== null && exitCode !== 0)) {
				return `bash · ${exitCode !== null ? `exit ${exitCode}` : "error"}${duration ? ` · ${duration}` : ""}`;
			}
			
			const parts = ["bash"];
			if (duration) parts.push(duration);
			if (lineCount > 0) parts.push(`${lineCount} lines`);
			return parts.join(" · ");
		}

		case "read": {
			const readDetails = details as ReadToolDetails | undefined;
			const path = readDetails?.path || "file";
			const lineCount = text.split("\n").length;
			const truncated = readDetails?.truncation?.truncated;
			
			if (content?.type === "image") {
				return `read ${path} · image`;
			}
			
			return `read ${path} · ${lineCount} lines${truncated ? " (truncated)" : ""}`;
		}

		case "write": {
			const path = details?.path || "file";
			return `write ${path}`;
		}

		case "edit": {
			const editDetails = details as EditToolDetails | undefined;
			const path = editDetails?.path || "file";
			
			if (!editDetails?.diff) {
				return `edit ${path}`;
			}
			
			// Count additions and removals from diff
			const diffLines = editDetails.diff.split("\n");
			let additions = 0;
			let removals = 0;
			for (const line of diffLines) {
				if (line.startsWith("+") && !line.startsWith("+++")) additions++;
				if (line.startsWith("-") && !line.startsWith("---")) removals++;
			}
			
			return `edit ${path} · +${additions} -${removals}`;
		}

		case "find": {
			const findDetails = details as FindToolDetails | undefined;
			const count = findDetails?.results?.length || 0;
			return `find · ${count} result${count !== 1 ? "s" : ""}`;
		}

		case "grep": {
			const grepDetails = details as GrepToolDetails | undefined;
			const count = grepDetails?.matches?.length || 0;
			return `grep · ${count} match${count !== 1 ? "es" : ""}`;
		}

		case "ls": {
			const lsDetails = details as LsToolDetails | undefined;
			const count = lsDetails?.entries?.length || 0;
			return `ls · ${count} entr${count !== 1 ? "ies" : "y"}`;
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
			renderResult: quietRenderer(bashBase),
		});

		pi.registerTool({
			...readBase,
			renderResult: quietRenderer(readBase),
		});

		pi.registerTool({
			...writeBase,
			renderResult: quietRenderer(writeBase),
		});

		pi.registerTool({
			...editBase,
			renderResult: quietRenderer(editBase),
		});

		pi.registerTool({
			...findBase,
			renderResult: quietRenderer(findBase),
		});

		pi.registerTool({
			...grepBase,
			renderResult: quietRenderer(grepBase),
		});

		pi.registerTool({
			...lsBase,
			renderResult: quietRenderer(lsBase),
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
