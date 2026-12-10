# KrishiMitra AI — Team AGRONEXUS

**Team Name:** AGRONEXUS — *Where Agriculture Meets Intelligence.*  
**Project Tagline:** *Empowering Farmers. Engineering the Future.*  
**Philosophy:** **DETECT. EXPLAIN. PREVENT. PROTECT.**  
**Slogan:** *Apni Fasal Ki Raksha Karo 🌾*

## Architecture

- `kishanmitra-next/` — React 19 + Next.js 16 App Router frontend (`npm run dev`, `npm run build`, `npm test`)
- `flask-backend/` — Python Flask inference & Grad-CAM server for custom-trained MobileNetV2 (`.h5`, 224×224 RGB normalized `/ 255.0`)
- `SETUP.bat` / `START.bat` — Windows setup and startup scripts

## Primary Navigation

`HOME` · `AI DETECT` · `DASHBOARD` · `DECISION ENGINE` · `WEATHER` · `MANDI PRICES` · `CROP CALENDAR` · `FARM ECONOMICS` · `FARMER SUPPORT`

## Setup & Running Locally

1. Run `SETUP.bat` (or manually install `npm install` in `kishanmitra-next/` and `pip install -r requirements.txt` in `flask-backend/`).
2. Place your existing trained MobileNetV2 `.h5` model and `class_indices.json` (plus optional `.tflite` export) into `flask-backend/models/`.
3. Copy `kishanmitra-next/.env.example` to `kishanmitra-next/.env.local` and set `NEXT_PUBLIC_MODEL_API_URL=http://localhost:5000`.
4. Run `START.bat` (or start Flask on `:5000` and Next.js on `:3000`).

## Strict No-Fake-Data Policy

- **AI Detect**: Displays `MODEL NOT CONNECTED` when the Flask backend or `.h5` weights are unavailable; filename-based matching is disabled in production.
- **Grad-CAM**: Generated dynamically from convolutional gradients in `flask-backend/app.py`; never uses static heatmaps or claims severity percentages.
- **Mandi Prices**: Requires `NEXT_PUBLIC_MANDI_API_URL`; displays an unavailable notice rather than synthetic prices.
- **Weather**: Fetches live Open-Meteo Forecast & Geocoding API data for all 28 Indian states + 8 UTs; heuristic disease risk alerts are explicitly distinguished from MobileNetV2 predictions.
- **Farmer Support & Store**: Store is disabled and hidden from navigation; fictional expert profiles and simulated bookings are removed in favor of verified GoI schemes, Kisan Call Centre (`1800-180-1551`), and ICAR/KVK/mKisan resources.
- **Offline TFLite Inference**: Browser WASM TFLite runtime is reported as pending while PWA app shell caching and Flask server inference remain active.
