import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/** @param {string} [envPath] */
export function loadEnvFile(envPath = resolve(root, ".env.local")) {
  if (!existsSync(envPath)) return {};
  const out = {};
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

/** @param {string | undefined} connectionString */
export function parseDatabaseUrl(connectionString) {
  if (!connectionString?.trim()) return null;
  try {
    const url = new URL(connectionString);
    return {
      host: url.hostname,
      port: url.port ? Number(url.port) : 5432,
    };
  } catch {
    return null;
  }
}

export function databaseTargetFromEnv() {
  const env = loadEnvFile();
  return parseDatabaseUrl(env.DATABASE_URL);
}

export { root };