"""KrishiMitra AI — Dual-Model Leaf Validator + MobileNetV2 Disease & Grad-CAM Flask API."""
import io
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
os.environ.setdefault("KERAS_HOME", str(BASE_DIR / ".keras"))

import numpy as np
from flask import Flask, jsonify, request, send_file
from flask_cors import CORS
from PIL import Image, UnidentifiedImageError

from leaf_validator import load_leaf_validator, sanitize_json_value
from mandi_service import check_rate_limit, fetch_mandi_prices, validate_mandi_params
from model_bundle import ModelBundle, parse_class_label

MODELS_DIR = BASE_DIR / "models"
MAX_FILE_BYTES = 10 * 1024 * 1024
ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
INVALID_LEAF_MSG = "Invalid Image — Please upload a clear crop leaf photograph."

app = Flask(__name__)
app.json.allow_nan = False  # Ensure strict RFC JSON (never emit NaN tokens)
CORS(app, resources={r"/*": {"origins": os.getenv("CORS_ORIGINS", "*")}})

# Load BOTH models once at startup
bundle = ModelBundle(MODELS_DIR)
bundle.load()
leaf_validator = load_leaf_validator(MODELS_DIR)


def _decode_and_validate_upload():
    """Validate uploaded multipart image file and return (raw_bytes, decoded_pil_image, error_response)."""
    file = request.files.get("image") or request.files.get("file")
    if not file or not file.filename:
        return None, None, (
            jsonify(
                {
                    "ok": False,
                    "status": "error",
                    "errorCode": "no_image",
                    "error": "No image field provided.",
                }
            ),
            400,
        )

    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        return None, None, (
            jsonify(
                {
                    "ok": False,
                    "status": "error",
                    "errorCode": "unsupported_format",
                    "error": "Supported formats: JPEG, PNG, WEBP.",
                }
            ),
            400,
        )

    raw_bytes = file.read()
    if not raw_bytes or len(raw_bytes) > MAX_FILE_BYTES:
        return None, None, (
            jsonify(
                {
                    "ok": False,
                    "status": "error",
                    "errorCode": "invalid_size",
                    "error": "File size must be between 1 byte and 10 MB.",
                }
            ),
            400,
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as verify_im:
            verify_im.verify()
        with Image.open(io.BytesIO(raw_bytes)) as im:
            im.load()
            decoded_pil = im.copy()
        return raw_bytes, decoded_pil, None
    except (UnidentifiedImageError, OSError, ValueError):
        return None, None, (
            jsonify(
                {
                    "ok": False,
                    "status": "error",
                    "errorCode": "corrupt_image",
                    "error": "Corrupt or invalid image file.",
                }
            ),
            400,
        )


@app.get("/api/health")
@app.get("/health")
def health():
    val_info = leaf_validator.status_info()
    dual_ready = bool(bundle.is_ready and leaf_validator.is_available)
    payload = sanitize_json_value(
        {
            "ok": True,
            "status": "ok" if dual_ready else "degraded",
            "dual_model_ready": dual_ready,
            "model_loaded": bundle.is_ready,
            "disease_model_loaded": bundle.is_ready,
            "leaf_validator_loaded": leaf_validator.is_available,
            "architecture": bundle.architecture,
            "num_classes": len(bundle.labels),
            "classes": len(bundle.labels),
            "input_dimensions": [bundle.image_size, bundle.image_size, 3],
            "active_format": "H5" if bundle.is_ready else None,
            "active_formats": {
                "leaf_validator": val_info.get("active_format"),
                "disease_detector": "H5" if bundle.is_ready else None,
            },
            "gradcam_available": bundle.gradcam_available,
            "conv_layer": bundle.conv_layer_name,
            "tflite_available": bundle.tflite_interpreter is not None,
            "recorded_metrics": bundle.recorded_metrics,
            "supported_crops": bundle.supported_crops,
            "preprocessing_spec": bundle.preprocessing_spec(),
            "confidence_thresholds": bundle.thresholds,
            "leaf_validator": val_info,
            "non_leaf_validated": leaf_validator.is_available,
            "error": bundle.load_error or val_info.get("error"),
        }
    )
    resp = jsonify(payload)
    resp.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    resp.headers["Pragma"] = "no-cache"
    return resp


@app.get("/api/classes")
def list_classes():
    classes_out = []
    for idx, raw_label in enumerate(bundle.labels):
        crop, disease, is_healthy = parse_class_label(raw_label)
        classes_out.append(
            {
                "index": idx,
                "raw_label": raw_label,
                "crop": crop,
                "disease": disease,
                "is_healthy": is_healthy,
            }
        )
    return jsonify(
        {
            "ok": True,
            "count": len(classes_out),
            "crops": bundle.supported_crops,
            "classes": classes_out,
        }
    )


@app.get("/api/thresholds")
def get_thresholds():
    return jsonify(sanitize_json_value({"ok": True, "thresholds": bundle.thresholds}))


@app.get("/api/mandi")
def get_mandi_prices():
    """Fetch official daily AGMARKNET / data.gov.in wholesale prices with rate limit & caching."""
    forwarded_for = (request.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
    client_ip = forwarded_for or request.remote_addr or "local"
    allowed, retry_after = check_rate_limit(client_ip)
    if not allowed:
        resp = jsonify(
            {
                "ok": False,
                "mode": "rate_limited",
                "errorCode": "rate_limited",
                "message": f"Too many requests. Please wait {retry_after}s before retrying.",
                "records": [],
            }
        )
        resp.status_code = 429
        resp.headers["Retry-After"] = str(retry_after)
        return resp

    params, err_tuple = validate_mandi_params(request.args)
    if err_tuple:
        body, status = err_tuple
        return jsonify(body), status

    body, status = fetch_mandi_prices(params)
    return jsonify(sanitize_json_value(body)), status


@app.get("/api/model/tflite")
def get_tflite_model():
    if not bundle.tflite_path.is_file():
        return jsonify({"ok": False, "errorCode": "tflite_not_found"}), 404
    return send_file(bundle.tflite_path, mimetype="application/octet-stream", as_attachment=True)


@app.post("/api/validate-leaf")
def validate_leaf_only():
    """Stage 1 endpoint: executes real Leaf Validator inference only."""
    if not leaf_validator.is_available:
        val_info = leaf_validator.status_info()
        return (
            jsonify(
                {
                    "ok": False,
                    "status": "error",
                    "errorCode": "leaf_validator_unavailable",
                    "error": val_info.get("error") or "Leaf Validator model is not loaded.",
                    "leaf_validation": val_info,
                }
            ),
            503,
        )

    _, decoded_pil, err_resp = _decode_and_validate_upload()
    if err_resp is not None:
        return err_resp

    try:
        leaf_val = leaf_validator.validate(decoded_pil)
    except Exception as exc:
        return (
            jsonify(
                {
                    "ok": False,
                    "status": "error",
                    "errorCode": "leaf_validator_inference_failed",
                    "error": f"Leaf validation inference failed: {type(exc).__name__}",
                }
            ),
            503,
        )

    if not leaf_val["accepted"]:
        return (
            jsonify(
                {
                    "ok": False,
                    "status": "rejected",
                    "stage": "leaf_validation",
                    "errorCode": "invalid_leaf_image",
                    "error": INVALID_LEAF_MSG,
                    "leaf_validation": leaf_val,
                }
            ),
            422,
        )

    return jsonify({"ok": True, "status": "accepted", "stage": "leaf_validation", "leaf_validation": leaf_val})


@app.post("/api/predict")
@app.post("/predict")
def predict():
    """Dual-Model Pipeline: Stage 1 Leaf Validator -> Stage 2 Disease Detector + Grad-CAM."""
    if not leaf_validator.is_available:
        val_info = leaf_validator.status_info()
        return (
            jsonify(
                {
                    "ok": False,
                    "status": "error",
                    "errorCode": "leaf_validator_unavailable",
                    "error": val_info.get("error") or "Leaf Validator model is not loaded.",
                    "leaf_validation": val_info,
                }
            ),
            503,
        )

    if not bundle.is_ready:
        return (
            jsonify(
                {
                    "ok": False,
                    "status": "error",
                    "errorCode": "model_not_loaded",
                    "error": bundle.load_error or "Trained H5 disease model is not loaded.",
                }
            ),
            503,
        )

    raw_bytes, decoded_pil, err_resp = _decode_and_validate_upload()
    if err_resp is not None:
        return err_resp

    # Stage 1: Mandatory Real Leaf Validation Gate (never bypassed)
    try:
        leaf_validation = leaf_validator.validate(decoded_pil)
    except Exception as exc:
        return (
            jsonify(
                {
                    "ok": False,
                    "status": "error",
                    "errorCode": "leaf_validator_inference_failed",
                    "error": f"Leaf validation inference failed: {type(exc).__name__}",
                }
            ),
            503,
        )

    if not leaf_validation["accepted"]:
        return (
            jsonify(
                {
                    "ok": False,
                    "status": "rejected",
                    "stage": "leaf_validation",
                    "errorCode": "invalid_leaf_image",
                    "error": INVALID_LEAF_MSG,
                    "leaf_validation": leaf_validation,
                    "disease_inference_executed": False,
                    "diagnosis_confirmed": False,
                    "treatment_allowed": False,
                    "spray_handoff_allowed": False,
                }
            ),
            422,
        )

    # Stage 2: Disease Detection (preserves original 224x224 RGB / 255 preprocessing)
    try:
        pil_img, batch = bundle.preprocess_bytes(raw_bytes)
    except (UnidentifiedImageError, OSError, ValueError):
        return (
            jsonify(
                {
                    "ok": False,
                    "status": "error",
                    "errorCode": "corrupt_image",
                    "error": "Corrupt or invalid image file.",
                }
            ),
            400,
        )

    selected_crop = (request.form.get("crop") or "auto").strip()

    # Security: users may tighten disease threshold upward, never lower below backend calibrated/default baseline
    min_conf_override = None
    raw_thresh = (request.form.get("confidence_threshold") or "").strip()
    baseline_min_conf = float(bundle.thresholds.get("default_min_confidence", 0.60))
    if raw_thresh:
        try:
            parsed_t = float(raw_thresh)
            if parsed_t > 1.0:
                parsed_t = parsed_t / 100.0
            if baseline_min_conf <= parsed_t <= 0.99:
                min_conf_override = parsed_t
        except ValueError:
            pass

    try:
        preds = bundle.predict_h5(batch)
    except Exception as exc:
        return (
            jsonify(
                {
                    "ok": False,
                    "status": "error",
                    "errorCode": "inference_failed",
                    "error": f"Model inference failed: {type(exc).__name__}",
                }
            ),
            500,
        )

    top_indices = np.argsort(preds)[::-1][:3]
    best_idx = int(top_indices[0])
    raw_label = bundle.labels[best_idx]
    crop, disease, is_healthy = parse_class_label(raw_label)
    crop_info = bundle.compare_selected_crop(selected_crop, crop)
    safety = bundle.assess_prediction_safety(
        pil_img, preds, predicted_crop=crop, min_conf_override=min_conf_override
    )
    gradcam_ok, heat_b64, overlay_b64 = bundle.generate_gradcam(pil_img, batch, best_idx)

    diagnosis_confirmed = (
        bool(leaf_validation["accepted"])
        and (not safety["uncertain"])
        and (not crop_info["crop_mismatch"])
        and (not safety["ood_warning"])
    )

    top3_list = []
    for idx in top_indices:
        lbl = bundle.labels[int(idx)]
        c_name, d_name, h_flag = parse_class_label(lbl)
        top3_list.append(
            {
                "index": int(idx),
                "class": lbl,
                "label": f"{c_name} — {d_name}",
                "crop": c_name,
                "disease": d_name,
                "is_healthy": h_flag,
                "confidence": round(float(preds[int(idx)]) * 100.0, 2),
            }
        )

    return jsonify(
        sanitize_json_value(
            {
                "ok": True,
                "status": "success",
                "stage": "complete",
                "disease_inference_executed": True,
                "diagnosis_confirmed": diagnosis_confirmed,
                "treatment_allowed": diagnosis_confirmed,
                "spray_handoff_allowed": diagnosis_confirmed,
                "predicted_class": raw_label,
                "crop": crop,
                "disease": disease,
                "is_healthy": is_healthy,
                "confidence": round(float(preds[best_idx]) * 100.0, 2),
                "top_3": top3_list,
                "predictions": top3_list,
                "selected_crop": crop_info["selected_crop"],
                "crop_match": crop_info["crop_match"],
                "crop_mismatch": crop_info["crop_mismatch"],
                "crop_mismatch_reason": crop_info["mismatch_reason"],
                "uncertain": safety["uncertain"],
                "uncertainty_message": safety["uncertainty_message"],
                "uncertainty_reason": safety["uncertainty_reason"],
                "ood_warning": safety["ood_warning"],
                "ood_reason": safety["ood_reason"],
                "applied_thresholds": safety["applied_thresholds"],
                "leaf_validation": leaf_validation,
                "gradcam_available": gradcam_ok,
                "gradcam_heatmap_base64": heat_b64,
                "gradcam_overlay_base64": overlay_b64,
                "gradcam_layer": bundle.conv_layer_name or "",
                "active_format": "H5",
                "model_limitations": (
                    f"Leaf Validator checks leaf presence only ({leaf_validator.architecture}). "
                    f"Disease Detector ({bundle.architecture}) covers {len(bundle.labels)} PlantVillage, Rice, and Mango classes "
                    f"({bundle.image_size}x{bundle.image_size} RGB / 255). Unsupported crops may be misclassified. "
                    "Grad-CAM visualizes activation gradients and does not measure disease severity or infected area."
                ),
            }
        )
    )


if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    app.run(host="127.0.0.1", port=port, debug=False)
