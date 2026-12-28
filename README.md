# Puente — Gateway MCP/A2A open source

> **Estado:** esqueleto v0.1 (Fase 1 del plan). Primer conector funcional: HTTP JSON de solo lectura.

**Puente** expone tus sistemas internos (APIs, bases de datos, hojas de cálculo, SaaS) a los agentes de IA mediante **un único endpoint MCP autenticado**, en lugar de que integres cada sistema a mano.

## Por qué existe

Las empresas ya despliegan agentes (MCP es el estándar de facto), pero conectar cada sistema interno a cada agente sigue siendo manual y sin gobernanza. Puente es la capa neutral que unifica esa conexión.

## Qué hace hoy (v0.1)

- Servidor **MCP** sobre **Streamable HTTP** en un solo endpoint (`/mcp`).
- **Conectores** declarativos (config JSON): añadir/quitar conectores sin tocar código.
- Conector **`http-json`**: GET de solo lectura a una URL base.
- Conector **`openapi`**: genera una herramienta MCP por cada operación de una spec OpenAPI 3.x (carga la spec por URL).
- Conector **`postgres`**: solo lectura (`pg_select`) sobre tablas permitidas (allowlist).
- `/health` con el listado de conectores y herramientas.

## Qué NO hace todavía

Auth multi-tenant, A2A bridge, conectores Jira/Salesforce/Google Sheets, panel de control. (Próximos pasos tras validar demanda.)

## Arranque (coste 0 €)

```bash
npm install
npm run dev
```

Abre [http://localhost:3000/health](http://localhost:3000/health).

O con Docker:

```bash
docker compose up --build
```

## Probar el conector

Con el conector de ejemplo (`jsonplaceholder`), un agente MCP puede llamar a la herramienta `http_get` con `{ "path": "/posts/1" }` y recibir la respuesta.

Puedes probarlo con el **MCP Inspector**:

```bash
npx @modelcontextprotocol/inspector
```

y apuntándolo a `http://localhost:3000/mcp`.

## Estructura

```
src/
  index.ts          # servidor gateway (MCP streamable HTTP)
  registry.ts       # carga conectores desde connectors.config.json
  types.ts          # interfaces Connector / ToolDef
  connectors/
    http-json.ts    # conector HTTP GET de solo lectura
    openapi.ts      # conector generado desde spec OpenAPI 3.x
    postgres.ts     # conector PostgreSQL de solo lectura (allowlist)
connectors.config.json  # configuracion declarativa de conectores
```

## Añadir un conector

1. Crea `src/connectors/<tipo>.ts` que devuelva un `Connector`.
2. Regístralo en `src/registry.ts`.
3. Añádelo a `connectors.config.json`.

## Licencia

Apache-2.0.
