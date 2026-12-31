# ProjectCollab

[![CI Status](https://img.shields.io/github/actions/workflow/status/Pawel2923/projectcollab-app/ci.yml?branch=main&label=CI)](https://github.com/Pawel2923/projectcollab-app/actions/workflows/ci.yml)
[![Production Build Status](https://img.shields.io/github/actions/workflow/status/Pawel2923/projectcollab-app/prod-docker-build.yml?branch=main&label=Production%20Build)](https://github.com/Pawel2923/projectcollab-app/actions/workflows/prod-docker-build.yml)
[![Latest Release](https://img.shields.io/github/v/release/Pawel2923/projectcollab-app?label=Release)](https://github.com/Pawel2923/projectcollab-app/releases)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-projectcollab.nis--lab.com-brightgreen)](https://projectcollab.nis-lab.com)

[![en](https://img.shields.io/badge/lang-en-red.svg)](https://github.com/Pawel2923/projectcollab-app/blob/main/README.md) [![pl](https://img.shields.io/badge/lang-pl-blue)](https://github.com/Pawel2923/projectcollab-app/blob/main/README.pl.md)

PROJECT MANAGEMENT PLATFORM WITH AGILE METHODOLOGY INTEGRATION

ProjectCollab is a web application that enables project management carried out in accordance with Agile methodologies (Scrum, Kanban) and team communication. The application was developed as an engineering thesis.

**Live Demo:** [https://projectcollab.nis-lab.com](https://projectcollab.nis-lab.com)

## Features

- **Authentication** using Microsoft and Google accounts, as well as email address and password.
- **Hierarchical, resource-scoped RBAC (Role-Based Access Control) with attribute-based checks** allowing granular control over organization and project resources.
- **Navigation and search** allow quick access to application elements.
- **Organizations and projects** allow managing team members and organizing work.
- **Text chat** allows integrated team communication and maintaining work context over real-time Mercure updates.
- **Kanban board and task list** allow displaying and managing tasks in a project.
- **Sprints** manage the product backlog and plan sprints according to iterative software development.
- **Synchronize calendars** with Google and Microsoft to track task deadlines.
- **Reports** allow checking spent time and activity for tasks (CSV / XLSX / PDF export).

---

## Running the Application

### Prerequisites

**Tools**

- [Docker](https://www.docker.com/) and Docker Compose v2
- [Node.js (version 22 or newer)](https://nodejs.org/en/download) *(optional; only needed if running frontend tooling outside Docker)*
- A [Cloudflare Zero Trust](https://one.dash.cloudflare.com/) Tunnel *(for production VPS deployments)*

**Environment Setup**

- **Development:** Copy `.env.example` to `.env` and fill in local values.
- **Production:** Copy `.env.example` to `.env.prod.local` and configure production secrets and domain settings.

---

### Installation / Running Instructions

#### Development

1. Copy environment variables:

```bash
cp .env.example .env
```

2. Build and run:

```bash
docker compose up --build --wait
```

3. <a id="dev-step-2"></a>Generate the Lexik JWT keypair:

```bash
docker compose exec api php bin/console lexik:jwt:generate-keypair
```

4. Stop the application:

```bash
docker compose stop
```

> [!NOTE]
> - Development publishes ports `80`, `443`, and `5432`. Make sure these ports are not occupied.
> - PostgreSQL data is persisted in a Docker volume (`database_data`).
> - JWT keys must be generated for authentication to work.

##### Loading sample data (development only — never run in production)

```bash
docker compose exec api php bin/console doctrine:fixtures:load --no-interaction
```

---

#### Production (VPS + Cloudflare Tunnel)

In production, a single hardened FrankenPHP/Caddy container serves the built React SPA (`/app/public/spa`), the Symfony / API Platform backend (`/core-api*`), and the Mercure hub (`/.well-known/mercure`) on **one domain**. The production stack (`compose.yaml` + `compose.prod.yaml`) exposes **zero public ports** on the VPS host — all external HTTPS traffic enters through the `cloudflared` container on the internal Docker network.

##### 1. Prepare `.env.prod.local`

Copy `.env.example` to `.env.prod.local` on your VPS (`chmod 600 .env.prod.local`) and set all required variables (every required secret is enforced fail-fast by `compose.prod.yaml`):

```bash
cp .env.example .env.prod.local
chmod 600 .env.prod.local
```

Generate high-entropy secrets (e.g. `openssl rand -hex 32`) for:
- `APP_SECRET`
- `JWT_PASSPHRASE`
- `POSTGRES_PASSWORD`
- `CADDY_MERCURE_JWT_SECRET`
- `OAUTH_TOKEN_ENCRYPTION_KEY` (dedicated 32+ char key for XChaCha20-Poly1305 OAuth token encryption)

Configure domain, mail, tunnel, and image settings:
- `SERVER_NAME=example.com` *(bare hostname without `https://`)*
- `TRUSTED_HOSTS=^example\.com$`
- `CORS_ALLOW_ORIGIN='^https://example\.com$'`
- `MERCURE_CORS_ORIGINS=https://example.com`
- `MERCURE_PUBLIC_URL=https://example.com/.well-known/mercure`
- `CADDY_MERCURE_PUBLIC_URL=https://example.com/.well-known/mercure`
- `FRONTEND_URL=https://example.com`
- `BACKEND_URL=https://example.com/core-api`
- `COOKIE_DOMAIN=` *(leave empty for host-only `__Secure-*` cookies on a single domain)*
- `MAILER_DSN=...` *(your production SMTP / Mailtrap DSN)*
- `TUNNEL_TOKEN=...` *(Cloudflare Tunnel token)*
- `IMAGES_PREFIX=<dockerhub-user>/` and `IMAGES_TAG=<release-tag-e.g.-v1.1.0-or-commit-sha-or-latest>`

##### 2. Configure Cloudflare Tunnel & OAuth Callbacks

1. In **Cloudflare Zero Trust -> Networks -> Tunnels**, create a tunnel and copy its token into `TUNNEL_TOKEN`.
2. Add a **Public Hostname** route:
   - **Domain:** `example.com`
   - **Service:** `http://api:8080`
3. In **Cloudflare Dashboard -> SSL/TLS**:
   - Set encryption mode to **Full (Strict)** (TLS terminates at Cloudflare Edge and traffic is forwarded over the encrypted Cloudflare Tunnel to `http://api:8080`).
   - Enable **Always Use HTTPS** and **Automatic HTTPS Rewrites**.
4. If using OAuth / calendar synchronization, register these exact callback URLs with your providers:
   - **Google:** `https://example.com/core-api/auth/oauth/google/callback`
   - **Microsoft Entra ID:** `https://example.com/core-api/auth/oauth/microsoft-entra-id/callback`

##### 3. Pull (or Build) and Start the Stack

Pull the prebuilt production image (recommended):

```bash
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local pull
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local up -d --wait --no-build
```

*(Or build directly on the VPS if not using a registry:)*

```bash
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local build --no-cache
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local up -d --wait --no-build
```

##### 4. Generate Production JWT Keys (First Boot)

Generate the Lexik JWT keypair directly into the dedicated `jwt_keys_data` Docker volume (`/app/config/jwt`):

```bash
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local exec api \
  php bin/console lexik:jwt:generate-keypair --skip-if-exists
```

##### 5. Verify Deployment

```bash
# Confirm all services are healthy (database, redis, api, api-worker, cloudflared)
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local ps

# Verify API health endpoint returns 200 OK
curl -fsS https://example.com/core-api/health

# Verify API documentation is disabled in production (expected: 404)
curl -s -o /dev/null -w "%{http_code}\n" https://example.com/docs
```

---

## Operations, Backup & Restore Runbook

All commands below assume you are in the repository directory with `.env.prod.local` present. For convenience, define:

```bash
COMPOSE_PROD="docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local"
```

### 1. Daily PostgreSQL Backup & Restore

Schedule a daily cron job on the VPS to dump the database in PostgreSQL custom format (`-Fc`) to off-host backup storage:

```bash
# Backup (run daily via cron)
mkdir -p /var/backups/projectcollab
$COMPOSE_PROD exec -T database sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
  > "/var/backups/projectcollab/db-$(date -u +%Y%m%dT%H%M%SZ).dump"
```

To restore a backup (stop `api` and `api-worker` first so active connections are closed):

```bash
$COMPOSE_PROD stop api api-worker
cat /var/backups/projectcollab/db-YYYYMMDDTHHMMSSZ.dump | \
  $COMPOSE_PROD exec -T database sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner'
$COMPOSE_PROD up -d --wait --no-build
```

### 2. Persistent Volumes Backup & Restore

Back up all persistent Docker named volumes alongside the database:
- `attachments_data` (`/app/var/storage/attachments`)
- `reports_data` (`/app/var/storage/reports`)
- `organization_images_data` (`/var/storage/organizations`)
- `profile_images_data` (`/var/storage/profiles`)
- `jwt_keys_data` (`/app/config/jwt`)
- `caddy_data` (`/data`)

Example tar archive backup (replace `<project>` with your Compose project name from `docker volume ls`, typically `projectcollab-app`):

```bash
BACKUP_DIR="/var/backups/projectcollab/volumes-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR"

for vol in attachments_data reports_data organization_images_data profile_images_data jwt_keys_data caddy_data; do
  docker run --rm \
    -v "projectcollab-app_${vol}:/source:ro" \
    -v "${BACKUP_DIR}:/backup" \
    alpine:3.21 tar -czf "/backup/${vol}.tar.gz" -C /source .
done
```

To restore a volume archive:

```bash
$COMPOSE_PROD stop api api-worker
docker run --rm \
  -v "projectcollab-app_attachments_data:/target" \
  -v "/var/backups/projectcollab/volumes-YYYYMMDDTHHMMSSZ:/backup:ro" \
  alpine:3.21 sh -c 'rm -rf /target/* /target/.[!.]* /target/..?* && tar -xzf /backup/attachments_data.tar.gz -C /target'
$COMPOSE_PROD up -d --wait --no-build
```

### 3. Release Rollback

Production images pushed by CI are tagged with SemVer release tags (`<prefix>/projectcollab-api:vX.Y.Z`, moving minor tag `:vX.Y`), `:latest`, and immutable Git commit SHAs (`<prefix>/projectcollab-api:<git-sha>`). To roll back to a previous known-good release:

1. Update `IMAGES_TAG=<previous-release-tag-or-commit-sha>` (e.g., `v1.0.0`) in `.env.prod.local`.
2. If you do not want the container entrypoint to re-run forward migrations during rollback, temporarily set `RUN_MIGRATIONS=0` in `.env.prod.local`.
3. Pull and recreate the application containers:

```bash
$COMPOSE_PROD pull api api-worker
$COMPOSE_PROD up -d --wait --no-build api api-worker
```

*(If a schema-breaking migration was applied and must be reverted, restore the matching pre-release PostgreSQL backup first.)*

### 4. Async Worker, Scheduler & Failed Queue Management

The `api-worker` service consumes both the `async` Messenger transport (outbound emails, calendar sync, report generation) and `scheduler_default` (daily `app:purge-expired-data` and weekly orphaned image cleanup commands).

```bash
# Inspect worker logs
$COMPOSE_PROD logs -f --tail=100 api-worker

# List failed async messages
$COMPOSE_PROD exec api php bin/console messenger:failed:show

# Retry failed messages interactively (or pass --force to retry all)
$COMPOSE_PROD exec api php bin/console messenger:failed:retry

# Remove a specific unrecoverable failed message by ID
$COMPOSE_PROD exec api php bin/console messenger:failed:remove <id>
```

---

## Contributing

Contributions are welcome! Please read our [Contribution Guidelines](CONTRIBUTING.md) before submitting pull requests or opening issues.

For security concerns, please refer to our [Security Policy](SECURITY.md).
