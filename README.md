# MOTIVE AI — Your Intelligent Personal Car Assistant

A mobile-first, AI-powered web app that helps car owners understand vehicle problems, analyse visible damage from photos, manage their vehicles, track maintenance, verify repairs and find nearby repair services on an interactive map.

B.Tech Open Innovation project · Next.js 16 · TypeScript · Tailwind CSS 4 · Supabase · Leaflet/OpenStreetMap · Gemini / Claude / OpenAI (configurable)

> **Honest by design.** The AI gives *preliminary guidance*. It separates what is visible from what is speculation, never invents prices, workshops or ratings, never claims to diagnose internal mechanical faults from an exterior photo, and always puts safety first for brakes, steering, smoke, fuel leaks and overheating.

## Problem statement
Car owners often have fragmented service records and limited information when interpreting visible damage or dashboard warnings. MOTIVE AI brings vehicle records, preliminary AI guidance and maintenance planning into one web application.

## Objectives
- Provide secure personal vehicle management and persistent service records.
- Integrate online Gemini text and image analysis through server-side APIs.
- Help owners track maintenance and find relevant nearby repair services.
- Provide a responsive interface while clearly distinguishing AI guidance from professional diagnosis.

---

## 1. Features

| # | Feature | Status | Where |
|---|---------|--------|-------|
| 1 | Authentication: sign up, login, logout, password reset, protected routes, persistent sessions, profiles | ✅ Implemented | `/login`, `/signup`, `/forgot-password`, `/reset-password`, `src/proxy.ts` |
| 2 | My Garage: add / edit / delete (with confirmation) / list vehicles, active vehicle, vehicle photo, **searchable dependent brand → model dropdowns** | ✅ Implemented | `/garage` |
| 3 | AI Car Damage Scanner: camera or file upload → private storage → vision AI → structured report → save to history | ✅ Implemented | `/scan`, `/scan/[id]` |
| 4 | Personal AI Assistant with vehicle profile + history context, follow-up questions, safety-first handling, saved conversations | ✅ Implemented | `/assistant` |
| 5 | Dashboard warning-light photo analysis | ✅ Implemented | `/warning-lights` |
| 6 | Interactive map + repair finder (location permission, 5/10/25/50 km radius, markers, addresses, distances, directions, specialty filters, listed vs unverified capability) | ✅ Implemented | `/repair-finder` |
| 7 | Maintenance assistant: user-configured intervals, upcoming / overdue | ✅ Implemented | `/maintenance` |
| 7b | Service records with cost, workshop and invoice upload | ✅ Implemented | `/service-history` |
| 8 | Vehicle health history timeline with filters and search | ✅ Implemented | `/history` |
| 9 | Repair verification: original report, mechanic work, after photos, symptom check, AI before/after photo comparison, resolved / unresolved / needs verification | ✅ Implemented | `/repairs/[id]` |
| 10 | In-app notification centre + daily background check (Vercel Cron) | ✅ Implemented (in-app only) | `/notifications`, `/api/cron/daily` |
| — | Email / push notifications | ⏳ Not implemented (clearly marked "unavailable" in Settings) | — |
| — | Self-service account deletion | ⏳ Not implemented (admin deletes the user in Supabase; data cascades) | — |
| — | OBD-II telemetry, audio diagnosis, live roadside dispatch, workshop availability, verified quotes, native apps | 🔭 Future scope | — |

---

## 2. Tech stack & architecture

```
Browser (Next.js client components)
   │  publishable Supabase key only (RLS protects every row)
   ▼
Next.js 16 App Router on Vercel
   ├─ src/proxy.ts ............ refreshes the Supabase session, redirects signed-out users
   ├─ Server Components ....... read data as the signed-in user (RLS)
   ├─ Server Actions .......... validated mutations (zod) — garage, services, maintenance, repairs…
   └─ Route Handlers (/api) ... AI calls (server-only keys), places search, catalog, cron
         │                 │                   │
         ▼                 ▼                   ▼
   Supabase           AI provider          OpenStreetMap Overpass / Google Places (optional)
   (Auth, Postgres,   (Gemini | Claude |   NHTSA vPIC (vehicle catalog)
    Storage, RLS)      OpenAI)
```

Key folders:

```
src/
  app/
    page.tsx                landing page
    (auth)/                 login, signup, forgot/reset password
    (app)/                  every signed-in page (shared sidebar + mobile nav)
      dashboard/ garage/ scan/ assistant/ warning-lights/ repair-finder/
      maintenance/ service-history/ history/ repairs/ notifications/ settings/
    api/                    scan, warning-light, assistant, places, catalog, repairs/[id]/verify, cron/daily
    auth/confirm/           email-link handler (sign-up confirmation, password reset)
  components/               UI kit (monochrome), forms, chat, map, combobox…
  lib/
    ai/                     provider gateway, prompts, zod schemas for AI JSON
    supabase/               browser / server / admin clients
    auth.ts                 requireUser() — the data-access entry point
    catalog.ts places.ts maintenance.ts notifications.ts storage.ts rate-limit.ts validation.ts
  data/india-catalog.ts     curated Indian-market make/model names
supabase/migrations/        0001 schema · 0002 RLS · 0003 storage · 0004 catalog seed
```

---

## 3. Run it locally (Windows 11)

**Prerequisites:** Node.js 24 and npm 11, a free [Supabase](https://supabase.com) account, and one AI API key.

```bash
cd motive-ai
```

```bash
npm install
```

### 3.1 Create the Supabase project

1. Go to supabase.com → **New project** (choose a region near you, e.g. Mumbai).
2. Open **SQL Editor** → **New query**, paste and run each file **in order**:
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_rls.sql`
   3. `supabase/migrations/0003_storage.sql`
   4. `supabase/migrations/0004_seed_catalog.sql`
   5. `supabase/migrations/20261115121840_restore_authenticated_app_table_access.sql`

   (Alternatively, with the Supabase CLI: `supabase link` then `supabase db push`.)
3. **Authentication → URL Configuration**
   - Site URL: `http://localhost:3000` (later your Vercel URL)
   - Redirect URLs: add `http://localhost:3000/auth/confirm` (and later `https://<your-app>.vercel.app/auth/confirm`)
4. (Optional for faster testing) **Authentication → Providers → Email**: turn off "Confirm email" so new accounts can sign in immediately. Keep it on for production.
5. **Project Settings → API Keys**: copy the *Project URL* and the *publishable* key (`sb_publishable_…`). Optionally copy the *secret* key (`sb_secret_…`) for the cron job.

### 3.2 Choose an AI provider

| Provider | `AI_PROVIDER` | Example `AI_MODEL` | Key variable | Notes |
|----------|---------------|--------------------|--------------|-------|
| Google Gemini | `gemini` | `gemini-2.5-flash` | `GEMINI_API_KEY` | Free tier available at aistudio.google.com — easiest for students |
| Anthropic Claude | `anthropic` | `claude-opus-5-5` | `ANTHROPIC_API_KEY` | Needs API credits at console.anthropic.com — **a Claude.ai subscription does not include API credits** |
| OpenAI | `openai` | `gpt-4o-mini` | `OPENAI_API_KEY` | Paid API credits |

The model must accept **text + images**.

### 3.3 Configure environment variables

```bash
copy .env.example .env.local
```

Open `.env.local` in VS Code and fill in the values. **Never paste keys into chat, screenshots, commits or source files.** `.env.local` is git-ignored.

### 3.4 Start

```bash
npm run dev
```

Open http://localhost:3000, create an account, add a vehicle, and try the scanner and assistant.

### 3.5 Useful commands

```bash
npm run lint
```

```bash
npx tsc --noEmit
```

```bash
npm run build
```

```bash
npm run start
```

Regenerate the catalog SQL after editing `src/data/india-catalog.ts`:

```bash
node scripts/generate-catalog-sql.mjs
```

---

## 4. Security

- **No secrets in code.** All keys come from environment variables. `.env.example` has placeholders only; `.env*` files (except the example) are in `.gitignore`.
- **AI calls are server-side only** (`src/lib/ai/provider.ts` is `server-only`). The browser never sees an AI key.
- **Supabase**: the browser uses only the publishable key. Every table has **Row Level Security**: users can read/write only rows where `user_id = auth.uid()`, and child rows must reference a vehicle the user owns (`owns_vehicle()`). The secret key is used only by the cron job and catalog caching, never in the browser.
- **Private storage**: bucket `vehicle-media` is private, limited to 5 MB and JPEG/PNG/WebP/PDF; storage policies allow access only inside the user's own `<user_id>/` folder. Images are shown through short-lived signed URLs.
- **Uploads**: type is checked by file signature (magic bytes) on the server, size limits enforced, photos are re-encoded in the browser (removes EXIF/GPS metadata).
- **Auth checks** on every API route and server action (`requireUser()` / `getUserForApi()`); ownership verified before use.
- **Rate limiting**: per-user daily AI limit enforced atomically in Postgres (`consume_ai_quota`, `AI_DAILY_LIMIT`).
- **Validation**: all forms validated server-side with zod; AI JSON validated with zod before display/saving.
- **Safe errors & logs**: users see friendly messages; logs never contain prompts, images, coordinates or personal data.
- **Prompt-injection hardening**: user and vehicle data are passed to the AI as labelled data; the AI has no tools, so it cannot change data or bypass security.
- **Security headers**: `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (`next.config.ts`).
- **Open-redirect protection** on login and email links; cron endpoint protected by `CRON_SECRET` with constant-time comparison.

---

## 5. Upload to GitHub

Use a fresh repository and check staged files before committing. Never commit actual environment files, keys, user uploads or database exports. The example configuration must be tracked.

```bash
git init
git branch -M main
git check-ignore -v .env.local
git add .
git status --short
git diff --cached --name-only
```

Review the staged contents for credentials before committing. Then create an empty GitHub repository and run:

```bash
git commit -m "Initial MOTIVE AI capstone submission"
git remote add origin https://github.com/YOUR_USERNAME/Motive-AI.git
git push -u origin main
```

Rotate any exposed secret immediately; deleting it from a commit is insufficient.

## 6. Deploy to Vercel

1. vercel.com → **Add New → Project** → import the GitHub repo (framework auto-detected: Next.js).
2. **Environment Variables**: add every variable from `.env.local` (Production + Preview). Set `NEXT_PUBLIC_SITE_URL` to your Vercel URL and add a long random `CRON_SECRET`.
3. Deploy.
4. In Supabase → Authentication → URL Configuration, set the Site URL to the Vercel URL and add `https://<your-app>.vercel.app/auth/confirm` to Redirect URLs.
5. The daily reminder job is defined in `vercel.json` (`/api/cron/daily`, 02:30 UTC). It needs `CRON_SECRET` and `SUPABASE_SECRET_KEY`. Without them, reminders are still generated in-app whenever a user opens the Dashboard or Notifications page.

---

## 7. Historical test & build results (original project README, 15 Nov 2026)

| Check | Result |
|-------|--------|
| `npm install` | ✅ Success |
| `npx tsc --noEmit` | ✅ 0 errors |
| `npm run lint` | ✅ 0 errors, 0 warnings |
| `npm run build` (Next.js 16.4.6, Turbopack) | ✅ Success — 36 routes |
| Production server smoke test | ✅ `/`, `/login`, `/signup`, `/setup` → 200; protected pages redirect (to `/setup` when Supabase is not configured); `/api/*` → 401 without a session; cron → 401 without the secret; security headers present |
| Mobile layout (375 px) of landing and login | ✅ Checked in browser; header wrapping fixed |
| Maintenance due-date logic (6 cases: km/months/fixed date/overdue/upcoming/unknown) | ✅ 6/6 pass |
| NHTSA vPIC catalog API (live) | ✅ Returned 195 car makes and 58 Toyota models |
| OpenStreetMap Overpass API (live) | ⚠️ Not verified — all public servers were at capacity / unreachable during testing. The app retries across servers and shows a "service busy, retry" message |
| Database operations, auth flows, storage uploads | ⚠️ **Not tested** — no Supabase project credentials were available |
| AI requests (scanner, warning lights, assistant, verification) | ⚠️ **Not tested** — no AI API key was available |
| Location permission handling | ⚠️ Implemented (granted / denied / timeout / unsupported + manual coordinates) but not exercised end-to-end, because the page requires sign-in |

**Please run the full flow yourself after adding keys** (sign up → add vehicle → scan → save → assistant → repair finder → maintenance → notifications) and report any errors.

---

## 8. Known limitations

- AI output can be wrong; it is guidance, not a diagnosis. Quality depends on the chosen model and photo quality.
- Vehicle catalog: see [`docs/VEHICLE_CATALOG.md`](docs/VEHICLE_CATALOG.md). No variants/specs are provided (to avoid inventing data).
- Repair places from OpenStreetMap depend on community data: many Indian workshops are missing or lack addresses, phone numbers and service tags. No ratings exist in OSM. "Service listed" only means the map data lists that specialty — it is **not** a confirmation that the shop can repair your car. Google Places (optional, paid) adds ratings but also does not confirm capability.
- Public Overpass servers are shared and sometimes overloaded; for heavy use, run your own Overpass instance or enable Google Places.
- Notifications are in-app only. No email/push delivery is implemented, and the app never claims a notification was delivered.
- The daily cron requires Vercel + `CRON_SECRET` + `SUPABASE_SECRET_KEY`. On the Vercel Hobby plan, cron jobs run once a day at an approximate time.
- Before/after photo comparison works only for cases created from an AI damage inspection, and can never confirm that a mechanical problem is fixed.
- Account deletion is not self-service.

---

## 9. Viva cheat-sheet

- **Why Supabase RLS?** Security is enforced in the database itself, so even if a bug in the UI requested another user's row, Postgres would refuse it.
- **Why server-side AI?** API keys stay secret; we can validate inputs, rate-limit, and validate the AI's JSON with zod before trusting it.
- **How is hallucination limited?** Strict prompts, structured JSON with fields that separate *observation* from *speculation*, confidence levels, zod validation, and UI labels that say "preliminary".
- **How does smart repair matching work?** AI reports must choose a repair category from a fixed list; the Repair Finder maps each category to OpenStreetMap tags and marks each shop as "service listed" or "capability unverified".
- **Why Cache Components / Suspense?** Next.js 16 prerenders the static shell (navigation) and streams the user-specific content, which keeps navigation fast.


## 10. Database schema and Supabase integration

The app uses hosted Supabase PostgreSQL, Auth and private Storage. SQL migrations in `supabase/migrations/` create the following 14 tables:

| Table | Purpose |
|---|---|
| profiles | User preferences and active vehicle |
| vehicles | User-owned vehicles |
| vehicle_makes | Vehicle brands |
| vehicle_models | Models by make |
| odometer_logs | Mileage history |
| damage_inspections | Photo inspection reports |
| diagnostic_reports | Warning light reports |
| ai_conversations | Assistant conversations |
| ai_messages | Conversation messages |
| service_records | Service and invoice records |
| maintenance_schedules | Maintenance intervals |
| repair_cases | Repair tracking and verification |
| notifications | In-app alerts |
| ai_usage | Per-user AI quota |

The authenticated application uses owner-based RLS, not a separate administrator dashboard. The server-only privileged client supports scheduled tasks and catalog caching. See the migrations for exact columns, constraints, grants and policies.

## 11. API endpoints and AI integration

| Method | Route | Input / response |
|---|---|---|
| POST | `/api/scan` | Multipart vehicleId, image, optional note; returns inspection id |
| POST | `/api/warning-light` | Multipart vehicleId, image, optional note; returns report id |
| POST | `/api/assistant` | JSON message, optional vehicleId and conversationId; returns conversationId, reply, safety |
| POST | `/api/repairs/[id]/verify` | Existing repair case ID; returns ok |
| GET | `/api/catalog/makes` | Returns makes |
| GET | `/api/catalog/models` | Query make; returns models |
| GET | `/api/places` | Query lat, lng, radius, category, make; returns places result |
| GET | `/api/cron/daily` | Bearer CRON_SECRET; returns reminder job result |

**AI provider:** Google Gemini, online REST API. Default model in source: `gemini-2.5-flash`. The actual running model is selected by `AI_MODEL` in private environment configuration; confirm it before submission. `src/lib/ai/provider.ts` calls the Gemini `generateContent` endpoint server-side, using `GEMINI_API_KEY`. No local LLM is required.

Scanner pipeline: authenticated request → vehicle ownership and image validation → database-backed quota → private image storage → Gemini multimodal request → Zod validation → insert inspection record → return ID. The assistant includes authorized vehicle context and saves conversation history.

### Illustrative sample input and output (not recorded live evidence)

Assistant request: `{"message":"My car has a visible scratch on the front door. What should I do?"}`

Example response content: Inspect the affected area in good lighting. A photo can help assess visible damage, but a professional inspection is necessary if the door does not close properly. The actual API also returns a conversation ID and safety information.

Scanner input: an authenticated user's vehicle ID and a JPEG/PNG/WebP image. Successful response shape: `{"id":"<inspection-uuid>"}`. The detailed report is stored in Supabase and displayed on `/scan/[id]`.

## 12. Application screenshots and current evidence

### 12.1 Landing Page — MOTIVE AI

The application home page introduces the AI-powered personal car assistant and its vehicle damage analysis, personal assistance and warning-light features.

![MOTIVE AI application landing page](screenshots/MOTIVE-AIhomepage.png)

[View original screenshot](screenshots/MOTIVE-AIhomepage.png)

### 12.2 Additional application evidence

Login, registration, dashboard, garage, scanner results, assistant responses and mobile layout screenshots are pending. Only the uploaded landing page is shown above.


User-provided local server logs dated 2 Dec 2026 show HTTP 200 for `/garage`, `/scan`, `/dashboard`, `/assistant`, `POST /api/scan` and the scan result page. The scan POST implementation calls the configured AI provider, validates the report and inserts a database row before returning success. These logs are user-provided evidence, not a newly executed independent test. Other flows require live verification. No public deployment URL was supplied.

## 13. Future enhancements

Email and push notifications, self-service account deletion, verified workshop availability, OBD-II telemetry and native mobile applications are future scope, not current features.

## 14. References and documentation

- [Google Gemini API](https://ai.google.dev/gemini-api/docs)
- [Gemini generateContent API](https://ai.google.dev/api/generate-content)
- [Supabase documentation](https://supabase.com/docs)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Next.js](https://nextjs.org/docs)
- [Leaflet](https://leafletjs.com/reference.html)
- [Vercel](https://vercel.com/docs)
