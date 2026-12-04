import  ai  from "../config/gemini.js";

const delay = (ms) => {
    return new Promise((resolve) => setTimeout(resolve, ms));
};

export const generateResponse = async (prompt) => {

    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {

        try {

            const response = await ai.models.generateContent({
                model: process.env.GEMINI_MODEL,
                contents: prompt,
            });

            return response.text;

        } catch (error) {

            if (error.status !== 503 || attempt === maxAttempts) {
                throw error;
            }

            const waitTime = 1000 * (2 ** (attempt - 1));

            console.error(
                `Gemini overloaded. Retrying in ${waitTime / 1000} seconds...`
            );

            await delay(waitTime);
        }
    }
};