import { getPortfolio } from "../tools/portfolio.tools.js";

export const registerPortfolioResources = (server) => {

    server.registerResource(
        "user-portfolio",
        "stockpulse://portfolio",
        {
            title: "User Portfolio",
            description: "The StockPulse portfolio holdings of the user making the request",
            mimeType: "application/json"
        },
        async (uri, extra) => {

            try {
                const portfolio = await getPortfolio(extra.authInfo?.token);

                return {
                    contents: [
                        {
                            uri: uri.href,
                            mimeType: "application/json",
                            text: JSON.stringify(portfolio, null, 2)
                        }
                    ]
                };

            } catch (error) {
                console.error("Portfolio resource error:", error.message);
                throw error;
            }
        }
    );
};
