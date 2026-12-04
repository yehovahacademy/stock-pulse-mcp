import { stockpulseGet } from "../services/stockpulse.service.js";

export const getWatchlist = async (token) => {
    try {

        return await stockpulseGet("/watchlist", token);

    } catch (error) {
        console.error("Error fetching watchlist:", error.message);
        throw new Error(`Failed to fetch watchlist: ${error.message}`);
    }
};
