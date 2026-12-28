import { Pool } from "pg";
import { z } from "zod";
import type { Connector, ToolDef, ToolHandler } from "../types.js";

// Identificador SQL seguro: solo letras, numeros y guion bajo (no puntos ni espacios).
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Conector PostgreSQL de SOLO LECTURA.
 * Expone una unica herramienta `pg_select` que consulta una tabla permitida (allowlist),
 * con columnas y limite controlados. Sin SQL arbitrario: seguro por construccion.
 */
export function postgresConnector(cfg: {
  name: string;
  connectionString: string;
  allowlist?: string[];
}): Connector {
  const pool = new Pool({ connectionString: cfg.connectionString, max: 5 });
  const allow = new Set((cfg.allowlist ?? []).map((t) => t.toLowerCase()));

  const handler: ToolHandler = async (args) => {
    const table = String(args.table ?? "");
    if (!IDENT.test(table) || !allow.has(table.toLowerCase())) {
      throw new Error(
        `Tabla no permitida: "${table}". Permitidas: ${[...allow].join(", ") || "(ninguna)"}`,
      );
    }

    const colsRaw = String(args.columns ?? "*").trim();
    const columns = colsRaw === "" ? ["*"] : colsRaw.split(",").map((c) => c.trim());
    for (const c of columns) {
      if (c !== "*" && !IDENT.test(c)) {
        throw new Error(`Nombre de columna invalido: "${c}"`);
      }
    }

    const limit = Math.min(Math.max(Number(args.limit ?? 100), 1), 1000);
    const sql = `SELECT ${columns.join(", ")} FROM ${table} LIMIT $1`;
    const result = await pool.query(sql, [limit]);
    return { content: [{ type: "text", text: JSON.stringify(result.rows, null, 2) }] };
  };

  return {
    id: "postgres",
    name: cfg.name,
    description: "Conector PostgreSQL de SOLO LECTURA: consulta una tabla permitida (allowlist).",
    tools: [
      {
        name: "pg_select",
        description:
          "SELECT de solo lectura sobre una tabla permitida (allowlist). Devuelve hasta `limit` filas (max. 1000).",
        inputSchema: z.object({
          table: z.string().describe("Nombre de la tabla (debe estar en la allowlist)"),
          columns: z.string().optional().describe("Columnas separadas por coma, o * (por defecto *)"),
          limit: z.number().int().min(1).max(1000).optional().describe("Maximo de filas (por defecto 100)"),
        }),
        handler,
      },
    ],
  };
}
