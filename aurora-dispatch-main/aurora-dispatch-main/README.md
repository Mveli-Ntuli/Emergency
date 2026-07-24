# Zero-Form AVA

**Select. Connect. Dispatch.** — the unified voice-first digital concierge for hotels, lodges, restaurants, and residential properties. Instant live guest-to-staff communication, zero paperwork, and fully signed dockets on every request.

Preview: https://zero-form-aura.lovable.app

## What it does

Zero-Form AVA is a multi-tenant guest & tenant portal built around three category flows:

| Portal | Flow | Output |
| --- | --- | --- |
| 🏨 **Hotels & Lodges** | Pick brand (Town Lodge / City Lodge / Boutique Guest Houses) → pick branch → enter Reception Reference (e.g. `ROOM-302`) | Room service & maintenance docket, signed & exported as PDF |
| 🍽️ **Restaurants & Dining** | Enter table reference (e.g. `TBL-14`) → land in the **Live Dining Companion** | Real-time waiter/kitchen ticket stream with auto-generated order/bill dockets |
| 🏠 **Landlord & Property** | Enter Property Complex + Unit + Lease Reference | Formal tenant maintenance docket |

Every request through any portal auto-populates a structured docket (credentials, location, request details, importance level) and adapts its layout per sector.

## Key features

- **Pre-login Category Gateway** — three portal cards on the landing page; picking one dynamically re-themes the hero backdrop and swaps in category-specific sister text.
- **Brand & Branch routing** — hotel guests drill from brand → branch → reference before unlocking a personalized dashboard.
- **Live Dining Companion** (restaurant only) — quick-action buttons for "Ask for Bill", "Call Waiter", "Kitchen Note / Extra Order", and "Dietary Alert", plus free-form voice/text input. Requests route to the correct staff channel (kitchen vs waiter) and progress through a live status feed (Queued → Seen → On the way → Done).
- **Bi-directional voice** — `getUserMedia` capture with Web Speech transcription; `window.speechSynthesis` follow-up prompts when mandatory slots are missing, with a mute toggle and on-screen fallback card.
- **Severity-driven Document DNA** — Routine (calm indigo), Urgent (amber warning bars), Immediate Threat (red glowing "CRITICAL INCIDENT DOCKET" banner) styling applied to both the live preview and the exported PDF.
- **Never-lose-data persistence** — drafts, signatures, cached PDFs, dining tickets, and the active session (category, brand, branch, reference) all persist in `localStorage`, keyed to the user reference; refreshing the page keeps the guest session intact.
- **Responsive shell** — full-height sticky sidebar on desktop; slide-out drawer + bottom tab bar on mobile with session ref and Sign Out always reachable.
- **Signed PDFs** — canvas signature captured in cyan for display and re-baked in pure `#000000` for legal-grade PDF export via `jspdf`.

## Tech stack

- TanStack Start v1 (React 19, Vite 7, file-based routing under `src/routes/`)
- Tailwind CSS v4 with a custom "Aurora" token set in `src/styles.css`
- `jspdf` for client-side PDF generation
- Web Speech API (`SpeechRecognition` + `speechSynthesis`) for bi-directional voice
- `localStorage` as the source of truth for sessions, drafts, cached PDFs, and dining tickets

## Project layout

```
src/
├─ routes/
│  ├─ __root.tsx              app shell, head metadata, providers
│  └─ index.tsx               routes signed-out → CategoryGateway,
│                             restaurant → DiningCompanion,
│                             hotel/landlord → Dashboard
├─ components/ava/
│  ├─ CategoryGateway.tsx     multi-step pre-login wizard w/ dynamic hero
│  ├─ Dashboard.tsx           hotel & landlord docket workstation
│  ├─ DiningCompanion.tsx     restaurant live guest↔staff channel
│  ├─ DocumentPreview.tsx     severity-styled live docket preview
│  ├─ MicRecorder.tsx         waveform + Web Speech transcription
│  ├─ SignaturePad.tsx        canvas signature w/ #000000 replay
│  └─ Sidebar.tsx             sticky sidebar + mobile drawer + tab bar
└─ lib/ava/
   ├─ auth.ts                 AvaUser type & localStorage session hook
   ├─ directory.ts            hotel brands, branches, category metadata
   ├─ draftStore.ts           per-reference draft + PDF cache
   └─ parser.ts               natural-language slot filler
```

## Constraint

This project is **commercial-only** by design. It does not — and will not — reference police, fire, health, or government agencies. "Immediate Threat" is a service-request severity level, not an emergency-services pivot.

## Local development

```bash
bun install
bun run dev
```
