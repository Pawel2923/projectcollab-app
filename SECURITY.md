# Security Policy

[![en](https://img.shields.io/badge/lang-en-red.svg)](https://github.com/Pawel2923/projectcollab-app/blob/main/SECURITY.md) [![pl](https://img.shields.io/badge/lang-pl-blue)](https://github.com/Pawel2923/projectcollab-app/blob/main/SECURITY.pl.md)

This document outlines the security policy for **ProjectCollab**, including how to report security vulnerabilities responsibly and mandatory deployment hardening requirements.

---

## Supported Versions

| Version | Supported | Notes |
| :--- | :--- | :--- |
| `main` (latest release) | :white_check_mark: Yes | Actively maintained; receives security fixes. |
| `< 1.0.0` | :x: No | Older experimental versions are unsupported. |

---

## Reporting a Vulnerability

**Please do NOT report security vulnerabilities through public GitHub Issues, Discussions, or Pull Requests.**

If you discover a security vulnerability in ProjectCollab, report it privately through one of the following channels:

1. **GitHub Private Vulnerability Reporting (Preferred):** Submit a confidential security advisory via [GitHub Security Advisories](https://github.com/Pawel2923/projectcollab-app/security/advisories/new).
2. **Private Email:** Send an encrypted or detailed report to `projectcollab@nis-lab.com`.

Please include as much of the following information as possible to help us reproduce and remediate the issue quickly:
* Affected component (API, SPA, Docker/Caddy infrastructure) and endpoint or route.
* Step-by-step reproduction instructions or a minimal proof of concept.
* Estimated impact and any suggested remediation.

### Response & Coordinated Disclosure

* We aim to acknowledge receipt of private vulnerability reports within **72 hours** and provide an initial triage assessment within **7 days**.
* We practice coordinated vulnerability disclosure and ask that you give us reasonable time to release a fix before publishing vulnerability details.

---

## Production Deployment Security Checklist

When deploying ProjectCollab in production (see the [Production Deployment Guide in README.md](README.md#production-vps--cloudflare-tunnel)), ensure all of the following controls are enforced:

### 1. Secret Management
* **Unique, high-entropy secrets:** Generate strong random values (e.g. `openssl rand -hex 32`) in `.env.prod.local` for every required secret — `compose.prod.yaml` fails fast if any of them are missing:
  * `APP_SECRET`
  * `JWT_PASSPHRASE`
  * `POSTGRES_PASSWORD`
  * `CADDY_MERCURE_JWT_SECRET`
  * `OAUTH_TOKEN_ENCRYPTION_KEY` (dedicated 32+ character key for XChaCha20-Poly1305 OAuth token encryption)
  * `MAILER_DSN`
  * `TUNNEL_TOKEN` (Cloudflare Tunnel token)
* **Never commit or bake secrets into images:** `.env`, `.env.prod.local`, and JWT private keys must never be committed to Git or passed into Docker build stages.

### 2. Network Isolation & Cloudflare Tunnel
* **Zero public host ports:** The production stack (`compose.yaml` + `compose.prod.yaml`) publishes no host ports for PostgreSQL (`5432`), Redis (`6379`), Caddy (`8080`), or the Mercure admin interface. All external traffic enters exclusively via the `cloudflared` container on the internal Docker network (`http://api:8080`).
* **Strict domain validation:** Set `SERVER_NAME` to your bare production hostname without scheme (e.g. `example.com`), and keep `TRUSTED_HOSTS` (`^example\.com$`), `CORS_ALLOW_ORIGIN` (`^https://example\.com$`), and `MERCURE_CORS_ORIGINS` (`https://example.com`) locked strictly to that domain.

### 3. Transport Security, Cookies & CSP
* **TLS at the edge:** Configure Cloudflare SSL/TLS to **Full (Strict)** with **Always Use HTTPS** enabled.
* **Host-only secure cookies:** Leave `COOKIE_DOMAIN=` **empty** in production so authentication and Mercure cookies (`__Secure-mercure_access_token`) are host-only with `Secure`, `HttpOnly`, and `SameSite` attributes enforced.
* **Strict CSP & disabled prod docs:** Caddy serves the built SPA with `script-src 'self'` (no `'unsafe-inline'`), and API Platform documentation endpoints (`/docs`) are disabled in `APP_ENV=prod`.

### 4. JWT Keys & Private Storage Volumes
* Generate the Lexik JWT keypair directly into the dedicated `jwt_keys_data` Docker volume (`/app/config/jwt`, mode `750`, owned by the non-root `symfony` user) rather than bind-mounting host paths.
* Issue attachments (`attachments_data`) and generated reports (`reports_data`) are stored outside the public web root and served strictly through authorized Symfony endpoints.
