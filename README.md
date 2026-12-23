<div align="center">
  <img src="./public/app-icon.png" alt="NIGAR — AI Headhunter & Career Agent" width="112" height="112" />

  <h1>NIGAR — AI Headhunter & Career Agent</h1>

  <p>
    <strong>Stop guessing what recruiters want. Land stronger offers faster.</strong><br />
    Your trilingual (<strong>Azerbaijani <code>AZ</code></strong> · <strong>Russian <code>RU</code></strong> · <strong>English <code>EN</code></strong>) AI headhunter, ATS CV studio, Baku &amp; remote job intelligence engine, interview coach, and human-in-the-loop Google Workspace outreach assistant.
  </p>

  <p>
    <a href="https://nigar-headhunter.ai.studio/">
      <img src="https://img.shields.io/badge/LIVE_APP-nigar--headhunter.ai.studio-0f766e?style=for-the-badge" alt="Try NIGAR Live" />
    </a>
  </p>

  <p>
    <strong><a href="https://nigar-headhunter.ai.studio/">🚀 Launch Live App → nigar-headhunter.ai.studio</a></strong>
  </p>
</div>

---

## Why Use NIGAR?

Most AI career tools hand you generic templates, invent fake metrics on your resume, and spam recruiters on your behalf. **NIGAR** works like an elite personal headhunter built specifically for the **Azerbaijan & global remote market**:

| Advantage | What You Get |
| :--- | :--- |
| **Zero-Hallucination CVs** | Every bullet, skill gap, salary anchor, and cover letter is strictly grounded in your verified profile facts — then exported as a clean, selectable-text **ATS PDF**. |
| **Live Market & Salary Intelligence** | Pulls real openings from `busy.az`, `remotive.com`, and Google Search grounding, visualizes **D3 Quarterly Salary Trends** (`AZN`/`USD`), and maps **Industry × Role** skill demand. |
| **Win the Negotiation & Interview** | Generate live-call and email counter-offer scripts anchored to market data, drill Baku-specific **STAR** answers, and turn post-interview notes into structured lessons. |
| **Human-in-the-Loop Outreach** | Drafts Gmail applications, triages replies for scam flags, and proposes Google Calendar slots — **nothing is ever sent or booked without your explicit confirmation**. |
| **Trilingual & Privacy-First** | Switch `AZ` / `RU` / `EN` instantly. Your workspace lives in your browser, OAuth tokens stay strictly in memory, and **Delete User Data** wipes everything in one click. |

👉 **Try it right now at [https://nigar-headhunter.ai.studio/](https://nigar-headhunter.ai.studio/).**

---

## Live Walkthrough Videos

All walkthrough videos were recorded directly from the running application at `1440×900` resolution. Each demo includes an inline animated preview alongside downloadable/playable **MP4 (H.264)** and **WebM** recordings in [`./docs/media/`](./docs/media/).

### 1. Bilingual Career HQ, AI Career Advice, D3 Skill Heat Map & Career Roadmap
> Switching `AZ` / `RU` live in the header, navigating **Career HQ**, generating **Top 3 Skill Gaps & Recommended Courses**, running the **D3 Skill Market Density Heat Map**, and filtering the **Career Roadmap** vertical timeline.

![Demo 1 — Profile, AI Career Advice, D3 Heatmap & Career Roadmap](./docs/media/demo-01-profile-roadmap-heatmap.gif)

- **Watch full resolution:** [MP4 (`demo-01-profile-roadmap-heatmap.mp4`)](./docs/media/demo-01-profile-roadmap-heatmap.mp4) · [WebM (`demo-01-profile-roadmap-heatmap.webm`)](./docs/media/demo-01-profile-roadmap-heatmap.webm)

---

### 2. ATS Documents Studio, Saved Job Status Filters, D3 Salary Trends & Salary Negotiation Script
> Switching CV versions (`v1` ↔ `v2`) in **Documents Studio**, filtering saved vacancies across `All / Applied / Interviewing / Offer`, loading the **D3 Quarterly Salary Trends** band chart, and generating a chart-anchored **Salary Negotiation Script** (Live Call + Email tabs).

![Demo 2 — Documents Studio, Saved Job Filters, D3 Salary Trends & Negotiation Script](./docs/media/demo-02-documents-jobs-salary.gif)

- **Watch full resolution:** [MP4 (`demo-02-documents-jobs-salary.mp4`)](./docs/media/demo-02-documents-jobs-salary.mp4) · [WebM (`demo-02-documents-jobs-salary.webm`)](./docs/media/demo-02-documents-jobs-salary.webm)

---

### 3. Interview Prep Checklist, Mock Google Calendar, Key Lessons Learned & Data Privacy Reset
> Checking off interview prep tasks, reviewing **Mock Interview Google Calendar** blocks and AI **Key Lessons Learned** post-interview debriefs, inspecting **Gmail Outreach & Follow-Up Tracker**, and opening the **Delete User Data** privacy modal from the navigation menu.

![Demo 3 — Interview Prep Checklist, Mock Calendar, Key Lessons Learned & Delete User Data](./docs/media/demo-03-interview-prep-safety.gif)

- **Watch full resolution:** [MP4 (`demo-03-interview-prep-safety.mp4`)](./docs/media/demo-03-interview-prep-safety.mp4) · [WebM (`demo-03-interview-prep-safety.webm`)](./docs/media/demo-03-interview-prep-safety.webm)

---

## Feature Breakdown & Screenshots

### 1. Bilingual Career HQ (`ChatView`)
- **Conversational AI Headhunter (`AZ` & `RU`)**: Powered by `@google/genai` with function calling (`update_candidate_profile`, `generate_ats_document`, `search_real_jobs`, `draft_outreach_email`, `log_follow_up`, and more).
- **Live Tool Event Chips**: Inline badges link generated CVs directly to **Documents Studio** or open email drafts in the confirmation modal.
- **Instant Language Toggle (`AZ | RU`)**: Updates navigation, agent persona copy, and form labels across the entire SPA.

![ChatView — Bilingual Career HQ](./docs/media/01-chat-career-hq.png)

---

### 2. Candidate Profile, Career Roadmap, AI Career Advice & D3 Skill Heat Map (`ProfileView`)
- **Verified Fact Dossier**: Structured editor for work experience, education, certifications, skills, salary expectations, work mode (`onsite` / `hybrid` / `remote`), and deal-breakers, plus **CV Text Parser** and **LinkedIn URL Importer**.
- **Career Roadmap (`CareerRoadmap.tsx`)**: Vertical chronological timeline visualizing employment history, academic degrees, certifications, skill milestones, and the next target career goal — with category filters (`All`, `Experience`, `Education`, `Certifications`, `Skills`) and newest/oldest sorting.

![ProfileView — Career Roadmap Vertical Timeline](./docs/media/02-profile-career-roadmap.png)

- **AI Career Advice (`CareerAdviceCard.tsx`)**: Analyzes your active CV (or profile history) against your target role to identify the **top 3 skill gaps** (prioritized `high` / `medium`) and pairs each gap with curated online courses and direct search links.
- **D3 Job Posting Density Heat Map (`SkillMarketHeatmap.tsx`)**: Cross-tabulates live vacancies (`busy.az`, `boss.az`, `jobsearch.az`, `remotive.com`) into an interactive `Industry × Role` D3 matrix showing posting counts, density percentage scores, and matched skills per cell.

![ProfileView — AI Career Advice & D3 Job Posting Density Heat Map](./docs/media/03-profile-heatmap-career-advice.png)

---

### 3. ATS CV & Cover Letter Studio (`DocumentsView`)
- **Grounded Generation (`AZ` / `RU` / `EN`)**: Builds single-column, ATS-parseable CVs and tailored cover letters referencing only verified facts from your dossier.
- **Version History (`v1`, `v2`, ...)**: Tracks every manual edit, AI regeneration, or job-tailored iteration with instant version switching/restoration.
- **Version-Accurate ATS PDF Export (`/api/cv/pdf` via `PDFKit`)**: Exports the **currently selected CV version** as a clean, selectable-text single-column PDF with automatic versioned filenames (e.g., `Elnur_Aliyev_Product_Manager_Kapital_Bank_v2_ATS_CV.pdf`).

![DocumentsView — ATS CV Studio & Versioned PDF Export](./docs/media/04-documents-ats-studio.png)

---

### 4. Live Job Search, Status Filtering & Compensation Intelligence (`JobsView`)
- **Real Job Feed Aggregation**: Searches live openings from `busy.az`, `remotive.com`, and Google Search grounding, scoring each listing as `Strong Fit`, `Good Fit`, or `Stretch` with missing skill gaps and scam warnings.
- **Saved Job Status Filter (`SavedJobStatusFilter.tsx`)**: Manage saved vacancies with per-card status tracking (`Saved`, `Applied`, `Interviewing`, `Offer`) and one-click filter chips with live counters.
- **AI Salary Negotiation Script (`JobNegotiationScriptPanel.tsx`)**: Generates a personalized **Live Call Script** and **Email Counter-Offer Script** anchored to your experience level, achievements, and live D3 market chart data — complete with employer objection handlers and walk-away guidance.

![JobsView — Saved Job Card & Personalized Salary Negotiation Script](./docs/media/05-jobs-saved-status-filter.png)

- **D3 Quarterly Salary Trends Chart (`SalaryTrendsD3Chart.tsx`)**: Renders an interactive D3 min–median–max compensation band across quarters (`AZN` or `USD`), Year-over-Year change, hover inspection, and source citations.
- **Market Salary Insights & Per-Job Salary Comparison**: Benchmarks `Junior / Mid / Senior` ranges in Azerbaijan and compares your expected salary band against regional standards (`below_market`, `competitive`, `above_market`, `premium`).
- **Automated Job Alerts & Google Calendar Follow-Up Scheduler**: Schedules `interview_prep` and `application_followup` blocks into open Google Calendar slots via confirmation modal.

![JobsView — Market Salary Insights & D3 Salary Trends Chart](./docs/media/06-jobs-d3-salary-trends.png)

![JobsView — Saved Job Status Filter Bar & Listings](./docs/media/12-jobs-filter-and-list.png)

---

### 5. Baku Interview Prep, Checklist, Mock Calendar & Key Lessons Learned (`InterviewPrepView`)
- **Preparation Checklist (`InterviewChecklistCard.tsx`)**: Interactive progress tracker with default tasks (*Research company values*, *Prepare 3–5 STAR stories*, *Draft interviewer questions*, etc.), category filters, and custom user tasks.
- **Mock Interview Google Calendar Scheduler (`MockInterviewCalendarCard.tsx`)**: Recommends open practice slots (`30` / `45` / `60` min) from your connected Google Calendar or lets you pick a custom date/time, syncing via a human-in-the-loop confirmation modal (`CalendarConfirmModal`).
- **Post-Interview Debrief & AI "Key Lessons Learned" (`PostInterviewDebriefCard.tsx`)**: Log company, stage, outcome (`Strong`, `Mixed`, `Challenging`), and raw notes after an interview — NIGAR extracts structured strengths, improvement areas, actionable lessons, and a next-round focus plan.

![InterviewPrepView — Mock Calendar & Post-Interview Key Lessons Learned](./docs/media/07-interview-checklist-calendar-debrief.png)

- **Baku Market Interview Kit & STAR Coach**: Tailored to employer archetypes (`Local Holding / Bank`, `International Corporate`, `Tech Startup`) with `AZ` / `RU` / `EN` question drills, local pitfalls, STAR breakdowns, and AI feedback on user draft answers.

![InterviewPrepView — Baku Market Brief, Preparation Checklist & STAR Guide](./docs/media/08-interview-baku-star-guide.png)

---

### 6. Gmail Outreach, Inbox Triage & Follow-Up Tracker (`OutreachView`)
- **One-by-One Confirmation Gate (`EmailConfirmModal.tsx`)**: Drafts applications and replies locally first; no email is ever sent without reviewing recipient, subject, body, and attached document in the modal.
- **Job Inbox Classifier (`/api/gmail/inbox` & `/api/gmail/analyze`)**: Scans read-only Gmail job threads and classifies replies (`interview_invite`, `offer`, `request_for_info`, `rejection`, `spam_or_scam`) with suggested reply drafts.
- **Follow-Up Schedule Table**: Tracks days since application and enforces ethical pacing (max 2 polite follow-ups after 5–7 business days).

![OutreachView — Gmail Drafts Queue & Follow-Up Tracker](./docs/media/09-outreach-gmail-tracker.png)

---

### 7. Privacy Controls, Delete User Data & Responsive Mobile UI
- **Delete User Data (`DeleteUserDataModal.tsx`)**: Accessible from both the desktop sidebar and mobile navigation drawer (`İstifadəçi məlumatlarını sil` / `Удалить данные пользователя`). After explicit confirmation, signs out of Firebase/Google, clears in-memory OAuth tokens, wipes all localStorage keys (`nigar_career_workspace_v1`, `nigar_career_chat_v1`), and resets the workspace cleanly.
- **Mobile-First Bilingual UI**: Responsive drawer navigation, clean touch targets, and adaptive cards down to `390px` viewports in both `AZ` and `RU`.

| Delete User Data Confirmation Modal | Mobile Responsive UI (`390×844` · `RU`) |
| :---: | :---: |
| ![Delete User Data Modal](./docs/media/10-delete-user-data-modal.png) | ![Mobile Responsive Russian View](./docs/media/11-mobile-responsive-ru.png) |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion |
| **Visualizations** | D3.js (`d3` v7) — Salary Trends band/area chart & Industry × Role Skill Density Heat Map |
| **Backend** | Express (`server.ts` via `tsx`), Node.js |
| **AI & Grounding** | `@google/genai` (`gemini-4-hydrogen` primary with `gemini-3.1-flash-lite` fallback & Google Search grounding) |
| **Document Export** | `PDFKit` single-column ATS PDF generator (`/server/atsPdfGenerator.ts`) |
| **Auth & Workspace** | Firebase Authentication (Google OAuth 2.0 client-side popup, in-memory token only), Gmail API (`gmail.readonly`, `gmail.send`), Google Calendar API (`calendar.events`) |
| **Persistence** | Browser `localStorage` (`nigar_career_workspace_v1`, `nigar_career_chat_v1`, `nigar_ui_lang_v1`) + one-click wipe |

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20`
- **npm** (or **bun**)
- A **Gemini API key** (`GEMINI_API_KEY`)
- *(Optional for Gmail & Google Calendar sync)* A Firebase project with Google Sign-In enabled and Google Workspace OAuth scopes (`gmail.readonly`, `gmail.send`, `calendar.events`)

### Installation

```bash
git clone <your-repo-url>
cd <repo-folder>
npm install
```

### Environment Configuration

Copy `.env.example` to `.env` and fill in your credentials:

```env
# Required for server-side @google/genai calls
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# Base URL where the app is served (defaults to http://localhost:3000 in local dev)
APP_URL="http://localhost:3000"
```

Client-side Firebase & OAuth configuration lives in `firebase-applet-config.json` (gitignored so public pushes stay clean — copy `firebase-applet-config.example.json` and fill in your own Firebase web config). OAuth access tokens (`gmail.readonly`, `gmail.send`, `calendar.events`) are kept **strictly in memory** inside `src/lib/firebaseAuth.ts` and are sent via `Authorization: Bearer <token>` headers only on explicit user actions.

### Running Locally

```bash
# Development server (Express API + Vite middleware on port 3000)
npm run dev

# TypeScript check
npm run lint

# Production frontend build
npm run build

# Production start
npm start
```

Open `http://localhost:3000` in your browser.

---

## Backend API Endpoints (`server.ts`)

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/health` | Health check (`{ ok: true }`) |
| `POST /api/chat` | Bilingual NIGAR agent with Gemini tool calling |
| `POST /api/cv/generate` | Generate tailored ATS CV or Cover Letter (`AZ` / `RU` / `EN`) |
| `POST /api/cv/pdf` | Compile selected CV version into a single-column ATS PDF via PDFKit |
| `POST /api/cv/parse` | Parse pasted raw CV text into structured `CandidateProfile` JSON |
| `POST /api/profile/import-linkedin` | Extract public LinkedIn profile fields into `CandidateProfile` |
| `POST /api/profile/skill-heatmap` | Cross-tabulate live job feeds into Industry × Role skill density matrix |
| `POST /api/profile/career-advice` | Analyze CV + target role for top 3 skill gaps & online courses |
| `POST /api/jobs/search` | Search live vacancies (`busy.az`, `remotive.com`, Search grounding) & score fit |
| `POST /api/jobs/check-alerts` | Check new matching jobs & send alert summary if confirmed |
| `POST /api/jobs/salary-benchmark` | Regional Azerbaijan salary benchmarks (`Junior` / `Mid` / `Senior`) |
| `POST /api/jobs/salary-compare` | Compare expected salary range against market data for a specific job |
| `POST /api/jobs/salary-trends` | Generate quarterly min/median/max compensation series for D3 chart |
| `POST /api/jobs/negotiation-script` | Generate personalized call & email salary negotiation scripts |
| `GET /api/gmail/inbox` | Fetch job-related Gmail inbox messages (`Bearer` OAuth token) |
| `POST /api/gmail/analyze` | Classify employer reply & generate suggested reply draft |
| `POST /api/gmail/send` | Send single confirmed email (`confirmedByUser === true` required) |
| `GET /api/calendar/events` | Fetch upcoming Google Calendar events (`Bearer` OAuth token) |
| `POST /api/calendar/plan` | Propose free Google Calendar slots for interview prep & job follow-ups |
| `POST /api/calendar/mock-slots` | Find open mock interview practice slots (`30` / `45` / `60` min) |
| `POST /api/calendar/schedule` | Create confirmed Google Calendar events (`confirmedByUser === true` required) |
| `DELETE /api/calendar/events/:eventId` | Remove a scheduled Google Calendar event |
| `POST /api/interview/prep` | Generate Baku market brief, STAR guide & role-specific questions |
| `POST /api/interview/feedback` | Critique a user's draft interview answer & provide polished example |
| `POST /api/interview/debrief` | Summarize post-interview notes into **Key Lessons Learned** |

---

## Project Structure

```text
├── server.ts                          # Express API server + Vite dev middleware + Gemini endpoints
├── server/
│   ├── atsPdfGenerator.ts             # PDFKit single-column ATS PDF generator & filename builder
│   ├── calendarClient.ts              # Google Calendar REST API client & open-slot finder
│   ├── gmailClient.ts                 # Gmail REST API client (read-only triage & single-message send)
│   └── nigarSystemPrompt.ts           # Bilingual NIGAR persona & grounding rules
├── src/
│   ├── App.tsx                        # Main workspace shell, navigation, OAuth state & Delete User Data flow
│   ├── types.ts                       # Shared TypeScript domain interfaces
│   ├── lib/
│   │   ├── firebaseAuth.ts            # Firebase Google OAuth popup & in-memory token store
│   │   ├── i18n.ts                    # Full AZ & RU localization dictionary
│   │   └── storage.ts                 # Workspace/chat localStorage persistence & clearAllUserData
│   └── components/
│       ├── ChatView.tsx               # Career HQ chat & tool execution view
│       ├── ProfileView.tsx            # Candidate dossier, CV/LinkedIn import
│       ├── CareerRoadmap.tsx          # Vertical timeline for career milestones
│       ├── CareerAdviceCard.tsx       # Top 3 skill gaps & course recommendations
│       ├── SkillMarketHeatmap.tsx     # D3 Industry × Role job density matrix
│       ├── DocumentsView.tsx          # ATS CV/Cover Letter studio, version history & PDF export
│       ├── JobsView.tsx               # Live vacancy search, saved jobs & status workflow
│       ├── SavedJobStatusFilter.tsx   # Saved jobs filter bar (All / Applied / Interviewing / Offer)
│       ├── MarketSalaryInsightsCard.tsx
│       ├── JobSalaryComparePanel.tsx
│       ├── SalaryTrendsD3Chart.tsx    # D3 min/median/max compensation chart
│       ├── JobNegotiationScriptPanel.tsx
│       ├── JobAlertsCard.tsx
│       ├── CalendarSchedulerCard.tsx
│       ├── InterviewPrepView.tsx      # Baku interview kit & answer coach
│       ├── InterviewChecklistCard.tsx
│       ├── MockInterviewCalendarCard.tsx
│       ├── PostInterviewDebriefCard.tsx
│       ├── OutreachView.tsx           # Gmail drafts, inbox triage & follow-up table
│       ├── EmailConfirmModal.tsx      # Human-in-the-loop email send confirmation
│       ├── CalendarConfirmModal.tsx   # Human-in-the-loop calendar sync confirmation
│       ├── DeleteUserDataModal.tsx    # Destructive confirmation modal for wiping local data
│       └── GoogleSignInButton.tsx
└── docs/media/                        # Screenshots (.png) & demo walkthrough videos (.mp4, .webm, .gif)
```

---

## Security & Human-in-the-Loop Guarantees

- **Strict Grounding**: NIGAR never fabricates employers, metrics, dates, or degrees when authoring CVs or interview scripts.
- **No Silent Sends**: `/api/gmail/send` and `/api/calendar/schedule` reject any request unless `confirmedByUser: true` is explicitly passed from the confirmation modal.
- **Zero Persisted Secrets or OAuth Tokens**: OAuth access tokens exist only in runtime memory and are cleared on sign-out or **Delete User Data**.
- **Complete Local Reset**: **Delete User Data** in the menu clears all stored profile data, documents, saved jobs, debriefs, and chat history in one step.

---

<div align="center">
  <h3>Ready to upgrade your job search?</h3>
  <p>Build your ATS CV, benchmark Baku &amp; remote salaries, prep for interviews, and manage recruiter outreach in one workspace.</p>
  <p><strong><a href="https://nigar-headhunter.ai.studio/">🚀 Open NIGAR Live at nigar-headhunter.ai.studio</a></strong></p>
</div>
