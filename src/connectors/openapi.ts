import { z } from "zod";
import type { Connector, ToolDef, ToolHandler } from "../types.js";

export type OpenApiSpec = {
  servers?: Array<{ url?: string }>;
  paths?: Record<string, PathItem>;
};

type PathItem = {
  get?: Operation;
  post?: Operation;
  put?: Operation;
  delete?: Operation;
  patch?: Operation;
};

type Operation = {
  operationId?: string;
  summary?: string;
  parameters?: Array<{
    name: string;
    in: string;
    required?: boolean;
    schema?: { type?: string };
    description?: string;
  }>;
  requestBody?: {
    content?: Record<string, unknown>;
  };
};

const METHODS = ["get", "post", "put", "delete", "patch"] as const;

/**
 * Conector generado desde una especificacion OpenAPI 3.x.
 * Expone una herramienta MCP por cada operacion (path + metodo).
 * Soporte inicial: parametros de ruta/query y requestBody JSON. Sin server variables.
 */
export function openApiConnector(cfg: { name: string; spec: OpenApiSpec; specBaseUrl?: string }): Connector {
  const baseUrl = resolveBaseUrl(cfg.spec, cfg.specBaseUrl);
  const tools: ToolDef[] = [];

  for (const [path, item] of Object.entries(cfg.spec.paths ?? {})) {
    for (const method of METHODS) {
      const op = item[method];
      if (!op) continue;
      tools.push(makeTool(method, path, baseUrl, op));
    }
  }

  return {
    id: "openapi",
    name: cfg.name,
    description: "Conector generado desde una especificación OpenAPI: expone una herramienta MCP por operación.",
    tools,
  };
}

function makeTool(method: string, path: string, baseUrl: string, op: Operation): ToolDef {
  const shape: Record<string, z.ZodTypeAny> = {};
  const pathParams: string[] = [];
  const queryParams: string[] = [];
  let hasBody = false;

  for (const p of op.parameters ?? []) {
    if (p.in === "path") {
      pathParams.push(p.name);
      shape[p.name] = z.string().describe(p.description ?? `Parámetro de ruta ${p.name}`);
    } else if (p.in === "query") {
      queryParams.push(p.name);
      const schema = z.string().describe(p.description ?? `Parámetro de consulta ${p.name}`);
      shape[p.name] = p.required ? schema : schema.optional();
    }
  }

  if (op.requestBody && op.requestBody.content) {
    hasBody = true;
    shape.body = z.record(z.unknown()).optional().describe("Cuerpo JSON de la petición (requestBody)");
  }

  const handler: ToolHandler = async (args) => {
    let url = baseUrl + path;
    for (const pp of pathParams) {
      url = url.replace(`{${pp}}`, encodeURIComponent(String(args[pp] ?? "")));
    }

    const qs: string[] = [];
    for (const qp of queryParams) {
      if (args[qp] !== undefined && args[qp] !== "") {
        qs.push(`${encodeURIComponent(qp)}=${encodeURIComponent(String(args[qp]))}`);
      }
    }
    if (qs.length > 0) url += "?" + qs.join("&");

    const headers: Record<string, string> = { accept: "application/json" };
    let body: string | undefined;
    if (hasBody && args.body !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(args.body);
    }

    const res = await fetch(url, { method: method.toUpperCase(), headers, body });
    const text = await res.text();
    return { content: [{ type: "text", text: `HTTP ${res.status}\n${text}` }] };
  };

  return {
    name: toolName(op, method, path),
    description: op.summary ?? `${method.toUpperCase()} ${path}`,
    inputSchema: z.object(shape),
    handler,
  };
}

function resolveBaseUrl(spec: OpenApiSpec, specBaseUrl?: string): string {
  const serverUrl = spec.servers?.[0]?.url ?? "";
  if (/^https?:\/\//.test(serverUrl)) {
    return serverUrl.replace(/\/+$/, "");
  }
  // URL de servidor relativa (p. ej. "/api/v3"): resolver contra la URL del documento de la spec.
  if (specBaseUrl) {
    try {
      return new URL(serverUrl || "/", specBaseUrl).toString().replace(/\/+$/, "");
    } catch {
      return serverUrl.replace(/\/+$/, "");
    }
  }
  return serverUrl.replace(/\/+$/, "");
}

function toolName(op: Operation, method: string, path: string): string {
  if (op.operationId) return sanitize(op.operationId);
  return sanitize(`${method}_${path}`);
}

function sanitize(s: string): string {
  const out = s.replace(/[^a-zA-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
  return out || "op";
}
