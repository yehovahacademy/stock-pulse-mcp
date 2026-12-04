import { getAccountDashboard } from "../services/stockpulse.service.js";

const round2 = (n) => (typeof n === "number" ? Number(n.toFixed(2)) : null);

// Watchlist stocks with today's quote (from /api/dashboard)
export const getWatchlist = async (token) => {
    const { watchlist, pricesError, generatedAt } = await getAccountDashboard(token);

    return {
        currency: "USD",
        asOf: generatedAt,
        stocks: watchlist.map((w) => ({
            symbol: w.symbol,
            name: w.name,
            exchange: w.exchange,
            price: w.price,
            change: round2(w.change),
            changePct: round2(w.changePercent),
            addedAt: typeof w.addedAt === "string" ? w.addedAt.slice(0, 10) : w.addedAt
        })),
        ...(pricesError ? { pricesError } : {})
    };
};
