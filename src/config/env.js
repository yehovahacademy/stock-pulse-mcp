import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Load the project's .env no matter which folder the server is started from
// (MCP clients like Claude Code may launch it from anywhere).
const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });
