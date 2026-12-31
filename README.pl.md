# ProjectCollab

[![CI Status](https://img.shields.io/github/actions/workflow/status/Pawel2923/projectcollab-app/ci.yml?branch=main&label=CI)](https://github.com/Pawel2923/projectcollab-app/actions/workflows/ci.yml)
[![Production Build Status](https://img.shields.io/github/actions/workflow/status/Pawel2923/projectcollab-app/prod-docker-build.yml?branch=main&label=Production%20Build)](https://github.com/Pawel2923/projectcollab-app/actions/workflows/prod-docker-build.yml)
[![Latest Release](https://img.shields.io/github/v/release/Pawel2923/projectcollab-app?label=Release)](https://github.com/Pawel2923/projectcollab-app/releases)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-projectcollab.nis--lab.com-brightgreen)](https://projectcollab.nis-lab.com)

[![en](https://img.shields.io/badge/lang-en-red.svg)](https://github.com/Pawel2923/projectcollab-app/blob/main/README.md) [![pl](https://img.shields.io/badge/lang-pl-blue)](https://github.com/Pawel2923/projectcollab-app/blob/main/README.pl.md)

PLATFORMA DO ZARZĄDZANIA PROJEKTAMI Z INTEGRACJĄ METODOLOGII AGILE

ProjectCollab to aplikacja webowa umożliwiająca zarządzanie projektami realizowanymi zgodnie z metodykami Agile (Scrum, Kanban) oraz komunikację zespołową. Aplikacja została opracowana w ramach pracy inżynierskiej.

**Demo na żywo:** [https://projectcollab.nis-lab.com](https://projectcollab.nis-lab.com)

## Funkcjonalności

- **Uwierzytelnianie** przy użyciu kont Microsoft i Google, a także adresu e-mail i hasła.
- **Hierarchiczny, zakresowy system RBAC (Role-Based Access Control) z regułami opartymi na atrybutach** pozwalający na precyzyjną kontrolę dostępu do zasobów organizacji i projektów.
- **Nawigacja i wyszukiwanie** pozwalają na szybki dostęp do elementów aplikacji.
- **Organizacje i projekty** pozwalają na zarządzanie członkami zespołów i uporządkowanie pracy.
- **Czat tekstowy** pozwala na zintegrowaną komunikację zespołową i zachowanie kontekstu prac w czasie rzeczywistym przez Mercure.
- **Tablica Kanban i lista zadań** pozwalają na wyświetlanie i zarządzanie zadaniami w projekcie.
- **Sprinty** pozwalają zarządzać backlogiem produktu i planować sprinty według iteracyjnego tworzenia oprogramowania.
- **Synchronizacja kalendarzy** Google i Microsoft, aby z łatwością śledzić terminy zadań.
- **Raporty** pozwalają na sprawdzanie poświęconego czasu i aktywności dla zadań (eksport CSV / XLSX / PDF).

---

## Uruchamianie aplikacji

### Wymagania wstępne

**Narzędzia**

- [Docker](https://www.docker.com/) oraz Docker Compose v2
- [Node.js (wersja 22 lub nowsza)](https://nodejs.org/en/download) *(opcjonalnie; wymagany tylko przy uruchamianiu narzędzi frontendowych poza Dockerem)*
- Tunel [Cloudflare Zero Trust](https://one.dash.cloudflare.com/) *(dla wdrożeń produkcyjnych na VPS)*

**Konfiguracja środowiska**

- **Development:** Skopiuj `.env.example` do `.env` i uzupełnij wartości lokalne.
- **Production:** Skopiuj `.env.example` do `.env.prod.local` i skonfiguruj produkcyjne sekrety oraz domenę.

---

### Instrukcja instalacji / uruchomienia

#### Development

1. Skopiuj zmienne środowiskowe:

```bash
cp .env.example .env
```

2. Zbuduj i uruchom:

```bash
docker compose up --build --wait
```

3. <a id="dev-step-2"></a>Wygeneruj parę kluczy Lexik JWT:

```bash
docker compose exec api php bin/console lexik:jwt:generate-keypair
```

4. Zatrzymaj aplikację:

```bash
docker compose stop
```

> [!NOTE]
> - Środowisko deweloperskie publikuje porty `80`, `443` oraz `5432`. Upewnij się, że nie są one zajęte.
> - Dane PostgreSQL są utrwalane w wolumenie Dockera (`database_data`).
> - Do poprawnego działania uwierzytelniania wymagane jest wygenerowanie kluczy JWT.

##### Wczytywanie przykładowych danych (tylko development — nigdy na produkcji)

```bash
docker compose exec api php bin/console doctrine:fixtures:load --no-interaction
```

---

#### Produkcja (VPS + Cloudflare Tunnel)

W środowisku produkcyjnym pojedynczy, utwardzony kontener FrankenPHP/Caddy serwuje zbudowane SPA React (`/app/public/spa`), backend Symfony / API Platform (`/core-api*`) oraz hub Mercure (`/.well-known/mercure`) pod **jedną domeną**. Stos produkcyjny (`compose.yaml` + `compose.prod.yaml`) nie wystawia **żadnych publicznych portów** na hoście VPS — cały zewnętrzny ruch HTTPS trafia wyłącznie przez kontener `cloudflared` w wewnętrznej sieci Dockera.

##### 1. Przygotowanie `.env.prod.local`

Skopiuj `.env.example` do `.env.prod.local` na serwerze VPS (`chmod 600 .env.prod.local`) i ustaw wszystkie wymagane zmienne (`compose.prod.yaml` kończy się błędem przy starcie, jeśli brakuje któregokolwiek wymaganego sekretu):

```bash
cp .env.example .env.prod.local
chmod 600 .env.prod.local
```

Wygeneruj sekrety o wysokiej entropii (np. `openssl rand -hex 32`) dla:
- `APP_SECRET`
- `JWT_PASSPHRASE`
- `POSTGRES_PASSWORD`
- `CADDY_MERCURE_JWT_SECRET`
- `OAUTH_TOKEN_ENCRYPTION_KEY` (dedykowany klucz min. 32 znaki do szyfrowania tokenów OAuth algorytmem XChaCha20-Poly1305)

Skonfiguruj domenę, pocztę, tunel oraz obraz:
- `SERVER_NAME=example.com` *(sama nazwa hosta bez `https://`)*
- `TRUSTED_HOSTS=^example\.com$`
- `CORS_ALLOW_ORIGIN='^https://example\.com$'`
- `MERCURE_CORS_ORIGINS=https://example.com`
- `MERCURE_PUBLIC_URL=https://example.com/.well-known/mercure`
- `CADDY_MERCURE_PUBLIC_URL=https://example.com/.well-known/mercure`
- `FRONTEND_URL=https://example.com`
- `BACKEND_URL=https://example.com/core-api`
- `COOKIE_DOMAIN=` *(pozostaw puste dla host-only cookies `__Secure-*` na jednej domenie)*
- `MAILER_DSN=...` *(produkcyjny DSN SMTP / Mailtrap)*
- `TUNNEL_TOKEN=...` *(token Cloudflare Tunnel)*
- `IMAGES_PREFIX=<uzytkownik-dockerhub>/` oraz `IMAGES_TAG=<tag-wydania-np.-v1.1.0-commit-sha-lub-latest>`

##### 2. Konfiguracja Cloudflare Tunnel i adresów callback OAuth

1. W panelu **Cloudflare Zero Trust -> Networks -> Tunnels** utwórz tunel i skopiuj jego token do `TUNNEL_TOKEN`.
2. Dodaj trasę **Public Hostname**:
   - **Domena:** `example.com`
   - **Usługa (Service):** `http://api:8080`
3. W panelu **Cloudflare Dashboard -> SSL/TLS**:
   - Ustaw tryb szyfrowania na **Full (Strict)** (TLS kończy się na brzegu Cloudflare, a ruch jest przesyłany zaszyfrowanym tunelem Cloudflare do `http://api:8080`).
   - Włącz **Always Use HTTPS** oraz **Automatic HTTPS Rewrites**.
4. Jeśli korzystasz z logowania OAuth / synchronizacji kalendarzy, zarejestruj dokładne adresy callback u dostawców:
   - **Google:** `https://example.com/core-api/auth/oauth/google/callback`
   - **Microsoft Entra ID:** `https://example.com/core-api/auth/oauth/microsoft-entra-id/callback`

##### 3. Pobranie (lub zbudowanie) i uruchomienie stosu

Pobierz gotowy obraz produkcyjny (zalecane):

```bash
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local pull
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local up -d --wait --no-build
```

*(Lub zbuduj obraz bezpośrednio na serwerze VPS bez użycia rejestru:)*

```bash
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local build --no-cache
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local up -d --wait --no-build
```

##### 4. Wygenerowanie produkcyjnych kluczy JWT (pierwsze uruchomienie)

Wygeneruj parę kluczy Lexik JWT bezpośrednio do dedykowanego wolumenu Dockera `jwt_keys_data` (`/app/config/jwt`):

```bash
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local exec api \
  php bin/console lexik:jwt:generate-keypair --skip-if-exists
```

##### 5. Weryfikacja wdrożenia

```bash
# Sprawdź, czy wszystkie usługi mają status healthy (database, redis, api, api-worker, cloudflared)
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local ps

# Sprawdź punkt końcowy zdrowia API (oczekiwany kod: 200 OK)
curl -fsS https://example.com/core-api/health

# Sprawdź, czy dokumentacja API jest wyłączona na produkcji (oczekiwany kod: 404)
curl -s -o /dev/null -w "%{http_code}\n" https://example.com/docs
```

---

## Runbook Operacyjny, Kopie Zapasowe i Odtwarzanie

Wszystkie poniższe polecenia zakładają uruchomienie w katalogu repozytorium z obecnym plikiem `.env.prod.local`. Dla wygody zdefiniuj:

```bash
COMPOSE_PROD="docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local"
```

### 1. Codzienna Kopia Zapasowa i Odtwarzanie PostgreSQL

Skonfiguruj codzienne zadanie cron na serwerze VPS wykonujące zrzut bazy w formacie własnym PostgreSQL (`-Fc`) i przesyłające kopię poza serwer:

```bash
# Kopia zapasowa (uruchamiana codziennie przez cron)
mkdir -p /var/backups/projectcollab
$COMPOSE_PROD exec -T database sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
  > "/var/backups/projectcollab/db-$(date -u +%Y%m%dT%H%M%SZ).dump"
```

Odtwarzanie bazy danych (najpierw zatrzymaj `api` i `api-worker`, aby zamknąć aktywne połączenia):

```bash
$COMPOSE_PROD stop api api-worker
cat /var/backups/projectcollab/db-YYYYMMDDTHHMMSSZ.dump | \
  $COMPOSE_PROD exec -T database sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner'
$COMPOSE_PROD up -d --wait --no-build
```

### 2. Kopia Zapasowa i Odtwarzanie Trwałych Wolumenów

Wraz z bazą danych wykonuj kopię zapasową wszystkich trwałych wolumenów Dockera:
- `attachments_data` (`/app/var/storage/attachments`)
- `reports_data` (`/app/var/storage/reports`)
- `organization_images_data` (`/var/storage/organizations`)
- `profile_images_data` (`/var/storage/profiles`)
- `jwt_keys_data` (`/app/config/jwt`)
- `caddy_data` (`/data`)

Przykładowa kopia do archiwów tar (zastąp prefiks `projectcollab-app` nazwą projektu Compose z `docker volume ls`):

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

Odtwarzanie wybranego wolumenu:

```bash
$COMPOSE_PROD stop api api-worker
docker run --rm \
  -v "projectcollab-app_attachments_data:/target" \
  -v "/var/backups/projectcollab/volumes-YYYYMMDDTHHMMSSZ:/backup:ro" \
  alpine:3.21 sh -c 'rm -rf /target/* /target/.[!.]* /target/..?* && tar -xzf /backup/attachments_data.tar.gz -C /target'
$COMPOSE_PROD up -d --wait --no-build
```

### 3. Cofanie Wdrożenia (Rollback)

Obrazy produkcyjne publikowane przez CI są tagowane wersjami SemVer (`<prefix>/projectcollab-api:vX.Y.Z`, ruchomy tag `:vX.Y`), tagiem `:latest` oraz niezmiennymi skrótami SHA komitów Git (`<prefix>/projectcollab-api:<git-sha>`). Aby cofnąć aplikację do poprzedniej sprawdzonej wersji:

1. Zmień `IMAGES_TAG=<poprzedni-tag-wydania-lub-commit-sha>` (np. `v1.0.0`) w `.env.prod.local`.
2. Jeśli podczas cofania wersji nie chcesz ponownie uruchamiać migracji w przód, ustaw tymczasowo `RUN_MIGRATIONS=0` w `.env.prod.local`.
3. Pobierz obraz i odtwórz kontenery aplikacji:

```bash
$COMPOSE_PROD pull api api-worker
$COMPOSE_PROD up -d --wait --no-build api api-worker
```

*(Jeśli wykonano migrację zmieniającą schemat bazy w sposób niekompatybilny wstecz, odtwórz najpierw odpowiadającą kopię zapasową PostgreSQL sprzed wdrożenia.)*

### 4. Zarządzanie Workerem Asynchronicznym, Harmonogramem i Kolejką Błędów

Usługa `api-worker` przetwarza zarówno transport `async` Symfony Messenger (wysyłka e-maili, synchronizacja kalendarzy, generowanie raportów), jak i `scheduler_default` (codzienne `app:purge-expired-data` oraz cotygodniowe czyszczenie osieroconych obrazów).

```bash
# Podgląd logów workera
$COMPOSE_PROD logs -f --tail=100 api-worker

# Wyświetlenie wiadomości w kolejce błędów (failed)
$COMPOSE_PROD exec api php bin/console messenger:failed:show

# Ponowienie nieudanych wiadomości interaktywnie (lub z --force dla wszystkich)
$COMPOSE_PROD exec api php bin/console messenger:failed:retry

# Usunięcie konkretnej nieodzyskiwalnej wiadomości po ID
$COMPOSE_PROD exec api php bin/console messenger:failed:remove <id>
```

---

## Współtworzenie

Wszelki wkład i rozwój projektu są mile widziane! Zapoznaj się z naszymi [Zasadami Współtworzenia](CONTRIBUTING.pl.md) przed przesłaniem Pull Requesta lub utworzeniem zgłoszenia.

W kwestiach związanych z bezpieczeństwem zapoznaj się z [Polityką Bezpieczeństwa](SECURITY.pl.md).
