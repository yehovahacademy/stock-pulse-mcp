import axios from "axios";

// All data comes from the StockPulse backend (which uses Twelve Data / Finnhub for US stocks
// and caches prices). Account endpoints need the user's JWT ("Authorization: Bearer <token>");
// the MCP server never logs in itself, it forwards the token of the user who is chatting.

const api = axios.create({
    baseURL: `${process.env.STOCKPULSE_API_URL}/api`,
    timeout: 20000
});

const request = async (path, { token, params } = {}) => {
    try {
        const response = await api.get(path, {
            params,
            headers: token ? { Authorization: `Bearer ${token}` } : undefined
        });
        return response.data;

    } catch (error) {
        if (error.response?.status === 401) {
            throw new Error("StockPulse session expired or invalid, please log in again");
        }
        if (error.code === "ECONNREFUSED") {
            throw new Error("The StockPulse API isn't reachable right now");
        }
        const reason = error.response?.data?.message ?? error.message;
        throw new Error(reason);
    }
};

// GET on behalf of the user who owns `token` (portfolio, watchlist, dashboard)
export const stockpulseGet = async (path, token, params) => {
    if (!token) {
        throw new Error("Not authenticated: no StockPulse token was provided");
    }
    return request(path, { token, params });
};

// GET a public endpoint (quotes, history, insights, news)
export const stockpulsePublicGet = (path, params) => request(path, { params });

// The user's dashboard: holdings valued at live prices with P&L, plus the watchlist with quotes.
// The portfolio and watchlist tools both read it, so "how is my portfolio doing?" needs one
// call instead of one quote per holding. The backend caches prices, so repeat calls are cheap.
export const getAccountDashboard = async (token) => {
    try {
        return await stockpulseGet("/dashboard", token);
    } catch (error) {
        console.error("Error fetching dashboard:", error.message);
        throw new Error(`Failed to fetch account data: ${error.message}`);
    }
};
