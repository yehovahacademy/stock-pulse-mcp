import "../config/env.js";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { getPortfolio } from "../tools/portfolio.tools.js";
import { getWatchlist } from "../tools/watchlist.tools.js";
import {
    getStockQuote,
    getStockHistory,
    getMarketSnapshot,
    getCorporateActions
} from "../tools/market.tools.js";
import { registerPortfolioResources } from "../resources/portfolio.resources.js";
import { STOCKPULSE_SYSTEM_PROMPT } from "../prompts/stockpulse.prompts.js";


// Runs a tool function and converts its result (or error) into an MCP tool response
const runTool = async (errorLabel, fn) => {
    try {
        const data = await fn();

        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(data, null, 2)
                }
            ]
        };

    } catch (error) {
        return {
            content: [
                {
                    type: "text",
                    text: `${errorLabel}: ${error.message}`
                }
            ],
            isError: true
        };
    }
};

const dateSchema = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");


// Builds a fresh MCP server with every tool, resource and prompt registered.
// The HTTP transport is stateless, so a new server is created for each request.
// The user's StockPulse token arrives as `extra.authInfo.token` (set by the HTTP auth middleware).
export const createServer = () => {

    const server = new McpServer({
        name: "stockpulse",
        version: "1.0.0"
    });


    // REGISTER PORTFOLIO RESOURCE
    registerPortfolioResources(server);


    // PORTFOLIO TOOL (no inputSchema, so the callback receives only `extra`)
    server.registerTool(
        "get_portfolio",
        {
            title: "Get Portfolio",
            description: "Retrieve the logged-in user's StockPulse portfolio holdings"
        },
        async (extra) =>
            runTool("Unable to retrieve portfolio", () => getPortfolio(extra.authInfo?.token))
    );


    // WATCHLIST TOOL
    server.registerTool(
        "get_watchlist",
        {
            title: "Get Watchlist",
            description: "Retrieve the stocks on the logged-in user's StockPulse watchlist"
        },
        async (extra) =>
            runTool("Unable to retrieve watchlist", () => getWatchlist(extra.authInfo?.token))
    );


    // MARKET TOOLS (public market data, no user token needed)
    server.registerTool(
        "get_stock_quote",
        {
            title: "Get Stock Quote",
            description: "Get the latest available trading-day OHLCV record for an NSE stock",
            inputSchema: {
                symbol: z.string().describe("NSE stock symbol, e.g. RELIANCE")
            }
        },
        async ({ symbol }) =>
            runTool("Unable to retrieve stock quote", () => getStockQuote(symbol))
    );

    server.registerTool(
        "get_stock_history",
        {
            title: "Get Stock History",
            description: "Get historical OHLCV data for an NSE stock between two dates",
            inputSchema: {
                symbol: z.string().describe("NSE stock symbol, e.g. RELIANCE"),
                from: dateSchema.describe("Start date (YYYY-MM-DD)"),
                to: dateSchema.describe("End date (YYYY-MM-DD)")
            }
        },
        async ({ symbol, from, to }) =>
            runTool("Unable to retrieve stock history", () => getStockHistory(symbol, from, to))
    );

    server.registerTool(
        "get_market_snapshot",
        {
            title: "Get Market Snapshot",
            description: "Get a snapshot of the NSE market for a given date",
            inputSchema: {
                date: dateSchema.describe("Trading date (YYYY-MM-DD)")
            }
        },
        async ({ date }) =>
            runTool("Unable to retrieve market snapshot", () => getMarketSnapshot(date))
    );

    server.registerTool(
        "get_corporate_actions",
        {
            title: "Get Corporate Actions",
            description: "Get corporate actions (dividends, splits, bonuses) for a stock",
            inputSchema: {
                symbol: z.string().describe("Stock symbol, e.g. RELIANCE")
            }
        },
        async ({ symbol }) =>
            runTool("Unable to retrieve corporate actions", () => getCorporateActions(symbol))
    );


    // STOCKPULSE PROMPT
    server.registerPrompt(
        "stockpulse_assistant",
        {
            title: "StockPulse Assistant",
            description: "Ask StockPulse AI a question about your portfolio, watchlist, or the market",
            argsSchema: {
                question: z.string().describe("Your question for StockPulse AI")
            }
        },
        ({ question }) => ({
            messages: [
                {
                    role: "user",
                    content: {
                        type: "text",
                        text: `${STOCKPULSE_SYSTEM_PROMPT}\n\nUser question: ${question}`
                    }
                }
            ]
        })
    );

    return server;
};
