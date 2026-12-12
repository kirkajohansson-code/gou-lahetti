# Gou — Arkkitehtuuri & API-integraatiokooste (Honkio)

- **GitHub-repositorio:** https://github.com/kirkajohansson-code/gou-lahetti
- **Live-esikatselu (Frontend):** https://gou-lahetti-fi.web.app

---

## 1. Kokonaisarkkitehtuuri

Sovellus koostuu kolmesta toisistaan riippumattomasta kerroksesta:

```mermaid
flowchart LR
  User["Asiakas / Kauppias / Lähetti (Next.js 15)"] -->|"REST + JWT + HttpOnly Cookie"| API["Python / Flask API (api/)"]
  API -->|"pymongo"| DB["MongoDB (Honkio)"]
  Pipeline["Python Data Pipeline (pipeline/)"] -->|"OSM + Serper + Unsplash + Groq/Gemma 4"| Data["venues.json (1 718 toimipaikkaa)"]
  Data --> User
```

### A. Frontend (`web/`)
- **Teknologia:** Next.js 15 (App Router), TypeScript, Tailwind CSS.
- **Julkaisu:** Staattinen export (`web/out`) Firebase Hostingissa (`gou-lahetti-fi.web.app`), 1 753 esigeneroitua sivua.
- **Päänäkymät:**
  - `/` — Etusivu (1 718 toimipaikkaa, 5 kaupunkia + 10 Helsingin kaupunginosaa, 13 toimialaa, suosikit, osoitteen syöttö, `FI / SV / EN`).
  - `/venue/[slug]` — Ravintola-/kauppasivu (menu, kategoriat, myymälähaku, tuoteoptiot).
  - `/track` — Asiakkaan 5-vaiheinen live-tilauksen seuranta.
  - `/merchant` — Kauppiaan keittiönäyttö (äänihälytys, 1-napin valmistusaika, tuotteen saatavuus, Stripe Connect -tilitys & ALV-raportti).
  - `/courier-app` — Lähettisovellus (KHO-yhteensopiva Y-tunnuskuriiri, keikkakortti, `#A42`-noutovahvistus, ovikuva).
  - `/partner` & `/couriers` — Monikieliset kumppani- ja lähettihakemussivut.
  - `/admin` — Hallintapaneeli & Serper-tarkistettu Wolt Gap Analysis.
- **API-client (`web/src/lib/apiClient.ts`):**
  - Lukee ympäristömuuttujan `NEXT_PUBLIC_API_URL`.
  - Jos `NEXT_PUBLIC_API_URL` on asetettu, `apiFetch()` reitittää kirjautumisen, tilaukset ja hakemukset suoraan Honkion Flask/MongoDB-API:iin `credentials: "include"` + in-memory Bearer JWT -tokenilla (automaattinen 401 → `/auth/refresh` -uusinta).

### B. Honkio-yhteensopiva Backend (`api/`)
- **Teknologia:** Python 3 / Flask + `flask-cors` + `pyjwt` + `pymongo`.
- **Tietokanta (`api/db.py`):**
  - Kun `MONGO_URI` on asetettu, käyttää suoraan MongoDB:tä (`pymongo`).
  - Ilman `MONGO_URI`:a toimii paikallisella muistivarastolla kehitystä/testausta varten.
- **Moduulit (single-responsibility blueprints):**
  - `api/app.py` — Sovelluksen käynnistys, CORS (`supports_credentials=True`), `/health`.
  - `api/auth.py` — JWT access token (in-memory) + `HttpOnly; SameSite=Lax` refresh-eväste, SHA-256-hashaus tietokannassa ja token-rotaatio.
  - `api/venues.py` — Toimipaikkojen ja menujen haku.
  - `api/orders.py` — Tilausten luonti, tilasiirtymät (`new` → `preparing` → `ready` → `picked_up` → `delivered`) ja Suomen 2026 ALV-laskenta (`13.5 %` / `25.5 %` / `0 %`).
  - `api/couriers.py` — Kuriirihakemukset (`Y-tunnus` + `vatRegistered` ALV-rekisteristatus).

---

## 2. Backend REST API -rajapinnat (`api/`)

| Metodi | Polku | Kuvaus | Auth |
|---|---|---|---|
| `GET` | `/health` | Palvelun tila ja MongoDB-yhteys | Julkinen |
| `POST` | `/auth/login` | Kirjautuminen -> palauttaa `accessToken` + asettaa `HttpOnly` refresh-evästeen | Julkinen |
| `POST` | `/auth/refresh` | Uusii `accessToken`:n ja kierrättää refresh-tokenin (SHA-256) | Refresh-eväste |
| `POST` | `/auth/logout` | Mitätöi refresh-tokenin tietokannasta ja tyhjentää evästeen | Refresh-eväste |
| `GET` | `/api/venues` | Listaa toimipaikat (`?city=`, `?type=`, `?q=`) | Julkinen |
| `GET` | `/api/venues/<slug>` | Yksittäisen toimipaikan tiedot ja menu | Julkinen |
| `GET` | `/api/venues/<slug>/menu` | Yksittäisen ravintolan ruokalista, täyte-/poisto-optiot ja hinnat (`?available_only=true`) | Julkinen |
| `GET` | `/api/venues/<slug>/items/<item_id>` | Yksittäinen annos + kaikki täyteoptiot ja lisähinnat | Julkinen |
| `GET` | `/api/orders` | Listaa tilaukset (`?status=`, `?venueId=`) | Bearer JWT |
| `POST` | `/api/orders` | Luo uuden tilauksen + `#A42`-noutokoodin | Bearer JWT / Asiakas |
| `PATCH` | `/api/orders/<id>/status` | Päivittää tilauksen vaiheen (`preparing`, `ready`, `picked_up`, `delivered`) | Bearer JWT |
| `POST` | `/api/couriers/apply` | Tallentaa lähettihakemuksen (`businessId`, `vatRegistered`, `vehicle`) | Julkinen |
| `GET` | `/api/couriers` | Listaa lähetit ja hakemukset | Bearer JWT (Admin) |

---

## 3. Ulkoiset API:t dataputkessa (`pipeline/`)

Dataputki ajetaan erillään tuotantoliikenteestä (avaimet vain paikallisessa gitignoroidussa `pipeline/.env`-tiedostossa):

| API / Lähde | Käyttötarkoitus | Skripti |
|---|---|---|
| **OpenStreetMap Overpass API** | 1 718 toimipaikan sijainnit, osoitteet, kategoriat ja kotisivut | `pipeline/overpass_fetch.py` |
| **Serper.dev (Google Search API)** | Kaikkien 1 718 toimipaikan faktapohjainen `site:wolt.com` -tarkistus | `pipeline/serper_wolt_verify.py` |
| **Unsplash API** | 395 uniikkia kategoriakohtaista ruoka- ja tuotekuvaa | `pipeline/fix_unique_images.py` |
| **Groq API (`openai/gpt-oss-20b`) + Ollama (`gemma4:26b`)** | Kotisivujen ruokalistojen poiminta & ristiriita-auditointi | `pipeline/extract_real_menus.py` |
| **Yritysten omat verkkosivut + Google Favicon** | 1 182 yrityksen alkuperäiset, muuttamattomat logot | `pipeline/fetch_logos.py` |

---

## 4. Käyttöönotto Honkion ympäristöön (3 askelta)

```bash
# 1. Kloonaa repo ja asenna Python-riippuvuudet
git clone https://github.com/kirkajohansson-code/gou-lahetti.git
cd gou-lahetti
python3 -m venv .venv && source .venv/bin/activate
pip install flask flask-cors pyjwt pymongo

# 2. Aseta ympäristömuuttujat ja käynnistä API
export MONGO_URI="mongodb+srv://<user>:<pass>@<cluster>/gou"
export JWT_SECRET="<vahva-salaisuus>"
export CORS_ORIGIN="https://gou-lahetti-fi.web.app"
python api/app.py

# 3. Kytke frontend Honkion API:iin (web/.env.local)
NEXT_PUBLIC_API_URL=https://<honkio-api-osoite>
```

---

## 5. Liiketoimintamalli, Stripe Connect Express & 66 kaupungin laajennus

- **Hinnoittelumalli (ALV-erittely 2026):**
  - Ravintolakomissio: **5 %** (ALV 25,5 %)
  - Asiakkaan palvelumaksu: **1,00 €** (ALV 25,5 %)
  - Alustan veroton liikevaihto: keskimäärin **2,05 € / tilaus** (25 € ruokakorilla), erillään GMV:stä.
  - Maksuvirta: **Stripe Connect Express** (`application_fee_amount`, viikkotilitys 500 myyjälle + 250 Y-tunnuskuskille = 750 Express-tiliä).
- **Tavoiteskaala (500 aktiivista myyjää):**
  - 5 tilausta/pv/myyjä → 75 000 tilausta/kk → **1,84 M€ vuosiliikevaihto (alv 0 %)** → yli **+71 000 €/kk** liiketulos.
  - 10 tilausta/pv/myyjä → 150 000 tilausta/kk → **3,68 M€ vuosiliikevaihto (alv 0 %)** → **+155 000 €/kk** liiketulos.
- **Kaupunkilaajennus (66 kuntaa, tallennettu `web/src/data/rolloutCities.ts`):**
  - **Aalto 1 & 2 (17 kpl):** Helsinki, Espoo, Vantaa, Kauniainen, Tampere, Pirkkala, Turku, Kaarina, Raisio, Oulu, Kempele, Jyväskylä, Lahti, Kuopio, Pori, Vaasa, Rovaniemi.
  - **Aalto 3 (49 kpl):** Maakuntakeskukset, seutukaupungit ja Uudenmaan kehys (Forssa → Ylöjärvi).

