import "./config/env.js";

import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

import { createServer } from "./mcp/server.js";

const HOST = process.env.MCP_HOST ?? "127.0.0.1";
const PORT = Number(process.env.MCP_PORT ?? 4000);

// Express app with JSON parsing and DNS-rebinding protection for localhost
const app = createMcpExpressApp({ host: HOST });


// Every MCP request must carry the chatting user's StockPulse JWT.
// It is not verified here: the StockPulse API verifies it on every call the tools make.
// The SDK passes `req.auth` to handlers as `extra.authInfo`.
const requireBearerToken = (req, res, next) => {
    const [scheme, token] = (req.headers.authorization ?? "").split(" ");

    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({
            jsonrpc: "2.0",
            error: { code: -32001, message: "Missing or invalid Authorization header" },
            id: null
        });
    }

    req.auth = { token, clientId: "stockpulse-api", scopes: [] };
    next();
};


// Stateless Streamable HTTP: a new server + transport for every request,
// so no state (or token) is ever shared between users.
app.post("/mcp", requireBearerToken, async (req, res) => {
    const server = createServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });

    res.on("close", () => {
        transport.close();
        server.close();
    });

    try {
        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);

    } catch (error) {
        console.error("Error handling MCP request:", error);

        if (!res.headersSent) {
            res.status(500).json({
                jsonrpc: "2.0",
                error: { code: -32603, message: "Internal server error" },
                id: null
            });
        }
    }
});


// No sessions in stateless mode, so there is no SSE stream to open or session to delete
const methodNotAllowed = (req, res) => {
    res.status(405).json({
        jsonrpc: "2.0",
        error: { code: -32000, message: "Method not allowed" },
        id: null
    });
};

app.get("/mcp", methodNotAllowed);
app.delete("/mcp", methodNotAllowed);


app.listen(PORT, HOST, (error) => {
    if (error) {
        console.error("Failed to start MCP server:", error);
        process.exit(1);
    }

    console.log(`StockPulse MCP Server running at http://${HOST}:${PORT}/mcp`);
});
