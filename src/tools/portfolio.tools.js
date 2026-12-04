import { stockpulseGet } from "../services/stockpulse.service.js";

export const getPortfolio = async (token) => {
    try {

        return await stockpulseGet("/portfolio", token);

    } catch (error) {
        console.error("Error fetching portfolio:", error.message);
        throw new Error(`Failed to fetch portfolio: ${error.message}`);
    }
};
