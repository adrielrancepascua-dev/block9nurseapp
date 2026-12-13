# NursePath: Clinical Reference Tool for Nursing Students

<p align="center">
  <img src="assets/brand/logo-icon.png" alt="NursePath Logo" width="120" height="120">
</p>

<p align="center">
  <img src="assets/brand/logo-wordmark.png" alt="NursePath" width="320">
</p>

<p align="center">
  <strong>A Digital Clinical Reference Companion for Student Nurses</strong>
</p>

<p align="center">
  <em>Reference pack nursepath-v2.4.19 | 2026 | Universidad de Dagupan — Demo / Faculty Review</em>
</p>

---

## Quick Links

- **App:** [block9nurseapp.vercel.app](https://block9nurseapp.vercel.app/)
- **Dashboard (Faculty):** [nursepath-dashboard.vercel.app](https://nursepath-dashboard.vercel.app/)
- **User Guide:** [USER_GUIDE.md](USER_GUIDE.md)
- **IPOPHL Copyright:** Registered April 8, 2026 — Class N Computer Program
- **v3 preview:** [block9nurseapp.vercel.app/v3/](https://block9nurseapp.vercel.app/v3/)

---

## NursePath v3 (preview)

A smaller, calmer shell at `/v3/`, built on the same content files in `/assets`. Three tabs:

- **Today**: ten PNLE items a day, a day streak, missed items that come back the next day (spaced review), and a readiness bar for each MedSurg area. Optional PNLE date countdown.
- **Duty**: one search over IV drugs, OTC drugs, labs, abbreviations and sizes, forgiving of small spelling slips. Six calculators (IV flow rate, BMI, AOG/EDD, pediatric dose, GCS, APGAR). **Make drug study** turns any IV or OTC entry into a drug-study draft in the usual CI format, ready to copy or print.
- **Me**: name, PNLE date, theme, stats, reset.

No sign-in, and nothing leaves the phone. Progress is stored under the `np3_v1` localStorage key. Not yet in v3: vital-signs interpretation, Braden, Rule of Nines (use the current app for those), and progress sync.

Plain HTML, CSS and ES modules with no build step. Code: `v3/js/` (`practice.js` scheduling and streak, `reference.js` search and drug study, `calc.js` calculators, `app.js` screens). Test: `node tests/v3-browser.cjs`.

---

## Executive Summary

**NursePath** is a Progressive Web Application (PWA) developed as a **digital clinical reference tool** for nursing students. Think of it as an interactive pocket reference card — it interprets physiological data against WHO-based and textbook-standard parameters and displays the finding for the student to evaluate. It does not diagnose, prescribe, or make clinical decisions. The student does.

NursePath is currently in **demo / faculty-review** with **Universidad de Dagupan's College of Nursing**. It is not yet formally adopted. Faculty and selected students may use it for classroom demos, sim lab practice, and evaluation ahead of any official rollout.

### What It Does

- Interprets vital sign readings against age-adjusted, pregnancy-aware, and comorbidity-specific reference ranges
- Provides a searchable OTC medication reference with Philippine brand names (including Paracetamol / acetaminophen) and condition safety ratings
- Computes IV flow rates, BMI, AOG/EDD, pediatric dosing, APGAR, GCS, Braden, and Rule of Nines
- Includes lab pocket ranges, a ward abbreviation glossary, and a sizes tray (needles, syringes, cannulas, tubes)
- Operates fully offline after initial load — reliable on hospital wards with limited connectivity
- Google sign-in (Supabase OAuth) with offline device seal after first successful login
- Tracks usage for faculty evaluation via Supabase, including the signed-in email, only after the student consents

### What It Does Not Do

- It does not store any vital sign values entered by students
- It does not diagnose patients or recommend specific interventions
- It does not replace the clinical instructor's judgment or the hospital's protocols

---

## Intended Use

While in demo, NursePath is intended for classroom demos, sim lab practice, and supervised evaluation — not as an officially adopted ward tool. Treat outputs the same way you would a pocket drug handbook or vital signs reference card: helpful context, never a substitute for your Clinical Instructor or hospital protocols.

All outputs are framed as reference findings — not clinical orders. The student's own assessment and their Clinical Instructor's guidance always take precedence.

> **Reference tool, not decision maker. The student is always the clinician.**

---

## Features

### 🩺 Vital Signs Interpretation Engine
- Heart rate and respiratory rate under 18 years use the Fleming 2011 1st–99th centiles. From age 13, blood pressure uses the adult categories. From age 1 to under 13, a reading at or above 140/90 is stage 2 on the 2017 AAP table. A lower pediatric blood pressure needs a height percentile, which this tool does not collect.
- Pregnancy note when blood pressure meets the hypertension-in-pregnancy threshold (140/90) or severe-range hypertension (160/110)
- Comorbidity-aware context notes: Hypertension, Diabetes, Asthma, COPD, CKD
- Output language uses "SIM ALERT", "Simulation Finding", and "Ref Note" framing — never clinical orders
- Real-time analysis via `liveAnalyze()` and explicit generation via `simulateVitalSigns()`
- Teaching content isolated in `assets/tool-content.js` (`window.NursePathToolContent` namespace)

### 💊 OTC Medication Reference
- Philippine OTC entries (about 35), including DOH-recognized herbals such as lagundi and sambong
- Paracetamol is listed as "Paracetamol (Acetaminophen)"; search matches either name
- Condition-specific safety ratings (Safe / Caution / Contraindicated)
- TLDR and expanded detail tabs per medication
- Drug class, mechanism of action, pharmacokinetics, nursing considerations
- Includes DOH-recognized Philippine herbal medicines
- Copy-to-clipboard quick reference feature
- Core logic in `assets/ui-helpers.js` (`window.NursePathUIHelpers` namespace)

### 💉 IV Flow Rate Calculator
- mL/hr: `Volume (mL) ÷ Time (hours)`
- gtt/min: `(mL/hr ÷ 60) × Drop Factor`
- Supports drop factors: 10, 15, 20, and 60 gtt/mL

### 🤰 AOG & EDD Calculator
- Naegele's Rule: `LMP + 280 days = EDD`
- Weeks and days breakdown with trimester determination
- Pregnancy milestone tracker (viability, trimesters, screening windows)

### ⚖️ BMI Calculator
- Standard formula: `Weight (kg) ÷ Height (m)²`
- WHO category classification with color-coded output

### 📴 Offline Capability
- Full PWA. The service worker is cache-first: a saved copy is served immediately, then refreshed in the background when the network is available (`sw.js`, cache `nursepath-v2.4.19`)
- Works on hospital wards after first load — no Wi-Fi required
- Usage events queue locally and sync to Supabase automatically on reconnect

### Lab ranges, abbreviations, and sizes
- **Labs:** adult pocket ranges with high/low meaning and how the specimen is drawn
- **Abbreviations:** A–Z glossary, including a "Do not use" group for short forms that should be written out
- **Sizes:** needles, syringes, IV cannulas, and common tubes
- **Tools hub:** Duty mode for fast calculators, Study mode for a lesson and quiz on the same tool

### 👻 Auth (Google + offline seal)
- Primary: Google sign-in via Supabase OAuth (any Google account)
- After first online sign-in, identity is sealed on-device for offline use
- Email fallback remains available for rollback / non-Workspace accounts
- See [GOOGLE_OAUTH_SETUP.md](GOOGLE_OAUTH_SETUP.md)
- Emergency reset: tap the NursePath logo 5 times to clear local identity

### 📈 Usage Analytics
- Event types: `session_start`, `session_end`, `feature_open`, `feature_use`, `result_generated`, `copy_reference`, `help_opened`, `error_shown`
- Action-based telemetry — not per keystroke, and never the vital-sign numbers a student types
- Local queue first (`nursepath_usage_queue_v1`) with batch sync to Supabase
- Consent is required before sign-in. The checkbox states that events include the signed-in email, features opened, and session length. It is not anonymous.
- Session IDs, duration tracking, and CSV export for faculty reporting
- Faculty dashboard: [nursepath-dashboard.vercel.app](https://nursepath-dashboard.vercel.app/) (unique students are grouped by email)

---

## Technical Architecture

### Development Approach

Developed using AI-assisted programming, combining the developer's nursing education background with AI coding assistance.

| Component | Responsibility |
|---|---|
| Content Selection & Requirements | Rance Adriel M. Pascua, BSN Student |
| Clinical Formula Verification | Rance Adriel M. Pascua, BSN Student |
| Feature Planning & Design | Rance Adriel M. Pascua, BSN Student |
| Code Implementation | Assisted by Claude (Anthropic) & GitHub Copilot |
| Testing & Review | Rance Adriel M. Pascua, BSN Student |

### Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript (`index.html`, `css/styles.css`, `js/script-1.js`–`script-5.js`) |
| Styling | `css/styles.css` (some Tailwind-style class names remain in the markup) |
| Clinical logic | Vitals and OTC data in `js/script-4.js`; calculators in `assets/clinical-calculators.js` |
| Reference data | `assets/lab-values.js`, `assets/abbreviations.js`, `assets/sizes.js` |
| UI helpers | `assets/ui-helpers.js` (OTC detail sheet) |
| Offline | Service worker, cache-first with background refresh (`sw.js`) |
| Analytics | Supabase `usage_events` (includes `user_email` after consent) |
| Auth | Google via Supabase, then a local device seal (`nursepath_user`) |
| Hosting | Vercel (repo root is production; `/v3/` is the new shell in preview) |

### File Structure

```
/
├── index.html                  # App shell, tabs, forms
├── css/styles.css              # Layout, phone tab bar, light theme
├── sw.js                       # Service worker (cache nursepath-v2.4.19)
├── manifest.json               # PWA manifest
├── js/
│   ├── script-1.js             # Early auth/theme flags
│   ├── script-2.js             # Theme and settings sheet
│   ├── script-3.js             # Auth, consent, usage queue
│   ├── script-4.js             # Vitals engine, OTC list, tab switching
│   └── script-5.js             # Service-worker update logging
├── assets/
│   ├── clinical-calculators.js
│   ├── tool-content.js         # Guides and lessons
│   ├── study-drills.js
│   ├── lab-values.js
│   ├── abbreviations.js
│   ├── sizes.js
│   └── ui-helpers.js           # OTC detail sheet
├── v3/                         # NursePath v3 shell (Today / Duty / Me), reuses /assets data
└── dashboard/                  # Faculty dashboard (React + Vite + Supabase)
```

---

## Content Sources

All clinical reference content is derived from standard nursing textbooks and recognized guidelines:

- Brunner & Suddarth's Textbook of Medical-Surgical Nursing (14th Edition)
- Kozier & Erb's Fundamentals of Nursing (11th Edition)
- Lippincott's Nursing Drug Guide
- Pillitteri's Maternal & Child Health Nursing
- Philippine National Drug Formulary
- WHO BMI Classification Guidelines
- WHO Vital Signs Reference Ranges
- DOH Traditional Medicine Guidelines

---

## Current Status

| Phase | Status | Description |
|---|---|---|
| Development | ✅ Complete | Core features implemented and tested |
| Internal Testing | ✅ Complete | Developer and peer review complete |
| IPOPHL Registration | ✅ Complete | Filed April 8, 2026 — Class N Computer Program |
| Faculty Review | 🔄 In Progress | Demo shared with College of Nursing faculty |
| **University Adoption** | ⏳ **Not yet** | Still in demo — not formally adopted |
| Student Feedback | 🔄 In Progress | Gathering feedback from demo users |
| Formal Rollout Planning | ⏳ Pending | Depends on faculty evaluation outcomes |

---

## Access & Setup

### Student Access

1. Open [block9nurseapp.vercel.app](https://block9nurseapp.vercel.app/)
2. Sign in with Google (or use email on this device if shown)
3. Check the consent box. It is required. It says tracking includes your signed-in email, features opened, and session length — not vital signs or patient details.
4. Tap **Continue with Google**
5. Accept the academic companion agreement (remembered on this device for 30 days)
6. Install as a PWA for best offline experience

**Install instructions:**
- **Android (Chrome):** Three-dot menu → Install app / Add to Home Screen
- **iOS (Safari):** Share icon → Add to Home Screen
- **Desktop:** Install icon in the browser address bar

### Faculty Dashboard Access

Contact the developer or faculty lead for dashboard credentials. Do not share access credentials.

Dashboard URL: [nursepath-dashboard.vercel.app](https://nursepath-dashboard.vercel.app/)

---

## Supabase Setup (For Developers)

### Required Environment Variables

```
VITE_SUPABASE_URL=your_project_url
VITE_SUPABASE_ANON_KEY=your_anon_key
```

> Faculty sign in with Google. Run `dashboard/supabase/2026-12-lock-down-student-data.sql` after the SQL below, then add faculty emails to `public.faculty_admins`.

### SQL Setup (Run in Supabase SQL Editor)

```sql
-- 1) Email auth log
create table if not exists public.auth_email_log (
  id bigint generated by default as identity primary key,
  email text not null,
  status text not null,
  reason text,
  timestamp timestamptz not null default now()
);
alter table public.auth_email_log enable row level security;
drop policy if exists "allow anon insert auth_email_log" on public.auth_email_log;
create policy "allow anon insert auth_email_log"
on public.auth_email_log for insert to anon, authenticated with check (true);

-- 2) Usage events
create table if not exists public.usage_events (
  id bigint generated by default as identity primary key,
  event_id uuid not null default gen_random_uuid(),
  user_email text,
  session_id uuid,
  feature text not null,
  action text not null,
  meta jsonb not null default '{}'::jsonb,
  timestamp timestamptz not null default now(),
  online boolean,
  duration_ms integer
);
alter table public.usage_events enable row level security;
drop policy if exists "allow anon usage insert" on public.usage_events;
create policy "allow anon usage insert"
on public.usage_events for insert to anon, authenticated with check (true);
-- Reading usage data is faculty-only: see dashboard/supabase/2026-12-lock-down-student-data.sql

-- 3) Indexes
create index if not exists usage_events_timestamp_idx on public.usage_events (timestamp desc);
create index if not exists usage_events_feature_action_idx on public.usage_events (feature, action);
create index if not exists usage_events_user_email_idx on public.usage_events (user_email);
create index if not exists usage_events_session_id_idx on public.usage_events (session_id);
create index if not exists auth_email_log_timestamp_idx on public.auth_email_log (timestamp desc);
create index if not exists auth_email_log_email_idx on public.auth_email_log (email);
```

### Verification Queries

```sql
-- Tables exist
select table_name from information_schema.tables
where table_schema = 'public' and table_name in ('auth_email_log', 'usage_events');

-- RLS enabled
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename in ('auth_email_log', 'usage_events');

-- Policies exist
select schemaname, tablename, policyname, roles, cmd from pg_policies
where schemaname = 'public' and tablename in ('auth_email_log', 'usage_events');
```

### Demo Reporting Queries

```sql
-- Top features used
select feature, action, count(*) as events
from public.usage_events
group by feature, action order by events desc;

-- Average session duration
select avg(duration_ms)::bigint as avg_session_ms
from public.usage_events
where feature = 'session' and action = 'session_end' and duration_ms is not null;

-- Distinct users
select count(distinct user_email) as users
from public.usage_events where user_email is not null;
```

---

## Important Notices

### For Students

NursePath is a reference tool — use it the way you would use a pocket drug handbook or vital signs card. The app shows you what the textbook says about a set of values. What you do next is your clinical call, verified by your Clinical Instructor.

- Never input patient names, initials, room numbers, or any identifying information
- Your CI's guidance and the hospital's protocols always take precedence
- Vital sign values you enter are never stored on any server
- Usage tracking is not anonymous. After you consent, events sent to Supabase include your signed-in email, the feature you opened, and session length. They do not include vital-sign numbers or anything you type into a calculator.

### For Developers / Contributors

- Do not use this codebase for production clinical decision support without formal regulatory review
- The open Supabase insert policy (`with check (true)`) is acceptable for a supervised demo — tighten it before any public production deployment
- Keep telemetry payloads small: store counts, status, and categories — never raw patient values
- Periodically archive or delete old telemetry records

---

## Intellectual Property

**Copyright:** © 2025–2026 Rance Adriel M. Pascua
**IPOPHL Registration:** Class N — Computer Program | Filed April 8, 2026
**License:** Academic Use — See [LICENSE.txt](LICENSE.txt)

This software is the intellectual property of Rance Adriel M. Pascua. Non-commercial academic use is permitted. Commercial use, redistribution, or modification requires written permission. Attribution is required in any derivative works.

---

## Contact

**Developer:** Rance Adriel M. Pascua
**Program:** Bachelor of Science in Nursing
**Institution:** Universidad de Dagupan
**Email:** adrielrancepascua@gmail.com
**Academic Year:** 2025–2026

---

<p align="center">
  <em>NursePath — Built by a nursing student, for nursing students.</em><br>
  <em>© 2025–2026 Rance Adriel M. Pascua | Universidad de Dagupan | IPOPHL Registered</em>
</p>
