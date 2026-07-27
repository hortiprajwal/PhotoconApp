# PhotoconApp Revamp: AI Photo Journal Agent + Full Stack Modernization

## Summary

PhotoconApp is a MERN-stack photo/memories social app (posts with title/message/image/tags, JWT auth, likes, plain-string comments, search, pagination). This revamp:

1. Adds an **AI Photo Journal Agent** — a personal, agentic layer that captions photos and narrates a user's history over time, coexisting alongside the existing public social feed.
2. Modernizes the entire stack (TypeScript, Vite, TanStack Query, Supabase Storage) and folder structure as the foundation the new feature is built on.
3. Redesigns the UI in a "Modern Minimal" direction (Tailwind + shadcn/ui).
4. Rebuilds Google Login, which is currently dead code built on a deprecated Google library.

## Goals / Non-Goals

**Goals:**
- A genuinely agentic feature (tool-use loop, not a single prompt/response) for photo captioning and personal recaps.
- A modernized, maintainable codebase (TypeScript, current tooling, clean folder structure) as the foundation.
- A redesigned, current-feeling UI.
- Working Google Login.

**Non-Goals (explicitly out of scope):**
- No open-ended chat/conversational interface for the agent.
- No AI personas participating in the public social feed.
- No vector DB / semantic search — structured date/tag queries are sufficient at personal-journal scale.
- No mobile app.
- No e2e test framework.

## Architecture

Four additions to the existing MERN app, all embedded in the current Express server (no new service to deploy):

1. **Supabase Storage** replaces base64-in-MongoDB for images. `PostMessage.selectedFile` changes from a base64 string to a Supabase Storage URL. This is required regardless of AI features (the base64 approach doesn't scale and can't be fed to a vision model as-is), and was chosen over Cloudinary/S3/MinIO because it's free-tier friendly, open-source/self-hostable, and doesn't require adopting Supabase's Postgres/auth (only the Storage module is used).

2. **Captioning Agent** (reactive) — triggered on photo upload. Calls GPT-4o/4.1 vision on the Supabase-hosted image URL, returns a suggested caption/title/tags as an **editable draft** — never auto-published without user review. Failure degrades gracefully: post creation still succeeds with a blank/user-entered caption if the AI call fails or times out.

3. **Recap Agent** (proactive + reactive) — built on the OpenAI Agents SDK, using the user's existing OpenAI API key. Two tools: `searchPosts(dateRange, tags, creator)` and `draftRecap(posts)`. Invoked two ways:
   - **Proactively**: a `node-cron` weekly job runs per active user, generating a digest of the past week automatically.
   - **Reactively**: a "Generate recap" button scoped to a period (e.g., a given month) in the Journal tab — no open-ended chat.
   A failure generating one user's digest is caught/logged and does not stop the cron loop from processing other users.

4. **Digest storage** — a new MongoDB collection holds generated recaps, surfaced in a new "Journal" tab in the client (a timeline of digests, separate from the public feed).

**Model vendor note:** built on OpenAI (GPT-4o/4.1 + OpenAI Agents SDK), using the user's existing OpenAI API key — not Anthropic. API key is stored server-side as an env var, never exposed to the client.

## Data Model

- `PostMessage.selectedFile`: base64 string → Supabase Storage URL.
- New `Digest` collection: `{ userId, periodStart, periodEnd, narrative: String, sourcePostIds: [ObjectId], createdAt, read: Boolean }`.
- `User` model gains fields to support Google-issued accounts (e.g., a `googleId`, and `password` becomes optional for Google-only accounts).

## Data Flow

**Upload flow:** Client sends photo → server uploads to a Supabase bucket → gets back a public URL → server calls the Captioning Agent (GPT-4o vision) with that URL → agent returns a suggested caption/title/tags → client shows it as an editable draft → user confirms/edits → post saved with the Supabase URL in `selectedFile`.

**Proactive digest flow:** Weekly `node-cron` job wakes up → for each active user, Recap Agent calls `searchPosts(last 7 days)` → if there are posts, calls `draftRecap(posts)` to synthesize a narrative → result saved as a new `Digest` doc (`read: false`) → surfaced in the Journal tab with an unread indicator.

**On-demand flow:** User clicks "Generate recap" for a specific period in the Journal tab → same Recap Agent runs synchronously with that date range → digest returned and displayed immediately (also persisted).

**Google Login flow:** Client uses `@react-oauth/google` to obtain a Google ID token → server verifies it with `google-auth-library` → finds or creates the corresponding `User` → issues the app's existing JWT → same session handling as email/password login from that point on.

## UI Direction

**Modern Minimal**: Tailwind CSS + shadcn/ui components, neutral palette, generous whitespace, soft shadows, quiet typography — photos are the visual focus rather than heavy chrome. Applies across the redesigned feed, post detail, auth pages, and the new Journal tab.

## Tech Stack & Folder Structure

**Client:** Vite + React + TypeScript + Tailwind CSS + shadcn/ui + TanStack Query (all server data: posts, digests, likes/comments) + React Router v6 + React Context limited to session/auth state.

```
client/src/
  features/
    auth/        (login/signup/Google login, session hooks)
    feed/        (public post feed, post detail, comments)
    journal/     (Journal tab: digests timeline, "Generate recap")
  components/ui/ (shadcn primitives)
  lib/           (api client, TanStack Query setup, utils)
  app/           (routing, providers, layout shell)
```

**Server:** Express + TypeScript, layered structure:

```
server/src/
  routes/        (thin route definitions)
  controllers/   (request/response handling)
  services/      (business logic, e.g. post service, digest service)
  agents/        (captioning agent, recap agent — tool definitions + OpenAI calls)
  models/        (mongoose schemas)
  middleware/    (auth, centralized error handler, validation)
  jobs/          (node-cron weekly digest scheduler)
  config/        (env validation, DB connection, Supabase client, OpenAI client, Google auth client)
```

**Dependency updates:** Mongoose v5 → v8, jsonwebtoken v8 → v9, `react-google-login` removed and replaced with `@react-oauth/google` + `google-auth-library`.

## Error Handling

- Centralized Express error-handling middleware returns a consistent `{ error: { message, code } }` shape, replacing today's ad-hoc `res.status().json()` per controller.
- Request validation via `zod` at route boundaries (post creation, signup, etc.).
- AI calls degrade gracefully and never block core actions (see Architecture section above for captioning/recap failure behavior).
- Supabase upload failure *does* block post creation (no image storage = no post), with a clear error surfaced to the client.
- Google token verification failure returns a clear auth error; it does not fall back to creating an unverified account.

## Testing

- **Server:** Vitest + Supertest for API/controller tests. OpenAI calls mocked in agent module tests (no real API calls in test runs). Integration tests for: upload → caption → post flow, digest generation flow, Google login flow.
- **Client:** Vitest + React Testing Library, focused on the Journal tab and post creation form (new/changed surfaces).
- No e2e framework — out of scope for this project's size.
