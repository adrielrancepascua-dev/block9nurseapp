# NursePath — Faculty dashboard guide

This document is for **nursing faculty and program staff** who review pilot usage from the NursePath student PWA. The dashboard is a separate web app that reads aggregated events from **Supabase** (typically the `usage_events` table).

---

## 1. What this dashboard is for

- View **how often** students open features, session counts, and rough **time in app**.
- **Filter** and inspect individual events for pilot QA.
- **Export** raw events to CSV for grading, IRB documentation, or archival reports.

It does **not** replace your learning management system or gradebook unless you choose to import exports manually.

---

## 2. Before you log in

### Environment variables (hosting or local)

The dashboard needs a Supabase project that receives events from the PWA:

| Variable | Purpose |
|----------|---------|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon (public) key |

Create `.env.local` in the dashboard project root for local runs (see `README.md`). On **Vercel** or similar, set the same names in the project settings and redeploy.

**Security**

- Never commit `.env.local` or real keys to git.
- Faculty sign in with Google through Supabase Auth. Only emails listed in `public.faculty_admins` can read usage data. The database enforces this, not the browser.
- Run `supabase/2026-12-lock-down-student-data.sql` once. It removes the old anon `SELECT` access to student emails.
- Add faculty: `insert into public.faculty_admins(email) values ('name@school.edu.ph');` (lowercase).
- In Supabase → Authentication → URL Configuration, add the dashboard URL to the redirect allow list.

---

## 3. Signing in

1. Open your deployed dashboard URL (or `npm run dev` locally).
2. Tap **Continue with Google** and use the account the coordinator added to the faculty list.
3. If the screen says your account is not on the list, ask the coordinator to add it.

If sign-in works but all metrics are zero, check that the PWA and dashboard use the same Supabase project.

---

## 4. Pages and how to use them

### Overview

- **Summary metrics** — Unique students (by `@cdd.edu.ph` email), sessions, feature usage, average session duration.
- **Charts** — Recent daily trend and distribution of top features.

Use this page for a **quick health check** of the pilot (“Are students actually using the tool this week?”).

### Analytics

- **Time range** and filters (feature, user search).
- **Event list** with deduplication options to reduce noise.

Use this when you need **examples of behavior** or to debug a specific date range.

### Users

- **Per-student rollups** — One row per `@cdd.edu.ph` email: sessions, last active, features touched, total session time.
- Students accept the **simulation mode agreement** in the PWA; it remains valid for **30 days** before re-acknowledgment.

Use this to identify **heavy vs light** participation or inactive accounts.

### Export

- Downloads a **CSV** of `usage_events` (large exports may be capped; see `README.md` known limitations).

Use this for **offline analysis**, sharing with a statistician, or records retention.

---

## 5. Interpreting the data

- **feature** / **action** fields describe what happened (e.g. opening a module vs running a calculation). Exact strings match what the PWA emits.
- **user_email** identifies the signed-in CDD student (`@cdd.edu.ph`). The Users page groups strictly by email; legacy events without email are excluded from that table.
- **meta** is JSON; the export includes it for context (counts, categories—**not** raw patient data if students followed instructions).
- **timestamp** is server or client time depending on insert path; use ranges, not single-second precision, for research reporting.

---

## 6. Operational checklist

1. Confirm PWA and dashboard point to the **same** Supabase project.
2. Run or verify SQL from the **main NursePath README** (`usage_events`, indexes, RLS).
3. Run `supabase/2026-12-lock-down-student-data.sql` and add faculty emails to `faculty_admins`.
4. After a pilot wave, **download exports** before trimming old rows if you use retention limits.

---

## 7. Support and code

- Developer setup, scripts, and stack: **`README.md`** in this repository.
- PWA behavior, consent, and student-facing flow: **block9nurseapp** repository (`USER_GUIDE.md` and root `README.md`).
