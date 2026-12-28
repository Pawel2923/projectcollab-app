# Polityka Bezpieczeństwa

[![en](https://img.shields.io/badge/lang-en-red.svg)](https://github.com/Pawel2923/projectcollab-app/blob/main/SECURITY.md) [![pl](https://img.shields.io/badge/lang-pl-blue)](https://github.com/Pawel2923/projectcollab-app/blob/main/SECURITY.pl.md)

Ten dokument przedstawia politykę bezpieczeństwa projektu **ProjectCollab**, zasady odpowiedzialnego zgłaszania podatności oraz obowiązkowe wymagania bezpieczeństwa dla wdrożeń produkcyjnych.

---

## Wspierane Wersje

| Wersja | Wspierana | Uwagi |
| :--- | :--- | :--- |
| `main` (najnowsze wydanie) | :white_check_mark: Tak | Aktywnie utrzymywana; otrzymuje poprawki bezpieczeństwa. |
| `< 1.0.0` | :x: Nie | Starsze wersje eksperymentalne nie są wspierane. |

---

## Zgłaszanie Podatności

**Prosimy NIE zgłaszać podatności bezpieczeństwa za pomocą publicznych GitHub Issues, Discussions ani Pull Requestów.**

W przypadku wykrycia luki bezpieczeństwa w ProjectCollab zgłoś ją prywatnie jednym z poniższych kanałów:

1. **GitHub Private Vulnerability Reporting (Zalecane):** Prześlij poufne zgłoszenie przez [GitHub Security Advisories](https://github.com/Pawel2923/projectcollab-app/security/advisories/new).
2. **Prywatny e-mail:** Wyślij szczegółowy raport na adres `projectcollab@nis-lab.com`.

Aby przyspieszyć analizę i naprawę problemu, dołącz możliwie najwięcej z poniższych informacji:
* Komponent objęty podatnością (API, SPA, infrastruktura Docker/Caddy) oraz punkt końcowy lub trasę.
* Instrukcję odtworzenia krok po kroku lub minimalny dowód koncepcji (PoC).
* Szacowany wpływ oraz ewentualne propozycje naprawy.

### Czas Reakcji i Koordynowane Ujawnianie

* Staramy się potwierdzić otrzymanie prywatnego zgłoszenia w ciągu **72 godzin** oraz przedstawić wstępną ocenę w ciągu **7 dni**.
* Stosujemy zasadę koordynowanego ujawniania podatności — prosimy o umożliwienie przygotowania i opublikowania poprawki przed publicznym ujawnieniem szczegółów.

---

## Lista Kontrolna Bezpieczeństwa Wdrożenia Produkcyjnego

Podczas wdrażania ProjectCollab w środowisku produkcyjnym (zobacz [Instrukcję wdrożenia produkcyjnego w README.pl.md](README.pl.md#produkcja-vps--cloudflare-tunnel)) upewnij się, że spełnione są wszystkie poniższe wymagania:

### 1. Zarządzanie Sekretami
* **Unikalne sekrety o wysokiej entropii:** Wygeneruj losowe wartości (np. `openssl rand -hex 32`) w pliku `.env.prod.local` dla każdego wymaganego sekretu — `compose.prod.yaml` blokuje uruchomienie, jeśli którykolwiek z nich jest pusty:
  * `APP_SECRET`
  * `JWT_PASSPHRASE`
  * `POSTGRES_PASSWORD`
  * `CADDY_MERCURE_JWT_SECRET`
  * `OAUTH_TOKEN_ENCRYPTION_KEY` (dedykowany klucz min. 32 znaki do szyfrowania tokenów OAuth algorytmem XChaCha20-Poly1305)
  * `MAILER_DSN`
  * `TUNNEL_TOKEN` (token Cloudflare Tunnel)
* **Nigdy nie publikuj ani nie wbudowuj sekretów w obrazy:** Pliki `.env`, `.env.prod.local` oraz klucze prywatne JWT nie mogą trafiać do repozytorium Git ani do etapów budowania obrazu Docker.

### 2. Izolacja Sieci i Cloudflare Tunnel
* **Brak publicznych portów na hoście:** Stos produkcyjny (`compose.yaml` + `compose.prod.yaml`) nie wystawia żadnych portów na hoście dla PostgreSQL (`5432`), Redis (`6379`), Caddy (`8080`) ani interfejsu administracyjnego Mercure. Cały ruch zewnętrzny przechodzi wyłącznie przez kontener `cloudflared` w wewnętrznej sieci Dockera (`http://api:8080`).
* **Ścisła walidacja domeny:** Ustaw `SERVER_NAME` jako samą nazwę hosta bez protokołu (np. `example.com`) i ogranicz `TRUSTED_HOSTS` (`^example\.com$`), `CORS_ALLOW_ORIGIN` (`^https://example\.com$`) oraz `MERCURE_CORS_ORIGINS` (`https://example.com`) wyłącznie do tej domeny.

### 3. Szyfrowanie Ruchu, Pliki Cookie i CSP
* **TLS na brzegu sieci:** Skonfiguruj Cloudflare SSL/TLS w trybie **Full (Strict)** oraz włącz opcję **Always Use HTTPS**.
* **Bezpieczne pliki cookie przypisane do hosta:** Pozostaw `COOKIE_DOMAIN=` **puste** na produkcji, aby pliki cookie uwierzytelniające oraz Mercure (`__Secure-mercure_access_token`) były przypisane wyłącznie do hosta z atrybutami `Secure`, `HttpOnly` i `SameSite`.
* **Ścisłe CSP i wyłączona dokumentacja API:** Caddy serwuje zbudowane SPA z polityką `script-src 'self'` (bez `'unsafe-inline'`), a punkty końcowe dokumentacji API Platform (`/docs`) są wyłączone w trybie `APP_ENV=prod`.

### 4. Klucze JWT i Prywatne Wolumeny Danych
* Wygeneruj parę kluczy Lexik JWT bezpośrednio do dedykowanego wolumenu Dockera `jwt_keys_data` (`/app/config/jwt`, uprawnienia `750`, właściciel nieuprzywilejowany użytkownik `symfony`) zamiast montowania ścieżek hosta.
* Załączniki do zadań (`attachments_data`) oraz wygenerowane raporty (`reports_data`) są przechowywane poza publicznym katalogiem WWW i udostępniane wyłącznie przez autoryzowane punkty końcowe Symfony.
