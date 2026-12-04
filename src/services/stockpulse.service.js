import axios from "axios";

// The StockPulse backend reads the user from a JWT ("Authorization: Bearer <token>").
// The MCP server never logs in itself: every call forwards the token of the user
// who is chatting, so each user only ever sees their own data.

const api = axios.create({
    baseURL: `${process.env.STOCKPULSE_API_URL}/api`,
    timeout: 15000
});

// GET request to the StockPulse backend on behalf of the user who owns `token`
export const stockpulseGet = async (path, token) => {
    if (!token) {
        throw new Error("Not authenticated: no StockPulse token was provided");
    }

    try {
        const response = await api.get(path, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return response.data;

    } catch (error) {
        if (error.response?.status === 401) {
            throw new Error("StockPulse session expired or invalid, please log in again");
        }

        const reason = error.response?.data?.message ?? error.message;
        throw new Error(reason);
    }
};
