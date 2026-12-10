const CONNECTION_ERROR_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "ETIMEDOUT",
  "ECONNRESET",
]);

export function isDatabaseConnectionError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current; depth++) {
    if (typeof current === "object" && current !== null) {
      const code = (current as NodeJS.ErrnoException).code;
      if (typeof code === "string" && CONNECTION_ERROR_CODES.has(code)) {
        return true;
      }
    }
    if (current instanceof Error) {
      if (CONNECTION_ERROR_CODES.has((current as NodeJS.ErrnoException).code ?? "")) {
        return true;
      }
      if (/ECONNREFUSED|connect ETIMEDOUT/i.test(current.message)) {
        return true;
      }
      current = current.cause;
    } else {
      break;
    }
  }
  return false;
}

export function devDatabaseUnreachableHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Database unreachable</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 36rem; margin: 3rem auto; padding: 0 1rem; line-height: 1.5; color: #0f172a; }
    h1 { font-size: 1.25rem; }
    code { background: #f1f5f9; padding: 0.1em 0.35em; border-radius: 4px; }
    pre { background: #0f172a; color: #e2e8f0; padding: 1rem; border-radius: 8px; overflow-x: auto; }
  </style>
</head>
<body>
  <h1>Cannot connect to Postgres</h1>
  <p>Local dev uses <code>DATABASE_URL</code> on <code>127.0.0.1</code> (usually port <code>15432</code>) via an SSH tunnel to the VPS.</p>
  <p>Start the tunnel, then refresh:</p>
  <pre>npm run db:tunnel:start
# or use npm run dev (starts the tunnel automatically)</pre>
</body>
</html>`;
}