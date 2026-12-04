import { getAccountDashboard } from "../services/stockpulse.service.js";

const round2 = (n) => (typeof n === "number" ? Number(n.toFixed(2)) : null);

// Holdings valued at live prices, with totals and P&L (from /api/dashboard)
export const getPortfolio = async (token) => {
    const { summary, holdings, movers, pricesError, generatedAt } = await getAccountDashboard(token);

    return {
        currency: "USD",
        asOf: generatedAt,
        summary: {
            invested: summary.invested,
            currentValue: summary.currentValue,
            pnl: summary.pnl,
            pnlPct: summary.pnlPct,
            dayChange: summary.dayChange,
            dayChangePct: summary.dayChangePct,
            holdingsCount: summary.holdingsCount
        },
        holdings: holdings.map((h) => ({
            symbol: h.symbol,
            name: h.name,
            quantity: h.quantity,
            averageBuyPrice: Number(h.averageBuyPrice),
            invested: h.invested,
            price: h.price,
            value: h.value,
            pnl: h.pnl,
            pnlPct: h.pnlPct,
            dayChangePct: round2(h.dayChangePct),
            weightPct: h.weight
        })),
        topGainerToday: movers?.topGainer?.symbol ?? null,
        topLoserToday: movers?.topLoser?.symbol ?? null,
        ...(summary.missingPrices?.length ? { missingPrices: summary.missingPrices } : {}),
        ...(pricesError ? { pricesError } : {})
    };
};
