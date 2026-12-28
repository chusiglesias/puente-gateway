import { readFileSync } from "node:fs";
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { buildConnectors } from "./registry.js";
import type { GatewayConfig } from "./registry.js";

const PORT = Number(process.env.PORT ?? 3000);
const CONFIG_PATH = process.env.PUENTE_CONFIG ?? "connectors.config.json";

const config: GatewayConfig = JSON.parse(readFileSync(CONFIG_PATH, "utf8"));
const connectors = await buildConnectors(config);

// Servidor MCP unico que agrega las herramientas de todos los conectores.
const mcp = new McpServer({ name: "puente-gateway", version: "0.1.0" });

for (const connector of connectors) {
  for (const tool of connector.tools) {
    mcp.registerTool(
      tool.name,
      { description: tool.description, inputSchema: tool.inputSchema.shape },
      tool.handler,
    );
  }
}

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    connectors: connectors.map((c) => ({ id: c.id, name: c.name, tools: c.tools.length })),
  });
});

// Endpoint MCP (streamable HTTP). Cada peticion se maneja de forma stateless.
app.post("/mcp", async (req, res) => {
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => transport.close());
  await mcp.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

app.listen(PORT, () => {
  console.log(`[puente] gateway MCP escuchando en http://localhost:${PORT}/mcp`);
  console.log(`[puente] conectores cargados: ${connectors.map((c) => c.name).join(", ")}`);
});
