import { createClient } from "./client.ts";
import { openDb, seed } from "./db.ts";
import { createApp } from "./server.ts";

const db = openDb(process.env.DB_PATH || "shop.sqlite");
seed(db);
const port = Number(process.env.PORT || 3000);
createApp(db, createClient()).listen(port, () => console.log(`E-pharmacy example on http://localhost:${port}`));
