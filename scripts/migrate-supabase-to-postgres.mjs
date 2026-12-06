/**
 * One-time data copy from Supabase (service role) into VPS Postgres (DATABASE_URL).
 *
 * Usage:
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... DATABASE_URL=... \
 *     node scripts/migrate-supabase-to-postgres.mjs
 */
import { createClient } from "@supabase/supabase-js";
import pg from "pg";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const databaseUrl = process.env.DATABASE_URL?.trim();

if (!supabaseUrl || !serviceKey || !databaseUrl) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and DATABASE_URL.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const pool = new pg.Pool({ connectionString: databaseUrl });

async function fetchAll(table, select = "*") {
  const rows = [];
  const pageSize = 500;
  let from = 0;
  while (true) {
    const { data, error } = await supabase.from(table).select(select).range(from, from + pageSize - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    if (!data?.length) break;
    rows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

async function listSupabaseUsers() {
  const users = [];
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    if (!data.users.length) break;
    users.push(...data.users);
    if (data.users.length < 200) break;
  }
  return users;
}

async function upsertUsers(users) {
  const client = await pool.connect();
  try {
    await client.query("SET search_path TO better_auth, public");
    for (const user of users) {
      const id = user.id;
      const email = user.email ?? "";
      const name =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        "";
      const emailVerified = Boolean(user.email_confirmed_at);
      await client.query(
        `INSERT INTO "user" (id, email, name, "emailVerified", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
           email = EXCLUDED.email,
           name = EXCLUDED.name,
           "emailVerified" = EXCLUDED."emailVerified",
           "updatedAt" = EXCLUDED."updatedAt"`,
        [
          id,
          email,
          name,
          emailVerified,
          user.created_at ?? new Date().toISOString(),
          user.updated_at ?? new Date().toISOString(),
        ]
      );
    }
  } finally {
    client.release();
  }
}

async function main() {
  console.log("Fetching Supabase auth users…");
  const users = await listSupabaseUsers();
  console.log(`  ${users.length} users`);

  console.log("Fetching app tables…");
  const settings = await fetchAll("user_settings");
  const goals = await fetchAll("goals").catch(() => []);
  const feedback = await fetchAll("feedback_submissions").catch(() => []);
  const leads = await fetchAll("chatbot_leads").catch(() => []);
  const pulses = await fetchAll("trade_pulse_notes").catch(() => []);
  const snapshots = await fetchAll("screener_snapshots").catch(() => []);

  console.log("Importing into Postgres…");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await upsertUsers(users);

    for (const row of settings) {
      await client.query(
        `INSERT INTO public.user_settings (
           id, user_id, full_name, handle, initials, currency, starting_balance,
           risk, customization, display, journal_trades, journal_trades_updated_at,
           last_seen_at, created_at, updated_at
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,$11::jsonb,$12,$13,$14,$15
         )
         ON CONFLICT (user_id) DO UPDATE SET
           full_name = EXCLUDED.full_name,
           display = EXCLUDED.display,
           journal_trades = EXCLUDED.journal_trades,
           journal_trades_updated_at = EXCLUDED.journal_trades_updated_at,
           last_seen_at = EXCLUDED.last_seen_at,
           updated_at = EXCLUDED.updated_at`,
        [
          row.id,
          row.user_id,
          row.full_name,
          row.handle,
          row.initials,
          row.currency,
          row.starting_balance,
          JSON.stringify(row.risk ?? {}),
          JSON.stringify(row.customization ?? {}),
          JSON.stringify(row.display ?? {}),
          JSON.stringify(row.journal_trades ?? []),
          row.journal_trades_updated_at,
          row.last_seen_at ?? null,
          row.created_at,
          row.updated_at,
        ]
      );
    }

    for (const row of goals) {
      await client.query(
        `INSERT INTO public.goals (id, user_id, title, category, category_label, period, metric_type,
           current_value, target_value, start_value, start_date, end_date, status, auto_track,
           completed, daily_rate, unit, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id, row.user_id, row.title, row.category, row.category_label, row.period,
          row.metric_type, row.current_value, row.target_value, row.start_value,
          row.start_date, row.end_date, row.status, row.auto_track, row.completed,
          row.daily_rate, row.unit, row.created_at, row.updated_at,
        ]
      );
    }

    for (const row of feedback) {
      await client.query(
        `INSERT INTO public.feedback_submissions (id, user_id, email, name, category, message, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING`,
        [row.id, row.user_id, row.email, row.name, row.category, row.message, row.created_at]
      );
    }

    for (const row of leads) {
      await client.query(
        `INSERT INTO public.chatbot_leads (id, email, questions, page_path, created_at)
         VALUES ($1,$2,$3::jsonb,$4,$5) ON CONFLICT (id) DO NOTHING`,
        [row.id, row.email, JSON.stringify(row.questions ?? []), row.page_path, row.created_at]
      );
    }

    for (const row of pulses) {
      await client.query(
        `INSERT INTO public.trade_pulse_notes (
           id, user_id, trade_id, ticker, note, primary_signal, pulse_date,
           market_snapshot, news_snapshot, generated_at, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11)
         ON CONFLICT (user_id, trade_id, pulse_date) DO NOTHING`,
        [
          row.id, row.user_id, row.trade_id, row.ticker, row.note, row.primary_signal,
          row.pulse_date, JSON.stringify(row.market_snapshot ?? {}),
          JSON.stringify(row.news_snapshot ?? []), row.generated_at, row.created_at,
        ]
      );
    }

    for (const row of snapshots) {
      await client.query(
        `INSERT INTO public.screener_snapshots (snapshot_key, session_date, payload, updated_at)
         VALUES ($1,$2,$3::jsonb,$4)
         ON CONFLICT (snapshot_key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = EXCLUDED.updated_at`,
        [row.snapshot_key, row.session_date, JSON.stringify(row.payload), row.updated_at]
      );
    }

    await client.query("COMMIT");
    console.log("Done.", {
      users: users.length,
      user_settings: settings.length,
      goals: goals.length,
      feedback: feedback.length,
      chatbot_leads: leads.length,
      trade_pulse_notes: pulses.length,
      screener_snapshots: snapshots.length,
    });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});