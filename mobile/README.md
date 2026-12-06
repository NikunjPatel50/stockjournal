# SwingTradingLog — iOS / Android (Expo)

Native companion app for the SwingTradingLog web journal. Built with Expo Router, Reanimated, and Supabase auth (same account as web).

## Screens

- **Landing** — 3D-style animated hero, feature highlights, sign up / sign in
- **Auth** — Login, signup, email OTP verification
- **Tabs** — Dashboard, Analytics, Journal, Goals, Settings, Feedback

## Setup

```bash
cd mobile
npm install
cp .env.example .env   # add Supabase keys (same as web NEXT_PUBLIC_* vars)
```

## Run on iOS Simulator

**Expo Go (fastest — no native build):**

```bash
npm start
# press i to open iOS simulator, or:
npx expo start --ios
```

**Native dev build (required for full Reanimated perf):**

```bash
npx expo run:ios
```

> **Note:** If `expo run:ios` fails with `No such file or directory: .../Cursor`, your project path contains a space (`Cursor Projects`). Move or clone the repo to a path without spaces (e.g. `~/Projects/stockjournal`) and rebuild.

## Environment

| Variable | Description |
|----------|-------------|
| `EXPO_PUBLIC_SUPABASE_URL` | Same as `NEXT_PUBLIC_SUPABASE_URL` in web `.env.local` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Same as `NEXT_PUBLIC_SUPABASE_ANON_KEY` |

## Project layout

```
app/
  index.tsx          Landing
  login.tsx          Sign in
  signup.tsx         Sign up
  verify.tsx         Email OTP
  (tabs)/            Main app tabs
components/
  landing/Hero3DScene.tsx
  auth/AuthScreenLayout.tsx
lib/
  auth-context.tsx   Supabase session
  supabase.ts
  theme.ts
```
