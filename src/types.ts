import type { z } from "zod";

/** Resultado de una herramienta MCP (formato de contenido estándar). */
export type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
};

export type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

export interface ToolDef {
  name: string;
  description: string;
  inputSchema: z.ZodObject<any, any>;
  handler: ToolHandler;
}

export interface Connector {
  id: string;
  name: string;
  description: string;
  tools: ToolDef[];
}
