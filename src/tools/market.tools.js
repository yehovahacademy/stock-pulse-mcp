
import axios from "axios";

const BASE_URL = "https://api.tejhq.dev/v1";

const api = axios.create({
    baseURL: BASE_URL,
    timeout: 15000,
    headers: process.env.TEJHQ_API_KEY
        ? {
            Authorization: `Bearer ${process.env.TEJHQ_API_KEY}`
        }
        : {}
});


// STOCK QUOTE
export const getStockQuote = async (symbol) => {
    try {
        const stockSymbol = symbol.trim().toUpperCase();

        // Fetch recent historical data
        const to = new Date().toISOString().split("T")[0];

        const fromDate = new Date();
        fromDate.setDate(fromDate.getDate() - 30);

        const from = fromDate.toISOString().split("T")[0];

        const response = await api.get(
            `/ohlcv/nse/${stockSymbol}`,
            {
                params: { from, to }
            }
        );

        const records = response.data.data ?? response.data;

        if (!records || records.length === 0) {
            throw new Error(`No market data found for ${stockSymbol}`);
        }

        // Latest available trading-day record
        return records[records.length - 1];

    } catch (error) {
        console.error("Error fetching stock quote:", error.message);
        throw new Error(`Unable to fetch stock quote: ${error.message}`);
    }
};


// STOCK HISTORY
export const getStockHistory = async (symbol, from, to) => {
    try {
        const stockSymbol = symbol.trim().toUpperCase();

        const response = await api.get(
            `/ohlcv/nse/${stockSymbol}`,
            {
                params: { from, to }
            }
        );

        return response.data;

    } catch (error) {
        console.error("Error fetching stock history:", error.message);
        throw new Error(`Unable to fetch stock history: ${error.message}`);
    }
};


// MARKET SNAPSHOT
export const getMarketSnapshot = async (date) => {
    try {
        const response = await api.get(
            "/snapshot/nse",
            {
                params: { date }
            }
        );

        return response.data;

    } catch (error) {
        console.error("Error fetching market snapshot:", error.message);
        throw new Error(`Unable to fetch market snapshot: ${error.message}`);
    }
};


// CORPORATE ACTIONS
export const getCorporateActions = async (symbol) => {
    try {
        const stockSymbol = symbol.trim().toUpperCase();

        const response = await api.get(
            `/actions/${stockSymbol}`
        );

        return response.data;

    } catch (error) {
        console.error("Error fetching corporate actions:", error.message);
        throw new Error(`Unable to fetch corporate actions: ${error.message}`);
    }
};
