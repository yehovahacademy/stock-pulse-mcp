import { stockpulsePublicGet } from "../services/stockpulse.service.js";

// US market data through the StockPulse backend (Twelve Data / Finnhub, cached server-side).
// Responses are trimmed to what the model needs: fewer tokens = faster answers.

const round = (n, dp = 2) => (typeof n === "number" ? Number(n.toFixed(dp)) : n ?? null);

const fail = (label, error) => {
    console.error(`Error fetching ${label}:`, error.message);
    throw new Error(`Unable to fetch ${label}: ${error.message}`);
};

const toQuote = (q) => ({
    symbol: q.symbol,
    name: q.name,
    exchange: q.exchange,
    price: round(q.price),
    change: round(q.change),
    changePct: round(q.changePercent),
    open: round(q.open),
    high: round(q.high),
    low: round(q.low),
    prevClose: round(q.prevClose),
    asOf: q.updatedAt
});


// QUOTES: one or more symbols in a single call
export const getStockQuotes = async (symbols) => {
    try {
        const list = [...new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean))];
        const quotes = await stockpulsePublicGet("/stocks/symbols", { symbols: list.join(",") });
        const found = quotes.map(toQuote);
        const missing = list.filter((s) => !found.some((q) => q.symbol === s));
        return { currency: "USD", quotes: found, ...(missing.length ? { notFound: missing } : {}) };
    } catch (error) {
        fail("stock quotes", error);
    }
};


// PRICE HISTORY: summary stats plus at most ~60 daily rows
const MAX_ROWS = 60;

export const getStockHistory = async (symbol, from, to) => {
    try {
        const stockSymbol = symbol.trim().toUpperCase();
        const rows = await stockpulsePublicGet("/stocks/historical", { symbol: stockSymbol, startDate: from, endDate: to });

        if (!Array.isArray(rows) || rows.length === 0) {
            return { symbol: stockSymbol, from, to, message: "No trading data in this date range" };
        }

        const first = rows[0];
        const last = rows.at(-1);
        const high = rows.reduce((m, r) => (r.high > m.high ? r : m));
        const low = rows.reduce((m, r) => (r.low < m.low ? r : m));

        // Long ranges are thinned to evenly spaced days (always keeping the last one)
        const step = Math.ceil(rows.length / MAX_ROWS);
        const sampled = rows.filter((_, i) => i % step === 0 || i === rows.length - 1);

        return {
            symbol: stockSymbol,
            currency: "USD",
            from: first.date,
            to: last.date,
            tradingDays: rows.length,
            summary: {
                firstClose: round(first.close),
                lastClose: round(last.close),
                changePct: round(((last.close - first.close) / first.close) * 100),
                periodHigh: { price: round(high.high), date: high.date },
                periodLow: { price: round(low.low), date: low.date }
            },
            ...(step > 1 ? { note: `Showing every ${step}th trading day` } : {}),
            daily: sampled.map((r) => ({
                date: r.date,
                open: round(r.open),
                high: round(r.high),
                low: round(r.low),
                close: round(r.close),
                volume: r.volume
            }))
        };
    } catch (error) {
        fail("stock history", error);
    }
};


// COMPANY INSIGHTS: profile, analyst ratings, next earnings
export const getStockInsights = async (symbol) => {
    try {
        const data = await stockpulsePublicGet("/stocks/insights", { symbol: symbol.trim().toUpperCase() });
        const { profile, recommendations, nextEarnings } = data ?? {};

        return {
            symbol: data?.symbol,
            profile: profile && {
                name: profile.name,
                exchange: profile.exchange,
                industry: profile.industry,
                country: profile.country,
                marketCapUsd: profile.marketCap ? Math.round(profile.marketCap) : null,
                ipo: profile.ipo,
                website: profile.website
            },
            // Latest two months of analyst ratings, enough to show the trend
            analystRatings: (recommendations ?? []).slice(0, 2),
            nextEarnings: nextEarnings ?? null
        };
    } catch (error) {
        fail("company insights", error);
    }
};


// NEWS: market headlines, or one company's news from the last week
export const getNews = async (symbol, limit = 6) => {
    try {
        const params = { limit: Math.min(Math.max(limit, 1), 10) };
        if (symbol) params.symbol = symbol.trim().toUpperCase();
        const items = await stockpulsePublicGet("/news", params);

        return (items ?? []).map((n) => ({
            headline: n.headline,
            summary: n.summary?.length > 280 ? `${n.summary.slice(0, 277)}…` : n.summary,
            source: n.source,
            publishedAt: n.publishedAt,
            url: n.url
        }));
    } catch (error) {
        fail("news", error);
    }
};


// MARKET OVERVIEW: today's quotes for the app's list of popular US stocks
export const getMarketOverview = async () => {
    try {
        const list = await stockpulsePublicGet("/stocks");
        const quotes = list.map(toQuote).filter((q) => q.price !== null);
        const byMove = quotes.filter((q) => q.changePct !== null).sort((a, b) => b.changePct - a.changePct);

        return {
            currency: "USD",
            stocks: quotes.map(({ symbol, name, price, changePct }) => ({ symbol, name, price, changePct })),
            biggestGainers: byMove.slice(0, 3).map((q) => q.symbol),
            biggestLosers: byMove.slice(-3).reverse().map((q) => q.symbol)
        };
    } catch (error) {
        fail("market overview", error);
    }
};
