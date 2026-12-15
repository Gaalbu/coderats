// Entry point on Vercel. Every /api address is sent here by vercel.json.
import { cloud } from "../db.js";
import { createApp } from "../app.js";
const origin =
  process.env.APP_ORIGIN ||
  "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL;
const app = createApp(await cloud(), { origin });
export default app;
