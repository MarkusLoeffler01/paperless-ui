import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const databasePath = join(process.cwd(), "data", "auth.sqlite");

mkdirSync(dirname(databasePath), { recursive: true });

const database = new DatabaseSync(databasePath);

const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const secret =
  process.env.BETTER_AUTH_SECRET ??
  "local-development-secret-for-unser-papierkram-change-before-production";

function getPasskeyOriginConfig() {
  try {
    const url = new URL(baseURL);

    return {
      origin: url.origin,
      rpID: url.hostname,
      rpName: "Unser Papierkram"
    };
  } catch {
    return {
      origin: "http://localhost:3000",
      rpID: "localhost",
      rpName: "Unser Papierkram"
    };
  }
}

export const auth = betterAuth({
  database,
  baseURL,
  secret,
  emailAndPassword: {
    enabled: true,
    autoSignIn: true
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 12
  },
  plugins: [
    passkey({
      ...getPasskeyOriginConfig()
    }),
    nextCookies()
  ]
});
