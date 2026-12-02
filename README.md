# MOTIVE AI — Your Intelligent Personal Car Assistant

**Capstone category:** AI Integration-Based Project (Full-stack web application)

## Project Description
MOTIVE AI is a mobile-first car ownership assistant that combines vehicle management, AI-powered visible damage analysis, dashboard warning-light interpretation, service history, maintenance reminders, repair verification and nearby repair discovery. AI results provide preliminary guidance rather than professional mechanical diagnosis.

## Problem Statement
Car owners often have fragmented maintenance records and limited information about vehicle damage and dashboard warnings. This project centralizes these activities in one secure web application.

## Objectives
- Provide secure vehicle management and persistent service records.
- Integrate Google Gemini for text and image analysis.
- Help owners track maintenance and discover relevant repair services.
- Deliver responsive navigation, validated backend operations and online database storage.

## Project Features
| Feature | Implementation |
|---|---|
| Authentication | Registration, login, logout, password reset, persistent sessions |
| My Garage | Vehicle creation, listing, editing and deletion |
| Damage Scanner | Image upload, AI analysis and saved inspection reports |
| AI Assistant | Vehicle-context conversations and saved chat history |
| Warning Lights | Photo-based warning-light interpretation |
| Repair Finder | Interactive map, distance and service filters |
| Maintenance | Upcoming and overdue service reminders |
| Service History | Service details, costs and invoice uploads |
| Repair Verification | Before/after photo comparison and repair tracking |
| Notifications | In-app alerts and scheduled reminder processing |

## Technology Stack
| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React, TypeScript, Tailwind CSS 4 |
| Backend | Next.js Route Handlers and Server Actions |
| Database | Hosted Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Media | Supabase Storage |
| Artificial intelligence | Google Gemini online API |
| Validation | Zod |
| Mapping | Leaflet, OpenStreetMap, Overpass |
| Deployment target | Vercel |

## Frontend Architecture and Technologies
Next.js App Router separates public landing and authentication pages from protected application routes. React components implement responsive desktop/mobile navigation, forms, image uploads, chat and maps. Server Components retrieve authorized data and client components manage interactive UI.

## Backend Architecture and Technologies
Next.js Route Handlers process AI and external API requests; Server Actions handle validated mutations. The backend checks session identity and vehicle ownership, validates incoming data and parses structured AI results with Zod. AI credentials are never sent to the browser.

```mermaid
flowchart TD
 A[Browser - React UI] --> B[Next.js backend]
 B --> C[Supabase Auth]
 B --> D[Supabase PostgreSQL and Storage]
 B --> E[Google Gemini API]
 B --> F[Maps and vehicle catalog]
 E --> B
```

## Supabase Database Integration
The application is designed to connect to an online Supabase PostgreSQL database rather than SQLite, local PostgreSQL or browser-only storage. SQL migrations create tables, Row Level Security policies, private storage policies and catalog data. Authenticated CRUD operations use the user's session. Media is accessed via signed URLs.

## Database Schema / Tables
| Table | Purpose |
|---|---|
| profiles | User preferences and active vehicle |
| vehicles | User-owned vehicles |
| vehicle_makes | Vehicle brands |
| vehicle_models | Models by make |
| odometer_logs | Mileage records |
| damage_inspections | AI damage reports |
| diagnostic_reports | Warning-light reports |
| ai_conversations | Chat conversations |
| ai_messages | Chat messages |
| service_records | Service and invoice records |
| maintenance_schedules | Maintenance intervals |
| repair_cases | Repair tracking and verification |
| notifications | In-app alerts |
| ai_usage | AI request quotas |

User-owned records are restricted by RLS and ownership checks. Exact relationships, constraints and grants are defined in the SQL migrations.

## Authentication and Authorization
Supabase Auth provides email registration, login, logout, password reset and persistent sessions. The session proxy protects application routes. Server handlers verify identity and ownership; RLS limits private data to its owner. A privileged server-only client supports scheduled tasks and catalog caching; a separate administrator UI is not claimed. File type and size validation, per-user AI quotas, structured error handling and server-only credentials provide additional safeguards.

## API Endpoints and Documentation
| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/scan | Multipart vehicle ID and image; creates inspection |
| POST | /api/assistant | JSON message and optional vehicle/conversation ID |
| POST | /api/warning-light | Multipart vehicle ID and image; creates diagnostic report |
| POST | /api/repairs/[id]/verify | Verify existing repair case |
| GET | /api/places | Nearby repair services with location and filters |
| GET | /api/catalog/makes | Retrieve vehicle makes |
| GET | /api/catalog/models | Retrieve models by make |
| GET | /api/cron/daily | Scheduled reminders, protected by CRON_SECRET |

User-facing routes require authentication. Input validation and ownership checks protect private operations.

## AI Integration Details
- Provider: Google Gemini online multimodal API; no local LLM is required.
- Reported configured model: `gemini-3.5-flash-lite`. Source default: `gemini-2.5-flash`. The effective model is selected through the private AI_MODEL environment variable and has not been independently verified.
- Implementation: `src/lib/ai/provider.ts` invokes the Gemini generateContent REST API with a server-side GEMINI_API_KEY.
- Pipeline: authenticated text/image request → validation and quota check → Gemini request → Zod validation → Supabase persistence → frontend result.
- The provider abstraction supports other configured providers; Gemini is the declared capstone provider.

### Sample Inputs and Outputs
Illustrative assistant request (not a captured live result):
```json
{"message":"My car has a scratch on the front door. What should I do?"}
```
Illustrative response: Inspect the scratch in good lighting. A photo can assist with visible damage assessment, but seek professional inspection if the door does not close properly.

Scanner input: authenticated vehicle ID and JPEG/PNG/WebP image. Successful response shape: `{"id":"<inspection-uuid>"}`. The structured report is saved and displayed on the scan result page.

Official references: [Gemini API documentation](https://ai.google.dev/gemini-api/docs) and [generateContent API](https://ai.google.dev/api/generate-content).

## Project Folder Structure
```text
Motive-AI/
├── src/
│   ├── app/
│   │   ├── (auth)/          Login, registration, password reset
│   │   ├── (app)/           Dashboard and protected features
│   │   ├── api/             Backend endpoints
│   │   └── auth/confirm/    Authentication callback
│   ├── components/          UI components
│   ├── lib/
│   │   ├── ai/              Provider gateway, prompts, schemas
│   │   └── supabase/        Database and authentication clients
│   ├── data/                Vehicle catalog
│   └── proxy.ts             Session management
├── supabase/migrations/     Schema, RLS and storage
├── public/                  Static assets
├── docs/                    Documentation
├── scripts/                 Catalog generation
├── screenshots/             Application evidence
├── .env.example
├── .gitignore
├── package.json
└── README.md
```
This describes the supplied source archive. Repository upload must be completed for all listed files to be available.

## Installation and Setup Instructions
Prerequisites: Node.js (original project uses Node 24), npm, hosted Supabase project and Gemini API key.

```bash
git clone https://github.com/sudhaakhil/Motive-AI.git
cd Motive-AI
npm install
```

Apply SQL migrations in Supabase SQL Editor in chronological order:
1. 0001_schema.sql
2. 0002_rls.sql
3. 0003_storage.sql
4. 0004_seed_catalog.sql
5. 20261115121840_restore_authenticated_app_table_access.sql

Set Supabase Auth Site URL to http://localhost:3000 and permit http://localhost:3000/auth/confirm as a redirect. Copy .env.example to .env.local (PowerShell: `Copy-Item .env.example .env.local`) and fill in private credentials.

```bash
npm run dev
```
Open http://localhost:3000, register, add a vehicle and test the application.

Additional checks:
```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Environment Variables Configuration
| Variable | Purpose |
|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Supabase project URL |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Public client key |
| SUPABASE_SECRET_KEY | Server-only privileged access |
| AI_PROVIDER | gemini |
| AI_MODEL | Configured model identifier |
| GEMINI_API_KEY | Server-only Gemini credentials |
| NEXT_PUBLIC_SITE_URL | Application URL |
| CRON_SECRET | Scheduled endpoint authentication |

Refer to .env.example for the full configuration. Never commit actual environment files, keys or passwords. Rotate exposed secrets.

## Application Screenshots
Actual screenshots are pending. Capture landing page, login/signup, dashboard, garage, scan result, AI assistant, repair map and mobile layout. Store sanitized images in screenshots/ and link them here. Do not include credentials or personal data.

## Testing and Working Evidence
User-provided local logs dated 2 December 2026 show HTTP 200 for /garage, /dashboard, /scan, /assistant, POST /api/scan and the inspection result page. The scanner implementation validates AI output and persists its report before returning success. These logs are supplied evidence, not an independently executed test. Registration, CRUD, other AI routes and production deployment still require verification.

## Deployment Details
Deployment target: Vercel. Import the completed repository, configure private environment variables, deploy and update Supabase Auth site and callback URLs. Vercel Cron uses CRON_SECRET and SUPABASE_SECRET_KEY. Public deployment URL: not yet provided or verified. Local URL: http://localhost:3000.

## Future Enhancements
- Email and push notifications.
- Native applications and OBD-II telemetry.
- Verified workshop availability and quotations.
- Self-service account deletion.

## Limitations
AI results are preliminary; exterior photographs cannot establish internal faults. Workshop discovery depends on external map coverage. Before/after photos cannot prove mechanical repair success. Notifications are currently in-app only.

## References and Documentation
- [Google Gemini API](https://ai.google.dev/gemini-api/docs)
- [Supabase](https://supabase.com/docs)
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Next.js](https://nextjs.org/docs)
- [React](https://react.dev/)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Leaflet](https://leafletjs.com/reference.html)
- [Vercel](https://vercel.com/docs)
