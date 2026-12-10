# KrishiMitra AI — Dual-Model Deep Learning Agricultural Platform

**Developed by:** Team **AGRONEXUS** (*Where Agriculture Meets Intelligence.*)  
**Tagline:** *Empowering Farmers. Engineering the Future.*  
**Philosophy:** **DETECT. EXPLAIN. PREVENT. PROTECT.**  
**Slogan:** *Apni Fasal Ki Raksha Karo 🌾*

## Architecture

- `kishanmitra-next/` — Mobile-first React 19 + Next.js 16 App Router frontend (`npm run dev`, `npm run build`, `npm test`), Modern Organic AgriTech UI (`#14532D`, `#84CC16`, `#F8F7F0`, `#EAB308`, `#17251B`), official Concept No. 1 logo (`public/branding/`), native mobile bottom navigation, and same-origin `/api/model/[...path]` LAN proxy.
- `backend/` — Python 3.11 Flask Dual-Model inference & Grad-CAM API (`app.py`, `leaf_validator.py`, `model_bundle.py`, `h5_compat.py`, `check_model.py`, `evaluate.py`):
  - **Stage 1 — Leaf Validator**: `backend/models/leaf_validator.keras` (with `.h5` fallback), MobileNetV2 alpha `0.75`, `160×160` RGB `float32` `[0..255]` (`Rescaling(1/127.5, offset=-1)` embedded — never divide by 255 externally), calibrated acceptance threshold `0.8017197847366333`. Validator TFLite is disabled (parity failed).
  - **Stage 2 — Disease Detector**: `backend/models/crop_disease_model.h5` (and `.tflite`), MobileNetV2 (`224×224` RGB `/ 255.0`), 49 classes across 16 crops, `tf.GradientTape` Grad-CAM (`out_relu`).

## Quick Start (Windows)

1. Run `SETUP.bat` to create `backend\.venv` with Python 3.11, install TensorFlow/Flask dependencies, verify both Leaf Validator and Disease Detector bundles, and install Next.js dependencies.
2. Run `START.bat` to launch the Flask Dual-Model API (`http://127.0.0.1:5000`) and LAN-accessible Next.js frontend (`http://localhost:3000`).
3. Run `CHECK_MODEL.bat [optional_leaf_image_path]` to verify both models, Grad-CAM, and live `/api/health`.

## API Endpoints (Flask Backend on `:5000`)

- `GET /api/health` — Reports `dual_model_ready`, separate load statuses (`leaf_validator_loaded`, `disease_model_loaded`), active formats (`KERAS`/`H5`), validator threshold (`0.8017197847366333`), `field_validation_complete: false`, and Grad-CAM availability.
- `GET /api/classes` — Lists all 49 supported classes and 16 unique crops.
- `GET /api/thresholds` — Exposes calibrated/configured disease confidence thresholds (`thresholds.json`).
- `POST /api/validate-leaf` — Stage 1 leaf validation gate (returns HTTP `422` if rejected, `503` if validator unavailable).
- `POST /api/predict` — Full Dual-Model pipeline: validates upload → executes Stage 1 Leaf Validator (returns `422` without calling disease model if rejected, `503` if validator unavailable) → executes Stage 2 Disease Detector (`224×224` `/255`) + crop mismatch verification + safety checks + Grad-CAM.

## Batch Evaluation

Run `backend/evaluate.py` against independently labelled leaf images:
```bat
backend\.venv\Scripts\python.exe backend\evaluate.py --dataset-dir backend\eval_datasets\validation --calibrate
```
Generates `summary.json`, `confusion_matrix.csv`, `crop_wise_accuracy.csv`, `misclassifications.csv`, and `evaluation_report.md` inside `backend/eval_reports/`.

## Recorded Metrics & Honest Limitations

- **Leaf Validator (`leaf_validator_metrics.json`)**: `test` accuracy `99.94%`, leaf recall `99.87%`, false accept rate `0%` (`10,912` total dataset images). Checks **leaf presence only** (not crop species or model support). **Independent field validation: Pending**.
- **Disease Detector (`model_config.json`)**: Recorded test accuracy `92.78%`, top-3 `99.14%` (PlantVillage, Rice, Mango). Unsupported crops or non-standard field scenes can still trigger uncertain/mismatched results.
- **Grad-CAM**: Visualizes convolutional gradients (`out_relu`) influencing predictions and does not measure infected area or severity.
- **Offline TFLite**: Browser-side offline inference remains pending.
