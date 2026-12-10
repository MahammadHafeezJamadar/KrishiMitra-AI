"""Verification tool for KrishiMitra AI Dual-Model (Leaf Validator + Disease Detector) & Flask server."""
import argparse
import os
import sys
import urllib.request
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
os.environ.setdefault("KERAS_HOME", str(BASE_DIR / ".keras"))

import numpy as np
from PIL import Image

from leaf_validator import load_leaf_validator
from model_bundle import ModelBundle


def main():
    parser = argparse.ArgumentParser(description="Check KrishiMitra AI dual-model bundle and Flask server.")
    parser.add_argument("--image", help="Optional path to a leaf image for dual-model verification.")
    parser.add_argument("--url", help="Optional running Flask URL (e.g. http://127.0.0.1:5000) to probe.")
    args = parser.parse_args()

    bundle = ModelBundle(BASE_DIR / "models")
    bundle.load()
    validator = load_leaf_validator(BASE_DIR / "models")
    v_info = validator.status_info()

    print(f"Leaf Validator:   loaded={validator.is_available} format={v_info.get('active_format')} threshold={v_info.get('threshold')} input={v_info.get('input_dimensions')}")
    print(f"Disease Model:    loaded={bundle.is_ready} arch={bundle.architecture} classes={len(bundle.labels)}/{len(bundle.supported_crops)} crops input={bundle.image_size}x{bundle.image_size}x3")
    print(f"Preproc Spec:     {bundle.preprocessing_spec()}")
    print(f"Grad-CAM Layer:   {bundle.conv_layer_name} (submodel={bundle.submodel_name})")
    print(f"Disease TFLite:   {bundle.tflite_interpreter is not None} (error={bundle.tflite_error})")

    if not bundle.is_ready or not validator.is_available:
        sys.exit(1)

    if args.image:
        img_path = Path(args.image)
        raw_bytes = img_path.read_bytes()
        val_res = validator.validate_bytes(raw_bytes)
        print(f"Stage 1 Leaf Val: accepted={val_res['accepted']} score={val_res['leaf_score']:.6f} (threshold={val_res['threshold']:.6f})")
        if not val_res["accepted"]:
            print("Stage 2 Skipped:  Rejected by Leaf Validator (disease model not executed).")
            return
        pil_img, batch = bundle.preprocess_bytes(raw_bytes)
        h5_probs = bundle.predict_h5(batch)
        h5_idx = int(np.argmax(h5_probs))
        print(f"Stage 2 H5 Pred:  {bundle.labels[h5_idx]} ({h5_probs[h5_idx]*100:.2f}%)")
        if bundle.tflite_interpreter is not None:
            tf_probs = bundle.predict_tflite(batch)
            tf_idx = int(np.argmax(tf_probs))
            max_diff = float(np.max(np.abs(h5_probs - tf_probs)))
            print(f"Stage 2 TFLite:   {bundle.labels[tf_idx]} ({tf_probs[tf_idx]*100:.2f}%) | max_diff={max_diff:.6f}")
        ok, heat, _ = bundle.generate_gradcam(pil_img, batch, h5_idx)
        print(f"Grad-CAM Ready:   {ok} (bytes={len(heat)})")

    if args.url:
        with urllib.request.urlopen(args.url.rstrip("/") + "/api/health", timeout=5) as resp:
            print("HTTP /api/health:", resp.status, resp.read().decode("utf-8"))


if __name__ == "__main__":
    main()
