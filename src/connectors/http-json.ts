import { z } from "zod";
import type { Connector, ToolHandler } from "../types.js";

/**
 * Conector HTTP JSON de solo lectura.
 * Hace GET a una ruta relativa a una URL base y devuelve el cuerpo tal cual.
 * Sin credenciales por defecto: el primer conector para validar el gateway.
 */
export function httpJsonConnector(cfg: { name: string; baseUrl: string }): Connector {
  const handler: ToolHandler = async (args) => {
    const path = String(args.path ?? "");
    const url = new URL(path, ensureTrailingSlash(cfg.baseUrl));
    const res = await fetch(url.toString(), {
      headers: { accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText} para ${url.toString()}`);
    }
    const text = await res.text();
    return { content: [{ type: "text", text }] };
  };

  return {
    id: "http-json",
    name: cfg.name,
    description: "Conector HTTP JSON de solo lectura: hace GET a una URL y devuelve la respuesta.",
    tools: [
      {
        name: "http_get",
        description: "GET a una ruta relativa a la URL base y devuelve el cuerpo (JSON/texto). Solo lectura.",
        inputSchema: z.object({
          path: z.string().describe("Ruta relativa a la URL base, p. ej. /posts/1"),
        }),
        handler,
      },
    ],
  };
}

function ensureTrailingSlash(url: string): string {
  return url.endsWith("/") ? url : url + "/";
}
