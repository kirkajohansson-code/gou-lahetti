# Gou Helsinki

Wolt-tyylinen ruoka- ja kauppakuljetussovellus Helsingin oikeilla toimipaikoilla.
Rakennettu yhdistämällä **OpenStreetMap (Overpass API)**, paikallinen **Gemma 4 (Ollama)**, **Next.js + Tailwind CSS**, **Firebase** ja **GitHub Actions**.

## Projektirakenne

- `pipeline/` — Python-dataputki (`schemas.py`, `overpass_fetch.py`, `gemma_pipeline.py`, `seed_firestore.py`)
- `data/venues/` — Toimipaikkakohtaiset JSON-tiedostot (`<id>.json`), jotta ajo jatkuu keskeytyksestä automaattisesti
- `web/` — Next.js-web-sovellus (etusivu, haku, suodattimet, ravintolanäkymä, lisävalinnat, ostoskori, ALV-erittely, kassavirta)
- `firebase.json` & `firestore.rules` — Firebase-konfiguraatio ja tietoturvasäännöt
- `.github/workflows/deploy.yml` — GitHub Actions CI-tarkistus

## 1. Datan generointi paikallisella Gemma 4:llä

```bash
# Hae lisää Helsingin toimipaikkoja OpenStreetMapista
pipeline/.venv/bin/python pipeline/overpass_fetch.py --limit 100

# Generoi ruokalistat paikallisella gemma4:26b-mallilla (jatkaa aina siitä mihin jäi)
pipeline/.venv/bin/python pipeline/gemma_pipeline.py --limit 20 --model gemma4:26b

# Päivitä web-sovelluksen paikallinen snapshot
pipeline/.venv/bin/python pipeline/seed_firestore.py --local-only
```

## 2. Web-sovelluksen käynnistys paikallisesti

```bash
cd web
npm run dev
```

Avaa selaimessa `http://localhost:3000`.

## 3. Firebase- ja GitHub-kytkentä

1. Luo projekti [Firebase Consolessa](https://console.firebase.google.com/) ja ota käyttöön **Firestore** sekä **App Hosting**.
2. Kopioi `web/.env.local.example` -> `web/.env.local` ja täytä Firebase-avaimet.
3. Vie `data/venues/*.json` Firestoreen:
   ```bash
   pipeline/.venv/bin/python pipeline/seed_firestore.py
   ```
4. Julkaise `firestore.rules`:
   ```bash
   firebase deploy --only firestore:rules
   ```
5. Puske koodi GitHub-repositorioon ja yhdistä se Firebase App Hostingiin automaattista julkaisua varten.
