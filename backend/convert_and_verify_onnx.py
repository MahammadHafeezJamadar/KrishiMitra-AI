"""Convert Leaf Validator (.keras) and Disease Detector V1 (.h5) to ONNX without retraining
and run strict numerical & threshold parity validation against the original TensorFlow/Keras models.
"""
import hashlib
import json
import os
import sys
import time
from pathlib import Path

os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")
BASE_DIR = Path(__file__).resolve().parent
(BASE_DIR / ".keras").mkdir(exist_ok=True)
os.environ["KERAS_HOME"] = str(BASE_DIR / ".keras")
os.environ["USERPROFILE"] = str(BASE_DIR)
os.environ["HOME"] = str(BASE_DIR)
sys.path.insert(0, str(BASE_DIR))

import numpy as np
import onnxruntime as ort
import tensorflow as tf
import tf2onnx
from PIL import Image

from h5_compat import load_h5_model_compat

MODELS_DIR = BASE_DIR / "models"
OUT_DIR = BASE_DIR.parent / "kishanmitra-next" / "public" / "models" / "offline"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def preprocess_validator_pil(img: Image.Image) -> np.ndarray:
    im = img.convert("RGB").resize((160, 160), Image.Resampling.BILINEAR)
    arr = np.asarray(im, dtype=np.float32)  # 0..255 float32 (normalization embedded)
    return np.expand_dims(arr, axis=0)


def preprocess_disease_pil(img: Image.Image) -> np.ndarray:
    im = img.convert("RGB").resize((224, 224), Image.Resampling.BILINEAR)
    arr = np.asarray(im, dtype=np.float32) / 255.0  # external /255
    return np.expand_dims(arr, axis=0)


def gather_test_images():
    roots = [
        BASE_DIR.parent / "kishanmitra-next" / "public" / "images",
        BASE_DIR / "tests",
    ]
    exts = {".jpg", ".jpeg", ".png", ".webp"}
    imgs = []
    for root in roots:
        if not root.exists():
            continue
        for p in sorted(root.rglob("*")):
            if p.suffix.lower() in exts:
                imgs.append(p)
                if len(imgs) >= 12:
                    return imgs
    return imgs


def main():
    val_cfg = json.loads((MODELS_DIR / "leaf_validator_config.json").read_text(encoding="utf-8"))
    val_threshold = float(val_cfg["accept_threshold"])

    print("[1/4] Loading Leaf Validator (.keras) and Disease Detector V1 (.h5)...")
    val_model = tf.keras.models.load_model(str(MODELS_DIR / "leaf_validator.keras"), compile=False)
    dis_model = load_h5_model_compat(MODELS_DIR / "crop_disease_model.h5")

    val_onnx_path = OUT_DIR / "leaf_validator.onnx"
    dis_onnx_path = OUT_DIR / "crop_disease_model.onnx"

    print("[2/4] Converting Leaf Validator -> ONNX (opset=15)...")
    val_spec = (tf.TensorSpec((None, 160, 160, 3), tf.float32, name="input_image"),)
    tf2onnx.convert.from_keras(val_model, input_signature=val_spec, opset=15, output_path=str(val_onnx_path))

    print("[3/4] Converting Disease Detector V1 -> ONNX (opset=15)...")
    dis_spec = (tf.TensorSpec((None, 224, 224, 3), tf.float32, name="input_image"),)
    tf2onnx.convert.from_keras(dis_model, input_signature=dis_spec, opset=15, output_path=str(dis_onnx_path))

    print("[4/4] Running strict numerical & threshold parity validation...")
    val_sess = ort.InferenceSession(str(val_onnx_path), providers=["CPUExecutionProvider"])
    dis_sess = ort.InferenceSession(str(dis_onnx_path), providers=["CPUExecutionProvider"])
    val_in_name = val_sess.get_inputs()[0].name
    dis_in_name = dis_sess.get_inputs()[0].name

    rng = np.random.default_rng(42)
    sample_imgs = gather_test_images()

    val_inputs = [rng.uniform(0, 255, size=(1, 160, 160, 3)).astype(np.float32) for _ in range(4)]
    dis_inputs = [rng.uniform(0, 1, size=(1, 224, 224, 3)).astype(np.float32) for _ in range(4)]

    for p in sample_imgs:
        try:
            with Image.open(p) as im:
                val_inputs.append(preprocess_validator_pil(im))
                dis_inputs.append(preprocess_disease_pil(im))
        except Exception:
            pass

    val_max_diff = 0.0
    val_decision_matches = 0
    val_times = []
    for x in val_inputs:
        t0 = time.perf_counter()
        onnx_out = float(val_sess.run(None, {val_in_name: x})[0].reshape(-1)[0])
        val_times.append((time.perf_counter() - t0) * 1000.0)
        keras_out = float(val_model(x, training=False).numpy().reshape(-1)[0])
        diff = abs(onnx_out - keras_out)
        val_max_diff = max(val_max_diff, diff)
        if (onnx_out >= val_threshold) == (keras_out >= val_threshold):
            val_decision_matches += 1

    dis_max_diff = 0.0
    dis_top1_matches = 0
    dis_top3_matches = 0
    dis_times = []
    for x in dis_inputs:
        t0 = time.perf_counter()
        onnx_probs = dis_sess.run(None, {dis_in_name: x})[0].reshape(-1)
        dis_times.append((time.perf_counter() - t0) * 1000.0)
        keras_probs = dis_model(x, training=False).numpy().reshape(-1)
        diff = float(np.max(np.abs(onnx_probs - keras_probs)))
        dis_max_diff = max(dis_max_diff, diff)
        if int(np.argmax(onnx_probs)) == int(np.argmax(keras_probs)):
            dis_top1_matches += 1
        top3_onnx = list(np.argsort(onnx_probs)[-3:][::-1])
        top3_keras = list(np.argsort(keras_probs)[-3:][::-1])
        if top3_onnx == top3_keras:
            dis_top3_matches += 1

    val_parity_ok = (val_max_diff < 1e-3) and (val_decision_matches == len(val_inputs))
    dis_parity_ok = (dis_max_diff < 1e-3) and (dis_top1_matches == len(dis_inputs)) and (dis_top3_matches == len(dis_inputs))
    both_ok = bool(val_parity_ok and dis_parity_ok)

    class_names_raw = json.loads((MODELS_DIR / "class_names.json").read_text(encoding="utf-8"))
    if isinstance(class_names_raw, dict):
        ordered_labels = [class_names_raw[str(i)] for i in range(len(class_names_raw))]
    else:
        ordered_labels = list(class_names_raw)

    manifest = {
        "version": "1.0.0-v1-experimental",
        "runtime": "onnxruntime-web-wasm",
        "generatedUtc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "parityVerified": both_ok,
        "models": {
            "leafValidator": {
                "url": "/models/offline/leaf_validator.onnx",
                "inputName": val_in_name,
                "sizeBytes": val_onnx_path.stat().st_size,
                "sha256": sha256_file(val_onnx_path),
                "inputSize": [160, 160],
                "pixelRange": "0-255_float32_embedded_rescaling",
                "acceptThreshold": val_threshold,
                "parity": {
                    "samplesTested": len(val_inputs),
                    "maxAbsDiff": round(val_max_diff, 8),
                    "decisionMatches": f"{val_decision_matches}/{len(val_inputs)}",
                    "meanLatencyMs": round(float(np.mean(val_times)), 2),
                    "passed": val_parity_ok,
                },
            },
            "diseaseDetector": {
                "url": "/models/offline/crop_disease_model.onnx",
                "inputName": dis_in_name,
                "sizeBytes": dis_onnx_path.stat().st_size,
                "sha256": sha256_file(dis_onnx_path),
                "inputSize": [224, 224],
                "pixelRange": "0-1_float32_divide_255",
                "numClasses": len(ordered_labels),
                "labels": ordered_labels,
                "parity": {
                    "samplesTested": len(dis_inputs),
                    "maxAbsDiff": round(dis_max_diff, 8),
                    "top1Matches": f"{dis_top1_matches}/{len(dis_inputs)}",
                    "top3Matches": f"{dis_top3_matches}/{len(dis_inputs)}",
                    "meanLatencyMs": round(float(np.mean(dis_times)), 2),
                    "passed": dis_parity_ok,
                },
            },
        },
        "limitations": [
            "Disease Detector V1 remains experimental (19.82% top-1 accuracy on independent field photos).",
            "Grad-CAM heatmaps require the server Flask backend and are unavailable offline.",
            "No pesticide or chemical dosage is recommended automatically offline.",
        ],
    }

    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(json.dumps(manifest, indent=2))
    if not both_ok:
        sys.exit(2)


if __name__ == "__main__":
    main()
