# React + TypeScript + Vite + shadcn/ui

This is a template for a new Vite project with React, TypeScript, and shadcn/ui.

## Development

The default Compose override runs Vite with HMR and proxies `/spa` through Caddy, so the SPA, API, and Mercure use the same origin:

```bash
docker compose up --build
```

Open `https://localhost/spa/`. The Vite server is also available at `http://localhost:5173/spa/` for dev tooling; API and Mercure requests are proxied to the API container.

Production continues to serve the prebuilt static SPA from Caddy.

## Adding components

To add components to your app, run the following command:

```bash
npx shadcn@latest add button
```

This will place the ui components in the `src/components` directory.

## Using components

To use the components in your app, import them as follows:

```tsx
import { Button } from "@/components/ui/button"
```

## Building & Testing

To build or test the static SPA application, execute inside the frontend container:

```bash
# Build static SPA application
docker compose exec frontend pnpm spa:build

# Run SPA unit & domain tests
docker compose exec frontend pnpm spa:test

# Run full checks (i18n check, typecheck, lint, format, and tests)
docker compose exec frontend pnpm spa:dev-check
```

For development-server checks, run commands in the Vite container:

```bash
docker compose exec spa pnpm test
docker compose exec spa pnpm typecheck
```

## Pending Route Migration Follow-ups

As legacy Next.js views are migrated into `/spa`, replace temporary `<a href="...">` links with client-side navigation via TanStack Router `<Link>`:

- **Chat resource mentions** ([chat-mentions.ts](src/features/chats/domain/services/chat-mentions.ts) `getMentionDestination` and [ChatMentionChip.tsx](src/features/chats/presentation/components/ChatMentionChip.tsx)):
  - `#chat` (`/organizations/$organizationId/chats/$chatId`) and `#project` (`/organizations/$organizationId/projects/$projectId/summary`) mentions already use client-side TanStack Router `<Link>`.
  - `#issue` and `#sprint` mentions temporarily render `legacy-href` `<a href>` links (`/organizations/{orgId}/projects/{projectId}/issues/{issueId}`, `/organizations/{orgId}/projects/{projectId}/sprints`). Once the Issues and Sprints views are migrated to `/spa`, switch both to client-side navigation via TanStack Router `<Link>`.
- **Project workspace sidebar** ([ProjectSideNav.tsx](src/features/projects/presentation/components/ProjectSideNav.tsx)):
  - Summary (`/organizations/$organizationId/projects/$projectId/summary`) and Kanban board (`/organizations/$organizationId/projects/$projectId/table`) use client-side TanStack Router `<Link>`.
  - Issue list (`/list`), Sprints (`/sprints`), and Settings (`/settings`) temporarily render `<a href>` links to `/frontend` until those views are migrated to `/spa`.
- **Kanban issue cards** ([KanbanIssueCard.tsx](src/features/issues/presentation/components/KanbanIssueCard.tsx)):
  - Issue cards temporarily render `<a href>` links to `/organizations/{orgId}/projects/{projectId}/issues/{issueId}` until Issue details are migrated to `/spa`.

