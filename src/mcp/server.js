import "../config/env.js";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { getPortfolio } from "../tools/portfolio.tools.js";
import { getWatchlist } from "../tools/watchlist.tools.js";
import {
    getStockQuotes,
    getStockHistory,
    getStockInsights,
    getNews,
    getMarketOverview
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
                    // Compact JSON: indentation would add tokens (and latency) for the model
                    text: JSON.stringify(data)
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
            description: "Get the user's portfolio: every holding valued at live prices with P&L, weight and today's move, plus totals (invested, current value, overall and today's P&L)"
        },
        async (extra) =>
            runTool("Unable to retrieve portfolio", () => getPortfolio(extra.authInfo?.token))
    );


    // WATCHLIST TOOL
    server.registerTool(
        "get_watchlist",
        {
            title: "Get Watchlist",
            description: "Get the stocks on the user's watchlist with today's price and change"
        },
        async (extra) =>
            runTool("Unable to retrieve watchlist", () => getWatchlist(extra.authInfo?.token))
    );


    // MARKET TOOLS (US stocks via the StockPulse API; public data, no user token needed)
    const symbolSchema = z.string().min(1).max(20).describe("US stock ticker, e.g. AAPL");

    server.registerTool(
        "get_stock_quotes",
        {
            title: "Get Stock Quotes",
            description: "Get the latest price, day change, open/high/low and previous close for one or more US stocks. Pass every symbol you need in one call.",
            inputSchema: {
                symbols: z.array(symbolSchema).min(1).max(10).describe("Up to 10 US tickers, e.g. [\"AAPL\", \"MSFT\"]")
            }
        },
        async ({ symbols }) =>
            runTool("Unable to retrieve stock quotes", () => getStockQuotes(symbols))
    );

    server.registerTool(
        "get_stock_history",
        {
            title: "Get Stock History",
            description: "Get daily OHLCV price history for a US stock between two dates, with a summary (change %, period high/low)",
            inputSchema: {
                symbol: symbolSchema,
                from: dateSchema.describe("Start date (YYYY-MM-DD)"),
                to: dateSchema.describe("End date (YYYY-MM-DD)")
            }
        },
        async ({ symbol, from, to }) =>
            runTool("Unable to retrieve stock history", () => getStockHistory(symbol, from, to))
    );

    server.registerTool(
        "get_stock_insights",
        {
            title: "Get Company Insights",
            description: "Get a US company's profile (industry, market cap, IPO), recent analyst buy/hold/sell ratings, and next earnings date",
            inputSchema: { symbol: symbolSchema }
        },
        async ({ symbol }) =>
            runTool("Unable to retrieve company insights", () => getStockInsights(symbol))
    );

    server.registerTool(
        "get_news",
        {
            title: "Get News",
            description: "Get recent news headlines: general market news, or a specific company's news from the last week when a symbol is given",
            inputSchema: {
                symbol: symbolSchema.optional().describe("US ticker for company news; omit for general market news"),
                limit: z.number().int().min(1).max(10).optional().describe("How many headlines (default 6)")
            }
        },
        async ({ symbol, limit }) =>
            runTool("Unable to retrieve news", () => getNews(symbol, limit))
    );

    server.registerTool(
        "get_market_overview",
        {
            title: "Get Market Overview",
            description: "Get today's prices and moves for a list of popular large-cap US stocks, with the biggest gainers and losers"
        },
        async () =>
            runTool("Unable to retrieve market overview", () => getMarketOverview())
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
