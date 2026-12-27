# ProjectCollab

[![Production Build Status](https://img.shields.io/github/actions/workflow/status/Pawel2923/projectcollab-app/prod-docker-build.yml?branch=main&label=Production%20Build)](https://github.com/Pawel2923/projectcollab-app/actions)

[![en](https://img.shields.io/badge/lang-en-red.svg)](https://github.com/Pawel2923/projectcollab-app/blob/main/README.md) [![pl](https://img.shields.io/badge/lang-pl-blue)](https://github.com/Pawel2923/projectcollab-app/blob/main/README.pl.md)

PLATFORMA DO ZARZĄDZANIA PROJEKTAMI Z INTEGRACJĄ METODOLOGII AGILE

ProjectCollab to aplikacja webowa umożliwiająca zarządzanie projektami
realizowanymi zgodnie z metodykami Agile (Scrum, Kanban) oraz komunikację zespołową. Aplikacja została
opracowana w ramach pracy inżynierskiej.

## Funkcjonalności

- **Uwierzytelnianie** przy użyciu kont Microsoft i Google, a także adresu e-mail i hasła.
- **Hierarchiczny, zakresowy system RBAC (Role-Based Access Control) z regułami opartymi na atrybutach** pozwalający na precyzyjną kontrolę dostępu do zasobów organizacji i projektów.
- **Nawigacja i wyszukiwanie** pozwalają na szybki dostęp do elementów aplikacji.
- **Organizacje i projekty** pozwalają na zarządzanie członkami zespołów i uporządkowanie pracy.
- **Czat tekstowy** pozwala na zintegrowaną komunikację zespołową i zachowanie kontekstu prac.
- **Tablica Kanban i lista zadań** pozwalają na wyświetlanie i zarządzanie zadaniami w projekcie.
- **Sprinty** pozwalają zarządzać backlogiem produktu i planować sprinty według iteracyjnego tworzenia oprogramowania.
- **Synchronizacja kalendarzy** Google i Microsoft, aby z łatwością śledzić terminy zadań.
- **Raporty** pozwalają na sprawdzanie poświęconego czasu i aktywności dla zadań.

---
## Uruchamianie aplikacji

### Wymagania wstępne

**Narzędzia**

- [Docker](https://www.docker.com/) (oraz Docker Compose v2)
- [Node.js (wersja 22 lub nowsza)](https://nodejs.org/en/download)

**Konfiguracja środowiska**

- **Development:** Skonfiguruj wymagane zmienne środowiskowe w pliku `.env` (skopiuj z `.env.example`).
- **Production:** Skonfiguruj produkcyjne zmienne środowiskowe w pliku `.env.prod.local`.

---
### Instrukcja instalacji / uruchomienia

#### Development

1. Zbuduj i uruchom:

```bash
docker compose up --build --wait
```

2. <a id="dev-step-2"></a>Wygeneruj klucze dla pakietu `lexik`:

```bash
docker compose exec api php bin/console lexik:jwt:generate-keypair
```

3. Zatrzymaj aplikację:

```bash
docker compose stop
```

#### Production

Wersja produkcyjna wykorzystuje `compose.yaml` oraz `compose.prod.yaml` i wymaga wskazania pliku zmiennych flagą `--env-file=.env.prod.local`.

1. Zbuduj obrazy:

```bash
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local build --no-cache
```

2. Uruchom aplikację:

```bash
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local up --wait --no-build
```

3. Wygeneruj klucze `lexik` dla środowiska produkcyjnego:

```bash
docker compose -f compose.yaml -f compose.prod.yaml --env-file=.env.prod.local exec api php bin/console lexik:jwt:generate-keypair
```

> [!NOTE]
> - Aplikacja korzysta z portów `80`, `443` oraz `5432`. Upewnij się, że te porty nie są zajęte.
> - Dane są utrwalane w wolumenie Dockera używanym przez usługę PostgreSQL.
> - Upewnij się, że klucze JWT zostały wygenerowane, aby uwierzytelnianie działało poprawnie.

#### Wczytywanie przykładowych danych do aplikacji (nie używać na środowisku produkcyjnym):

```bash
docker compose exec api php bin/console doctrine:fixtures:load --no-interaction
```

---
## Współtworzenie

Wszelki wkład i rozwój projektu są mile widziane! Zapoznaj się z naszymi [Zasadami Współtworzenia](CONTRIBUTING.pl.md) przed przesłaniem Pull Requesta lub utworzeniem zgłoszenia.

W kwestiach związanych z bezpieczeństwem zapoznaj się z [Polityką Bezpieczeństwa](SECURITY.pl.md).
