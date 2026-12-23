# jobhub-fe

Cross-platform Expo React Native client (Web, Android, iOS) for JobHub, connected to `jobhub-api`. Built with **Expo SDK 58**, **Expo Router**, **React 19**, **TanStack Query**, and **Zustand** using **Bun**.

## Requirements

- **Bun** (lockfile: `bun.lock`)
- **Node.js** (compatible with Expo SDK 58)
- Running **`jobhub-api`** instance (default `http://localhost:8000`)

## Getting Started

1. **Install dependencies**

   ```sh
   bun install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` and update the API URL (and optional Google OAuth client IDs):

   ```ini
   EXPO_PUBLIC_API_URL=http://localhost:8000
   EXPO_PUBLIC_MOCK_AUTH=false
   EXPO_PUBLIC_MOCK_MODE=false
   EXPO_PUBLIC_MOCK_HUNTER=false
   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=
   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=
   EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=
   ```

   > When accessing the web dev server from another device over LAN or Tailscale (e.g. `http://100.x.x.x:8081`), set `EXPO_PUBLIC_API_URL` to your host machine's reachable IP (port `8000`) and restart Metro.

3. **Start the development server**

   ```sh
   bun run web
   # or
   bun run android
   bun run ios
   bun run start
   ```

## Core Features & Routes

Routes live in `src/app/`:

- `/` (`index.tsx`): Home workspace overview and Daily Match Deck trigger (dynamic per-plan quota synced with `jobhub-api`).
- `/explore` (`explore.tsx`): Curated job discovery feed with search, category, and per-CV match scoring.
- `/jobs` (`jobs.tsx`): Application pipeline tracker (Scouted, Shortlisted, Applied, Interview, Offer), notes, email drafts, and frozen applied CV snapshots.
- `/agent` (`agent.tsx`): Hunter AI career co-pilot with streaming SSE responses, rich Markdown rendering, PDF CV upload, `@mention` context focus (CV & roles), and inline `cv_updated` / `cv_tailored` / `pipeline_updated` action cards.
- `/cv` (`cv.tsx`): Multi-CV Studio (Role CVs and job-tailored CVs), 1:1 paginated A4 web preview, 4 resume templates, PDF print (Web) / native share sheet (Android/iOS), and AI audit/tailoring.
- `/billing` (`billing.tsx`): Plan management, AI credit wallet balance, ledger, and top-up checkout.
- `/profile` (`profile.tsx`), `/integrations` (`integrations.tsx`): Account profile, job preferences, and connected integrations.
- `/auth`, `/login`, `/register`, `/onboarding`, `/setup-profile`: Authentication and initial profile onboarding flows.

## Project Structure

- `src/app/`: Expo Router file-based routes and root `_layout.tsx`.
- `src/components/`: Reusable UI primitives (atoms, organisms, responsive shell, floating dock, adaptive modals).
- `src/modules/`: Domain modules (`auth`, `billing`, `cv-studio`, `hunter`, `integrations`, `network`, `onboarding`, `pipeline`, `vacancies`) containing types, mappers, API services, hooks, stores, and components.
- `src/services/api/`: HTTP client, query client/keys, and shared API utilities (including non-HTTPS UUID v4 idempotency keys).
- `src/hooks/`: Shared hooks (`use-responsive`, etc.).
- `src/constants/`: Theme tokens, layout presets, and mock data.

## Testing & Quality Gates

```sh
bun test
bunx tsc --noEmit
bun run lint
bunx expo-doctor
```

## Notes

- **Package installation:** Always use `bun expo install <package>` so dependencies resolve to SDK 58-compatible versions.
- **CNG (Continuous Native Generation):** `android/` and `ios/` are not tracked in Git. Configure native settings via `app.json` or Expo config plugins.
- **Companion repos:** Backend API lives in `jobhub-api` (Laravel for Go + PostgreSQL) and the stateless Python scraping worker lives in `jobhub-scraper`.
