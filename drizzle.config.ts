import { defineConfig } from "drizzle-kit";
import { databaseUrl, loadEnvFile } from "./lib/database-url";

loadEnvFile();

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl() ?? "",
  },
});
