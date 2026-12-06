-- SwingTradingLog public schema (VPS Postgres, no Supabase auth)

CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.user_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  handle TEXT NOT NULL DEFAULT '',
  initials TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'USD'
    CHECK (currency IN ('USD', 'EUR', 'GBP', 'INR', 'CAD')),
  starting_balance NUMERIC(18, 2) NOT NULL DEFAULT 10000,
  risk JSONB NOT NULL DEFAULT '{}'::jsonb,
  customization JSONB NOT NULL DEFAULT '{}'::jsonb,
  display JSONB NOT NULL DEFAULT '{}'::jsonb,
  journal_trades JSONB NOT NULL DEFAULT '[]'::jsonb,
  journal_trades_updated_at TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS user_settings_updated_at ON public.user_settings;
CREATE TRIGGER user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at();

CREATE TABLE IF NOT EXISTS public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL
    CHECK (category IN ('financial', 'risk', 'habit')),
  category_label TEXT NOT NULL DEFAULT '',
  period TEXT NOT NULL
    CHECK (period IN ('monthly', 'quarterly', 'annual')),
  metric_type TEXT NOT NULL
    CHECK (metric_type IN ('profit', 'win_rate', 'max_loss', 'trade_count', 'streak_days')),
  current_value NUMERIC(18, 4) NOT NULL DEFAULT 0,
  target_value NUMERIC(18, 4) NOT NULL,
  start_value NUMERIC(18, 4) NOT NULL DEFAULT 0,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'on_track'
    CHECK (status IN ('on_track', 'behind', 'achieved', 'breached')),
  auto_track BOOLEAN NOT NULL DEFAULT TRUE,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  daily_rate NUMERIC(18, 4) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS goals_user_id_idx ON public.goals (user_id);
CREATE INDEX IF NOT EXISTS goals_user_period_idx ON public.goals (user_id, period);

DROP TRIGGER IF EXISTS goals_updated_at ON public.goals;
CREATE TRIGGER goals_updated_at
  BEFORE UPDATE ON public.goals
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at();

CREATE TABLE IF NOT EXISTS public.feedback_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Feature request',
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS feedback_submissions_created_at_idx
  ON public.feedback_submissions (created_at DESC);

CREATE TABLE IF NOT EXISTS public.chatbot_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  page_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS chatbot_leads_created_at_idx
  ON public.chatbot_leads (created_at DESC);

CREATE INDEX IF NOT EXISTS chatbot_leads_email_idx
  ON public.chatbot_leads (email);

CREATE TABLE IF NOT EXISTS public.trade_pulse_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  trade_id TEXT NOT NULL,
  ticker TEXT NOT NULL,
  note TEXT NOT NULL,
  primary_signal TEXT NOT NULL
    CHECK (primary_signal IN ('volume', 'price', 'news', 'mixed')),
  pulse_date DATE NOT NULL,
  market_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  news_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, trade_id, pulse_date)
);

CREATE INDEX IF NOT EXISTS trade_pulse_notes_user_pulse_date_idx
  ON public.trade_pulse_notes (user_id, pulse_date DESC);

CREATE TABLE IF NOT EXISTS public.screener_snapshots (
  snapshot_key TEXT PRIMARY KEY,
  session_date DATE NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS screener_snapshots_session_date_idx
  ON public.screener_snapshots (session_date DESC);

CREATE SCHEMA IF NOT EXISTS better_auth;