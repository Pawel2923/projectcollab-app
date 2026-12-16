# React + TypeScript + Vite + shadcn/ui

This is a template for a new Vite project with React, TypeScript, and shadcn/ui.

## Development

The default Compose override runs Vite with HMR and proxies `/` through Caddy, so the SPA, API, and Mercure use the same origin:

```bash
docker compose up --build
```

Open `https://localhost/`. The Vite server is also available at `http://localhost:5173/` for dev tooling; API and Mercure requests are proxied to the API container.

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

Run SPA build, test, and quality-check commands inside the `spa` container:

```bash
# Build static SPA application
docker compose exec spa pnpm build

# Run SPA unit & domain tests
docker compose exec spa pnpm test

# Run full checks (i18n check, typecheck, lint, format, and tests)
docker compose exec spa pnpm dev-check

# Run TypeScript typecheck
docker compose exec spa pnpm typecheck
```

