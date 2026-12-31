<div align="center">
  <img src="public/favicon.svg" alt="IdeaFactory icon" width="72" height="72" />
  <h1>IdeaFactory</h1>
  <p><strong>App & Developer Tools Project Idea Generator, Spec Builder, Refiner & Roadmap Planner</strong></p>
  <p>
    Turn a spark of an idea into a clear, buildable software plan—complete with MVP phases,
    data models, starter scaffolds, edge-case checklists, and interactive milestone tracking.
  </p>
</div>

---

## Overview

**IdeaFactory** helps developers, indie makers, and students discover and plan practical apps and developer tools across **16 domains**—from CLI utilities, web apps, browser extensions, and AI workflows to personal finance trackers, creative media tools, and 2D indie games.

It ships as a **React 19 + TypeScript + Tailwind CSS 4** frontend paired with an **Express** backend, supporting:
- **Google Gemini** via the server-side `@google/genai` Interactions API
- **Local models** via [LM Studio](https://lmstudio.ai) (`/v1/chat/completions`)
- **Offline Demo Mode** with 48 curated idea sketches and starter project blueprints when no API key is configured

---

## Workspaces & Features

| Workspace | What you can do |
| --- | --- |
| **Ideas** | Filter by language, skill level, domain group (*Dev Tools & Web Apps* or *Everyday Apps & Games*), goal, and batch size (1–20). Generate fresh batches of short project pitches, save favorites as drafts, or expand any sketch into a full spec. |
| **Spec Builder** | Craft a full project blueprint with custom prompts, practical constraints (e.g., *Offline-First / Local-First*, *Zero-Config Setup*, *Keyboard-First UX*, *Single-File SQLite*), and quick-start presets. |
| **Refiner** | Deep-dive into any saved project to generate **Starter Code & Scaffold**, **Data Model & Storage**, **Edge Cases & UX Pitfalls**, **Step-by-Step Build Plan**, **Launch & Portfolio Kit**, or answers to custom questions. |
| **Saved Ideas** | Browse, search, filter, and bookmark seeded and generated specs in grid or table view, inspect full details, and back up or restore your catalog as JSON (merge, append, or replace). |
| **Roadmap** | Visualize phased MVP timelines on an interactive Gantt-style schedule, check off deliverables with live progress tracking, and export Markdown checklists. |
| **Co-Builder Chat** | Brainstorm trade-offs and implementation details with project context attached across four personas: **Product & UX Strategist**, **Tech Lead & Builder**, **Code & Edge-Case Reviewer**, and **Portfolio & Launch Coach**. |

### Supported Languages & Domains

- **Languages**: TypeScript, Python, JavaScript, Go, Swift, Kotlin, C#, Java, Rust, Ruby, PHP, Dart, Elixir, Lua, GDScript, C++, plus *Any Language*.
- **Dev Tools & Web Apps**: CLI & DevTools, Web Apps & SaaS, APIs & Integrations, AI Tools & Workflows, Data & Visualization, Real-Time & Collaborative Apps, Browser Extensions & Plugins, Automation & Scripting.
- **Everyday Apps & Games**: Everyday Productivity & Utilities, Personal Finance & Budgeting, Health, Fitness & Habit Apps, Creative, Audio & Media Tools, Education & Study Helpers, 2D & Indie Games, Multiplayer & Board Games, Home Automation & IoT.

---

## Quick Start (Local Development)

### Prerequisites

- **Node.js 22.12+** (or 20.19+) and **npm**
- Optional: a **Gemini API key** or a local **[LM Studio](https://lmstudio.ai)** server (not required for offline demo mode)

### 1. Install dependencies & run

```bash
npm ci
npm run dev
```

Open **http://localhost:3000** in your browser. Express serves the `/api/*` backend and mounts Vite middleware for the React frontend in a single command.

> **Demo mode**: Leaving `GEMINI_API_KEY` unset (and `LLM_PROVIDER` unset) automatically enables offline demo mode using the built-in 48-idea sketch pool and starter blueprints.

---

## Configuring AI Providers

### Option A: Google Gemini (Server-Side)

1. Copy the environment template:

   ```bash
   cp .env.example .env
   ```

2. Add your API key to `.env` (keep keys strictly on the server—never in frontend code):

   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   ```

3. Restart the dev server (`npm run dev`).

Configured Gemini model IDs:
- `gemini-helium` *(default)*
- `gemini-3.5-flash-lite`
- `gemini-4-hydrogen`

### Option B: Local Models with LM Studio

1. Open [LM Studio](https://lmstudio.ai), load a chat model, and start the local server (`http://localhost:1234` by default).
2. Add to `.env`:

   ```env
   LLM_PROVIDER="lmstudio"
   # Optional overrides:
   # LMSTUDIO_BASE_URL="http://localhost:1234/v1"
   # LMSTUDIO_MODEL="your-loaded-model-id"
   ```

3. Restart the app. When LM Studio is active, IdeaFactory switches all model pickers (in the top navigation bar, **Ideas**, **Spec Builder**, **Refiner**, and **Co-Builder Chat**) to a dedicated **LM Studio model switcher**—completely separate from the Gemini model picker—with:
   - Live model discovery from your local LM Studio server (grouping **Loaded** and **Downloaded** chat/vision models while filtering out embeddings)
   - One-click **Refresh** to pick up newly loaded models without restarting
   - Optional **Custom Model ID** input and an **Auto** mode that tracks whichever model is loaded in LM Studio

---

## Environment Variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `GEMINI_API_KEY` | Enables server-side Gemini API calls. | Unset (demo mode) |
| `LLM_PROVIDER` | Force `gemini` or `lmstudio`. | Auto-detected |
| `LMSTUDIO_BASE_URL` | OpenAI-compatible LM Studio base URL. | `http://localhost:1234/v1` |
| `LMSTUDIO_MODEL` | Explicit model ID; auto-detects loaded model if blank. | Blank |
| `LMSTUDIO_API_KEY` | Optional Bearer token if LM Studio auth is enabled. | Unset |
| `LMSTUDIO_TIMEOUT_MS` | Request timeout for local generations (ms). | `300000` |
| `PORT` | Port for the Express server. | `3000` |
| `NODE_ENV` | Set to `production` to serve built assets from `dist/`. | Development |
| `DISABLE_HMR` | Set to `true` to disable Vite HMR. | Enabled |

---

## Development & Verification Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express API + Vite dev middleware on port 3000. |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`). |
| `npm test` | Run the Vitest unit test suite once. |
| `npm run build` | Build the production frontend bundle into `dist/`. |
| `npm run preview` | Preview the static frontend build (without Express API). |
| `npm run clean` | Remove generated `dist/` and `server.js` artifacts. |

### Production Build

```bash
npm run build
NODE_ENV=production npx tsx server.ts
```

### API Smoke Checks

```bash
curl http://localhost:3000/api/ideas

curl -X POST http://localhost:3000/api/generate-ideas \
  -H 'Content-Type: application/json' \
  -d '{"domain":"CLI & DevTools","goal":"Learning","count":3}'

curl -X POST http://localhost:3000/api/generate-idea \
  -H 'Content-Type: application/json' \
  -d '{"language":"TypeScript","complexity":"Intermediate","domain":"Web Apps & SaaS"}'
```

---

## API Reference

All endpoints speak JSON and are served by `server.ts`:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/generate-ideas` | Generate 1–20 short idea sketches (`language`, `complexity`, `domain`, `goal`, `count`, `avoidTitles`, `model`). |
| `POST` | `/api/generate-idea` | Generate a complete project specification and save it to the catalog. |
| `POST` | `/api/refine-idea` | Refine an existing idea (`starter_code`, `sql_schema`, `pitfalls_edge_cases`, `implementation_roadmap`, `interview_defense`, or `custom_query`). |
| `POST` | `/api/chat` | Multi-turn co-builder chat with role (`product_strategist`, `tech_lead`, `code_reviewer`, `launch_coach`) and optional project context. |
| `GET` | `/api/llm-status` | Return active provider (`gemini`, `lmstudio`, or `demo`), readiness status, and discovered LM Studio models. |
| `GET` | `/api/lmstudio/models` | Refresh and return available chat/vision models from the configured LM Studio server. |
| `GET` | `/api/ideas` | List all ideas in the current in-memory catalog. |
| `POST` | `/api/ideas` | Add a new idea or draft to the catalog. |
| `POST` | `/api/ideas/import` | Batch import/restore ideas (`merge`, `append`, or `replace`). |
| `PUT` | `/api/ideas/:id` | Update fields or milestone progress on an existing idea. |
| `DELETE` | `/api/ideas/:id` | Remove an idea from the catalog. |

> **Note on storage**: The server stores the catalog in memory initialized from `src/data/seedIdeas.ts`. Use **Export Catalog (JSON)** and **Import Backup (JSON)** in **Saved Ideas** to persist or move your catalog across restarts.

---

## Project Structure

```text
.
├── public/
│   ├── favicon.svg               # Vector app icon & favicon
│   └── favicon.png               # Raster fallback icon
├── server.ts                     # Express API, LLM routing, in-memory catalog
├── src/
│   ├── App.tsx                   # Top-level navigation and shared workspace state
│   ├── main.tsx                  # React entry point
│   ├── index.css                 # Tailwind CSS 4 imports and global styling
│   ├── components/
│   │   ├── IdeasView.tsx         # Quick batch idea generator
│   │   ├── SketchCard.tsx        # Individual idea sketch card
│   │   ├── DraftBadge.tsx        # Draft status badge
│   │   ├── GeneratorView.tsx     # Full spec builder workspace
│   │   ├── RefinerView.tsx       # Deep-dive spec refiner
│   │   ├── RepositoryView.tsx    # Saved ideas catalog + JSON import/export
│   │   ├── ProjectTimelineView.tsx # Interactive Gantt roadmap & milestone tracker
│   │   ├── ChatbotView.tsx       # Context-aware co-builder chat
│   │   ├── IdeaDetailModal.tsx   # Full specification modal & Markdown export
│   │   ├── RequestActivityBar.tsx # Active generation status bar
│   │   ├── MarkdownContent.tsx   # Markdown renderer for AI outputs
│   │   ├── GeminiModelPicker.tsx # Dedicated Google Gemini model picker
│   │   ├── LmStudioModelPicker.tsx # Dedicated LM Studio model switcher with refresh & custom ID
│   │   ├── ModelPicker.tsx       # Provider-aware router between Gemini and LM Studio pickers
│   │   └── Navbar.tsx            # Top navigation bar, provider badge, and LM Studio switcher
│   ├── data/
│   │   ├── seedIdeas.ts          # Starter app & dev-tools catalog (6 projects)
│   │   └── demoSketches.ts       # Offline demo pool (48 ideas across 16 domains)
│   ├── lib/
│   │   ├── sketches.ts           # Prompt builders, domain groups, validation, demo engine
│   │   ├── ideasApi.ts           # Frontend API helpers & catalog import validation
│   │   ├── llm.ts                # Gemini Interactions API & LM Studio client
│   │   ├── timeline.ts           # Duration parsing & milestone schedule math
│   │   └── requestActivity.ts    # Request timing and contextual progress hints
│   ├── types/idea.ts             # Shared TypeScript interfaces and enums
│   └── utils/export.ts           # Markdown, GitHub issue, and JSON export helpers
├── index.html                    # HTML entry point with favicon & OG metadata
├── metadata.json                 # App metadata & capabilities
└── package.json                  # Dependencies and scripts
```
