# Contributing to ProjectCollab

[![en](https://img.shields.io/badge/lang-en-red.svg)](https://github.com/Pawel2923/projectcollab-app/blob/main/CONTRIBUTING.md) [![pl](https://img.shields.io/badge/lang-pl-blue)](https://github.com/Pawel2923/projectcollab-app/blob/main/CONTRIBUTING.pl.md)

Thank you for your interest in contributing to **ProjectCollab**! We welcome bug reports, feature requests, code contributions, and documentation improvements.

This document provides a set of guidelines and standards for contributing to the repository. Please take a moment to review these guidelines before submitting code.

---

## Code of Conduct

We expect all contributors to maintain a respectful, inclusive, and professional environment in all interactions within the community and repository issues/pull requests.

---

## Running Commands & Docker Workflow

The development environment is orchestrated with Docker Compose to provide consistent dependencies across the stack.

> [!NOTE]
> **Container Execution & Service Restarts**
> 
> - **Routine development commands** (e.g. tests, linters, Doctrine schema validation) are executed inside running containers using `docker compose exec`:
>   ```bash
>   # SPA checks
>   docker compose exec spa pnpm dev-check
>
>   # Backend checks
>   docker compose exec api php bin/console doctrine:schema:validate
>   docker compose exec api bin/phpunit
>   ```
> - **Cleanup & maintenance:** When you need to tear down containers or reset volumes:
>   ```bash
>   docker compose down
>   # Or to remove persistent volumes as well:
>   docker compose down -v
>   ```
> - **Dependency & package management:** Because the development services (`pnpm dev`, FrankenPHP server) run continuously, simply executing package installation commands inside a running container is often not enough. If new packages are added or dependencies change (e.g., `pnpm add`, `composer require`), the affected container needs to be restarted or rebuilt to properly reflect changes in the running server:
>   ```bash
>   # Restart service to apply dependency changes
>   docker compose restart spa
>
>   # Or rebuild if Docker configuration or base dependencies changed
>   docker compose up --build -d
>   ```

---

## Local Development Setup

### Prerequisites

**Tools**

- [Docker](https://www.docker.com/) (and Docker Compose v2)
- [Node.js (version 22 or newer)](https://nodejs.org/en/download)
- [Git](https://git-scm.com/)

**Environment Setup**

Configure the required environment variables in the `.env` file in the main project directory. The variables are documented in the `.env.example` file.

---

### Setup Instructions

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Pawel2923/projectcollab-app.git
   cd projectcollab-app
   ```

2. **Copy environment variables:**
   ```bash
   cp .env.example .env
   ```

3. **Build and run the application:**
   ```bash
   docker compose up --build --wait
   ```

4. **Generate JWT keys:**
   ```bash
   docker compose exec api php bin/console lexik:jwt:generate-keypair
   ```

5. **Stop the application:**
   ```bash
   docker compose stop
   ```

> [!NOTE]
> - App uses ports `80`, `443`, and `5432`. Make sure these ports are not occupied.
> - Data is persisted in a Docker volume used by PostgreSQL service.
> - Make sure to have JWT keys generated for authentication to work.

#### Loading sample data into the application (do not use in production):

```bash
docker compose exec api php bin/console doctrine:fixtures:load --no-interaction
```

---

## Branching & Commit Conventions

### Branch Naming
Branch naming conventions are flexible and not strictly enforced, but we recommend using clear, descriptive names prefixed by topic, for example:
* `feat/` – New feature (e.g., `feat/kanban-filter`)
* `fix/` – Bug fix (e.g., `fix/jwt-refresh-token`)
* `docs/` – Documentation updates (e.g., `docs/contributing-guide`)
* `refactor/` – Code refactoring without changing functionality (e.g., `refactor/chat-mentions`)
* `test/` – Adding or updating tests (e.g., `test/task-service`)
* `chore/` – Tooling or dependency maintenance (e.g., `chore/bump-vite`)

### Commit Messages
The [Conventional Commits](https://www.conventionalcommits.org/) standard is **strictly required**. Structure your commits as follows:
```text
<type>[optional scope]: <description>

[optional body]
```

* **Examples:**
  * `feat: add filter drawer to kanban board`
  * `feat(spa): add filter drawer to kanban board`
  * `fix: correct user authorization check on sprint creation`
  * `fix(api): correct user authorization check on sprint creation`
  * `docs: update setup instructions in README`

### Versioning & Release Process

ProjectCollab uses [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`) automated via **Release Please** on the `main` branch:

* **Version bumps from Conventional Commits:**
  * `fix:` → increments `PATCH` (`1.1.0` → `1.1.1`)
  * `feat:` → increments `MINOR` (`1.0.0` → `1.1.0`)
  * `feat!:` / `fix!:` or a `BREAKING CHANGE:` footer → increments `MAJOR` (`1.1.0` → `2.0.0`)
* **Release flow (`dev` → `main`):**
  1. Merge feature and fix PRs into `dev`, then open and merge a PR from `dev` into `main`.
  2. `Release Please` automatically opens or updates a Release PR (`chore(main): release X.Y.Z`) updating `VERSION`, `.release-please-manifest.json`, `CHANGELOG.md`, `spa/package.json`, and `api/config/packages/api_platform.yaml`.
  3. Reviewing and merging the Release PR automatically creates Git tag `vX.Y.Z`, publishes a GitHub Release, builds and pushes CI-gated Docker images (`:vX.Y.Z`, `:vX.Y`, `:latest`, and `:<commit-sha>`) with OCI labels, and opens a sync PR from `main` back into `dev`.
* **Manual version override:** Include a `Release-As: X.Y.Z` footer in a commit message to force a specific next version.
* **Local consistency check:** Run `node .github/scripts/check-version-sync.mjs` to verify all version files stay synchronized.

---

## Frontend Architecture & Coding Standards (`/spa`)

The SPA application is built with **React 19**, **Vite**, **TanStack Router**, **TanStack Query**, **Tailwind CSS**, **`shadcn/ui` (Base UI)**, **`react-hook-form`**, and **Zod**, organized by Domain-Driven Design bounded contexts under `spa/src/features/`.

### Architectural Rules

1. **Form Management & Validation:**
   * **Client-First Validation:** Validate form inputs on the client side first using Zod schemas with `react-hook-form` (via `@hookform/resolvers/zod`). This ensures instantaneous user feedback without unnecessary network roundtrips.
   * **UI Feedback & Pending States:** Honor loading and pending states during submission (`isSubmitting` from `react-hook-form` or TanStack Query mutation pending state). Disable input fields and show loading indicators on buttons during submission.
   * **API Platform Merge Patch:** When sending `PATCH` requests to API Platform, include header: `Content-Type: application/merge-patch+json`.

2. **Type Safety & Component Structure:**
   * Use strict TypeScript. Never use `any`.
   * Follow the bounded-context layer boundaries (`domain/`, `application/`, `infrastructure/`, `presentation/`) defined in [`AGENTS.md`](AGENTS.md).
   * Prefer `shadcn/ui` layout primitives (`Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardFooter`).

### Quality & Testing Commands (Run inside Container)

```bash
# Run full development check (i18n, typecheck, lint, format, and tests)
docker compose exec spa pnpm dev-check

# Type check TypeScript
docker compose exec spa pnpm typecheck

# Lint code
docker compose exec spa pnpm lint

# Format check with Prettier
docker compose exec spa pnpm format-check

# Auto-format files
docker compose exec spa pnpm format

# Run unit / domain tests
docker compose exec spa pnpm test

# Build static SPA application
docker compose exec spa pnpm build

# Open a shell inside the spa container
docker compose exec spa sh
```

---

## Backend Architecture & Coding Standards (`/api`)

The backend API is built with **Symfony 7.4**, **API Platform 4.2**, **PHP 8.6+**, **Doctrine ORM**, and **FrankenPHP**.

### Architectural Rules

1. **REST & API Platform:**
   * Use API Platform annotations/attributes for resource endpoints.
   * Follow JSON-LD / Hydra specifications.

2. **Database & Migrations:**
   * Never modify the database schema directly. Always generate Doctrine migrations:
     ```bash
     docker compose exec api php bin/console make:migration
     docker compose exec api php bin/console doctrine:migrations:migrate --no-interaction
     ```

3. **Code Quality Standards:**
   * Follow PSR-12 formatting rules.
   * Maintain clean separation between Controllers, Services, DTOs, and Entities.

### Quality & Testing Commands (Run inside Container)

```bash
# Validate Doctrine schema mapping
docker compose exec api php bin/console doctrine:schema:validate

# Format code with PHP-CS-Fixer
docker compose exec api vendor/bin/php-cs-fixer fix

# Check code formatting with PHP-CS-Fixer
docker compose exec api vendor/bin/php-cs-fixer check

# Run PHPUnit tests
docker compose exec api bin/phpunit

# Open a shell inside the api container
docker compose exec api bash

# Clear Symfony cache
docker compose exec api php bin/console cache:clear

# List available Symfony console commands
docker compose exec api php bin/console list

# Reset database (drop, recreate, migrate, load fixtures)
docker compose exec api php bin/console doctrine:database:drop --if-exists --force
docker compose exec api php bin/console doctrine:database:create --if-not-exists
docker compose exec api php bin/console doctrine:migrations:migrate --no-interaction
docker compose exec api php bin/console doctrine:fixtures:load --no-interaction
```

---

## Pull Request Checklist

Before submitting a Pull Request, ensure that:

- [ ] All code runs cleanly inside Docker containers (`docker compose up --build`).
- [ ] Quality checks pass (individually: `docker compose exec spa pnpm dev-check`, `docker compose exec api php bin/console doctrine:schema:validate`, `docker compose exec api bin/phpunit`).
- [ ] Code adheres to the architectural rules in [`AGENTS.md`](AGENTS.md).
- [ ] Commits follow Conventional Commits formatting.
- [ ] PR title and description clearly explain the problem solved, changes made, and testing steps.

---

## Security Guidelines

If you discover a security vulnerability, please refer to our [Security Policy](SECURITY.md) for disclosure details.
