# PROJECT: REBIRTH // SUPERSOLDIER

A personal workout tracker themed around Steve Rogers' transformation into Captain America (*Captain America: The First Avenger*, 1943 SSR / Project: Rebirth), featuring:

- **Native iOS App (`ios/ProjectRebirth.xcodeproj`)** — SwiftUI + `AVKit` + Swift `Charts` + `PhotosUI` + haptics. Zero third-party Swift Package dependencies. Includes the animated Vita-Ray Chamber Dial, gym-floor set logging, rest timer, exercise clip/cues briefings, automatic **Vita-Ray PR Celebration**, and direct Photos Library clip/still loading.
- **Desktop SSR Command Center (`web/`)** — Vite + React + TypeScript + Tailwind CSS for rapid exercise entry, CSV/JSON bulk imports, workout blueprint building, transformation logging, and managing your personal movie clips & stills in the **SSR Media Vault**.
- **Shared Package (`shared/`)** — TypeScript types, SSR color tokens, Epley e1RM / PR detection, and the Project: Rebirth rank progression system (`CLASS 4-F` → `The First Avenger`).
- **Supabase Backend (`supabase/schema.sql`)** — Postgres tables + `ssr-media` Storage bucket for instant sync between the Desktop Command Center and your iPhone. Both apps also work immediately offline in **Local Sandbox Mode**.

---

## Quick Start

```bash
# Desktop SSR Command Center (http://localhost:5173)
npm install
npm run web

# Native iOS App (opens in Xcode)
npm run ios
```

In Xcode, select the **ProjectRebirth** target → **Signing & Capabilities** → pick your Apple ID under **Team**, connect your iPhone (or choose an iOS Simulator), and press **⌘R**.

---

## Connecting Supabase (Desktop ↔ iPhone Sync + Single-User Auth)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run [`supabase/schema.sql`](./supabase/schema.sql) (or, if upgrading an existing database, run [`supabase/migrations/001_enable_single_user_auth.sql`](./supabase/migrations/001_enable_single_user_auth.sql)). This creates all tables, authenticated-only RLS policies, and the `ssr-media` storage bucket.
3. Configure single-user authentication in the Supabase Dashboard:
   - Go to **Authentication → Sign In / Providers** and turn **off** *Allow new users to sign up*.
   - Go to **Authentication → Users → Add user → Create new user** and create your single email & password account (mark **Auto Confirm User**).
4. Add your **Project URL** and **Anon Key** from *Project Settings → API*:
   - **Desktop (`web/.env.local`)**:
     ```env
     VITE_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
     VITE_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
     VITE_ALLOWED_EMAIL=you@example.com
     ```
   - **iPhone**: Tap the film icon in the top-right of the **Home** tab, paste your Supabase URL & Anon Key, and sign in with your account email & password.
5. Sign in to the Desktop app (`npm run web`) and click **Seed DB** in the bottom-left sidebar to populate the starter exercises, Camp Lehigh blueprints, and Media Vault slots.
