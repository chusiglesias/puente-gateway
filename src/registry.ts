import type { Connector } from "./types.js";
import { httpJsonConnector } from "./connectors/http-json.js";
import { openApiConnector } from "./connectors/openapi.js";
import type { OpenApiSpec } from "./connectors/openapi.js";
import { postgresConnector } from "./connectors/postgres.js";

export interface ConnectorConfigEntry {
  type: string;
  name: string;
  baseUrl?: string;
  specUrl?: string;
  connectionString?: string;
  allowlist?: string[];
}

export interface GatewayConfig {
  connectors: ConnectorConfigEntry[];
}

/**
 * Construye la lista de conectores a partir de la configuracion.
 * Añadir aqui nuevos tipos de conector (postgres, google-sheets, jira, salesforce...)
 * a medida que se validen en la Fase 1.
 */
export async function buildConnectors(config: GatewayConfig): Promise<Connector[]> {
  const connectors: Connector[] = [];
  for (const entry of config.connectors ?? []) {
    switch (entry.type) {
      case "http-json":
        connectors.push(httpJsonConnector({ name: entry.name, baseUrl: entry.baseUrl ?? "" }));
        break;
      case "openapi": {
        if (!entry.specUrl) {
          console.warn("[puente] conector openapi sin specUrl (se omite)");
          break;
        }
        const res = await fetch(entry.specUrl, { headers: { accept: "application/json" } });
        if (!res.ok) {
          console.warn(`[puente] no se pudo cargar la spec ${entry.specUrl} (HTTP ${res.status})`);
          break;
        }
        const spec = (await res.json()) as OpenApiSpec;
        connectors.push(openApiConnector({ name: entry.name, spec, specBaseUrl: entry.specUrl }));
        break;
      }
      case "postgres": {
        if (!entry.connectionString) {
          console.warn("[puente] conector postgres sin connectionString (se omite)");
          break;
        }
        connectors.push(
          postgresConnector({
            name: entry.name,
            connectionString: entry.connectionString,
            allowlist: entry.allowlist ?? [],
          }),
        );
        break;
      }
      default:
        console.warn(`[puente] tipo de conector desconocido: ${entry.type} (se omite)`);
    }
  }
  return connectors;
}
