"""Model bundle loader, preprocessing, H5/TFLite inference, Grad-CAM, and prediction safety."""
import base64
import io
import json
import math
import os
from pathlib import Path

os.environ.setdefault("KERAS_HOME", str(Path(__file__).resolve().parent / ".keras"))

import numpy as np
import tensorflow as tf
from PIL import Image, UnidentifiedImageError

from h5_compat import find_last_conv_layer, load_h5_model_compat


def parse_class_label(raw_label):
    text = str(raw_label).strip()
    if "___" in text:
        crop_part, dis_part = text.split("___", 1)
    elif "_" in text:
        crop_part, dis_part = text.split("_", 1)
    else:
        crop_part, dis_part = text, ""
    crop = crop_part.replace("_", " ").strip()
    disease = dis_part.replace("_", " ").strip() or "Healthy"
    is_healthy = "healthy" in text.lower()
    return crop, disease, is_healthy


def _apply_jet_colormap(heatmap_2d):
    h = np.clip(heatmap_2d, 0.0, 1.0)
    r = np.clip(1.5 - np.abs(4.0 * h - 3.0), 0.0, 1.0)
    g = np.clip(1.5 - np.abs(4.0 * h - 2.0), 0.0, 1.0)
    b = np.clip(1.5 - np.abs(4.0 * h - 1.0), 0.0, 1.0)
    return (np.stack([r, g, b], axis=-1) * 255).astype(np.uint8)


def normalize_crop_key(crop_name):
    return " ".join(str(crop_name or "").strip().lower().split())


def extract_supported_crops(labels):
    seen = {}
    for lbl in labels:
        crop, _, _ = parse_class_label(lbl)
        key = normalize_crop_key(crop)
        if key and key not in seen:
            seen[key] = crop
    return sorted(seen.values(), key=lambda s: s.lower())


UNCERTAIN_ADVICE_MESSAGE = (
    "Unable to identify the disease reliably. Please upload a clearer leaf image."
)


class ModelBundle:
    def __init__(self, models_dir, thresholds_path=None):
        self.models_dir = Path(models_dir)
        self.h5_path = self.models_dir / "crop_disease_model.h5"
        self.tflite_path = self.models_dir / "crop_disease_model.tflite"
        self.config_path = self.models_dir / "model_config.json"
        self.class_names_path = self.models_dir / "class_names.json"
        self.labels_txt_path = self.models_dir / "labels.txt"
        self.thresholds_path = Path(
            thresholds_path
            or os.getenv("THRESHOLDS_FILE", str(self.models_dir.parent / "thresholds.json"))
        )

        self.config = {}
        self.labels = []
        self.supported_crops = []
        self.image_size = 224
        self.architecture = "MobileNetV2"
        self.recorded_metrics = {}
        self.thresholds = {
            "default_min_confidence": 0.60,
            "default_min_margin": 0.15,
            "ood_min_vegetation_ratio": 0.08,
            "ood_max_normalized_entropy": 0.72,
            "per_crop": {},
            "calibration": {"calibrated_on_validation_set": False},
        }
        self.preprocessing_verified = False
        self.label_ordering_verified = False
        self.model = None
        self.tflite_interpreter = None
        self.submodel_name = None
        self.conv_layer_name = None
        self.load_error = None
        self.tflite_error = None

    def load(self):
        try:
            if not self.config_path.is_file():
                raise FileNotFoundError(f"Missing {self.config_path}")
            self.config = json.loads(self.config_path.read_text(encoding="utf-8"))
            self.image_size = int(self.config.get("image_size", 224))
            self.architecture = str(self.config.get("model", "MobileNetV2"))
            self.recorded_metrics = {
                "test_accuracy": self.config.get("test_accuracy"),
                "top3_accuracy": self.config.get("top3"),
            }

            if self.class_names_path.is_file():
                raw_cn = json.loads(self.class_names_path.read_text(encoding="utf-8"))
            else:
                raw_cn = self.config.get("class_names", {})

            self.labels = [str(raw_cn[str(i)]) for i in sorted(map(int, raw_cn.keys()))]
            expected_num = int(self.config.get("num_classes", len(self.labels)))
            if len(self.labels) != expected_num:
                raise ValueError(
                    f"Label count mismatch: {len(self.labels)} vs config num_classes {expected_num}"
                )

            cfg_cn = self.config.get("class_names", {})
            if cfg_cn:
                cfg_labels = [str(cfg_cn[str(i)]) for i in sorted(map(int, cfg_cn.keys()))]
                if cfg_labels != self.labels:
                    raise ValueError("model_config.json class_names does not match class_names.json ordering")

            if self.labels_txt_path.is_file():
                txt_lines = [
                    ln.strip()
                    for ln in self.labels_txt_path.read_text(encoding="utf-8").splitlines()
                    if ln.strip()
                ]
                if txt_lines != self.labels:
                    raise ValueError("labels.txt does not match class_names.json ordering")

            self.label_ordering_verified = True
            self.supported_crops = extract_supported_crops(self.labels)

            self.model = load_h5_model_compat(self.h5_path)
            in_shape = self.model.input_shape
            out_shape = self.model.output_shape
            if out_shape[-1] != len(self.labels):
                raise ValueError(
                    f"Model output dim {out_shape[-1]} != {len(self.labels)} classes"
                )
            if in_shape[1] != self.image_size or in_shape[2] != self.image_size or in_shape[3] != 3:
                raise ValueError(
                    f"Model input shape {in_shape} does not match expected (None, {self.image_size}, {self.image_size}, 3)"
                )
            self.preprocessing_verified = True
            self.submodel_name, self.conv_layer_name = find_last_conv_layer(self.model)
            self.load_error = None
        except Exception as exc:
            self.model = None
            self.load_error = f"{type(exc).__name__}: {exc}"

        self.load_thresholds()

        if self.tflite_path.is_file():
            try:
                interp = tf.lite.Interpreter(model_path=str(self.tflite_path))
                interp.allocate_tensors()
                self.tflite_interpreter = interp
                self.tflite_error = None
            except Exception as exc:
                self.tflite_interpreter = None
                self.tflite_error = f"{type(exc).__name__}: {exc}"

    @property
    def is_ready(self):
        return self.model is not None and len(self.labels) > 0

    @property
    def gradcam_available(self):
        return self.is_ready and self.conv_layer_name is not None

    def load_thresholds(self):
        if self.thresholds_path.is_file():
            try:
                loaded = json.loads(self.thresholds_path.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    self.thresholds.update(loaded)
            except Exception:
                pass
        env_conf = os.getenv("CONFIDENCE_THRESHOLD", "").strip()
        env_margin = os.getenv("MARGIN_THRESHOLD", "").strip()
        if env_conf:
            try:
                v = float(env_conf)
                if 0.05 <= v <= 0.99:
                    self.thresholds["default_min_confidence"] = v
            except ValueError:
                pass
        if env_margin:
            try:
                v = float(env_margin)
                if 0.0 <= v <= 0.95:
                    self.thresholds["default_min_margin"] = v
            except ValueError:
                pass

    def get_thresholds_for_crop(self, crop_name=None, min_conf_override=None):
        min_conf = float(self.thresholds.get("default_min_confidence", 0.60))
        min_margin = float(self.thresholds.get("default_min_margin", 0.15))
        per_crop = self.thresholds.get("per_crop") or {}
        if crop_name:
            target = normalize_crop_key(crop_name)
            for k, val in per_crop.items():
                if normalize_crop_key(k) == target and isinstance(val, dict):
                    if "min_confidence" in val:
                        min_conf = float(val["min_confidence"])
                    if "min_margin" in val:
                        min_margin = float(val["min_margin"])
                    break
        if min_conf_override is not None:
            min_conf = max(0.05, min(0.99, float(min_conf_override)))
        return min_conf, min_margin

    def compare_selected_crop(self, selected_crop, predicted_crop):
        raw_sel = str(selected_crop or "auto").strip()
        sel_norm = normalize_crop_key(raw_sel)
        if not sel_norm or sel_norm in ("auto", "auto detect", "auto_detect"):
            return {
                "selected_crop": "auto",
                "predicted_crop": predicted_crop,
                "crop_match": None,
                "crop_mismatch": False,
                "mismatch_reason": "",
            }
        pred_norm = normalize_crop_key(predicted_crop)
        matched = sel_norm == pred_norm
        return {
            "selected_crop": raw_sel,
            "predicted_crop": predicted_crop,
            "crop_match": matched,
            "crop_mismatch": not matched,
            "mismatch_reason": (
                ""
                if matched
                else (
                    f"Crop mismatch: you selected '{raw_sel}', but the model predicted '{predicted_crop}'. "
                    "Confirmed disease diagnosis and spray recommendations are disabled."
                )
            ),
        }

    def preprocessing_spec(self):
        return {
            "color_mode": "RGB",
            "input_dimensions": [self.image_size, self.image_size, 3],
            "resampling": "PIL default (BICUBIC)",
            "normalization": "pixel / 255.0 (float32 in [0.0, 1.0])",
            "verified": self.preprocessing_verified,
            "label_ordering_verified": self.label_ordering_verified,
        }

    def preprocess_bytes(self, raw_bytes):
        with Image.open(io.BytesIO(raw_bytes)) as im:
            im.verify()
        with Image.open(io.BytesIO(raw_bytes)) as im:
            rgb = im.convert("RGB")
            # Match original Colab app.py: img.resize((IMG_SIZE, IMG_SIZE)) default resampling
            resized = rgb.resize((self.image_size, self.image_size))
            arr = np.asarray(resized, dtype=np.float32) / 255.0
            batch = np.expand_dims(arr, axis=0)
            return resized, batch

    def predict_h5(self, batch):
        if not self.is_ready:
            raise RuntimeError(self.load_error or "H5 model not loaded")
        return self.model.predict(batch, verbose=0)[0]

    def predict_tflite(self, batch):
        if self.tflite_interpreter is None:
            raise RuntimeError(self.tflite_error or "TFLite interpreter not loaded")
        in_det = self.tflite_interpreter.get_input_details()[0]
        out_det = self.tflite_interpreter.get_output_details()[0]
        self.tflite_interpreter.set_tensor(in_det["index"], batch.astype(in_det["dtype"]))
        self.tflite_interpreter.invoke()
        return self.tflite_interpreter.get_tensor(out_det["index"])[0]

    def assess_prediction_safety(self, pil_img, probs, predicted_crop=None, min_conf_override=None):
        arr = np.asarray(pil_img, dtype=np.float32) / 255.0
        r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
        green_dom = (g > r * 0.92) & (g > b * 1.05) & (g > 0.12)
        warm_lesion = (r > 0.20) & (g > 0.14) & (b < r * 0.85) & ((r - b) > 0.08)
        veg_ratio = float(np.mean(green_dom | warm_lesion))

        p = np.clip(np.asarray(probs, dtype=np.float64), 1e-12, 1.0)
        entropy = float(-np.sum(p * np.log(p)))
        norm_entropy = entropy / math.log(max(len(p), 2))
        sorted_p = np.sort(p)[::-1]
        top1 = float(sorted_p[0])
        top2 = float(sorted_p[1]) if len(sorted_p) > 1 else 0.0
        margin = top1 - top2

        min_conf, min_margin = self.get_thresholds_for_crop(
            predicted_crop, min_conf_override=min_conf_override
        )
        ood_veg = float(self.thresholds.get("ood_min_vegetation_ratio", 0.08))
        ood_ent = float(self.thresholds.get("ood_max_normalized_entropy", 0.72))

        ood_reasons = []
        if veg_ratio < ood_veg:
            ood_reasons.append(f"Low leaf/vegetation color signature ({veg_ratio * 100:.1f}% < {ood_veg * 100:.0f}%).")
        if norm_entropy > ood_ent:
            ood_reasons.append(f"High class entropy across 49 classes ({norm_entropy:.2f} > {ood_ent:.2f}).")

        uncertain_reasons = []
        if top1 < min_conf:
            uncertain_reasons.append(f"Top confidence is {top1 * 100:.1f}% (< {min_conf * 100:.0f}% threshold).")
        if margin < min_margin:
            uncertain_reasons.append(
                f"Small margin between top-1 and top-2 ({margin * 100:.1f}% < {min_margin * 100:.0f}% threshold)."
            )

        is_uncertain = len(uncertain_reasons) > 0 or len(ood_reasons) > 0

        return {
            "uncertain": is_uncertain,
            "uncertainty_message": UNCERTAIN_ADVICE_MESSAGE if is_uncertain else "",
            "uncertainty_reason": " ".join(uncertain_reasons),
            "ood_warning": len(ood_reasons) > 0,
            "ood_reason": " ".join(ood_reasons),
            "applied_thresholds": {
                "min_confidence": round(min_conf, 4),
                "min_margin": round(min_margin, 4),
            },
            "top1_confidence": round(top1, 4),
            "top2_margin": round(margin, 4),
            "vegetation_ratio": round(veg_ratio, 4),
            "normalized_entropy": round(norm_entropy, 4),
        }

    def generate_gradcam(self, pil_img, batch, class_index):
        if not self.gradcam_available:
            return False, "", ""
        try:
            tensor_in = tf.convert_to_tensor(batch, dtype=tf.float32)
            if self.submodel_name:
                base_model = self.model.get_layer(self.submodel_name)
                conv_layer = base_model.get_layer(self.conv_layer_name)
                sub_grad_model = tf.keras.models.Model(
                    inputs=base_model.inputs,
                    outputs=[conv_layer.output, base_model.output],
                )
                base_idx = [i for i, l in enumerate(self.model.layers) if l.name == self.submodel_name][0]
                tail_layers = self.model.layers[base_idx + 1 :]

                with tf.GradientTape() as tape:
                    conv_out, x = sub_grad_model(tensor_in, training=False)
                    tape.watch(conv_out)
                    for layer in tail_layers:
                        x = layer(x, training=False)
                    score = x[:, class_index]
            else:
                conv_layer = self.model.get_layer(self.conv_layer_name)
                grad_model = tf.keras.models.Model(
                    inputs=self.model.inputs,
                    outputs=[conv_layer.output, self.model.output],
                )
                with tf.GradientTape() as tape:
                    conv_out, preds = grad_model(tensor_in, training=False)
                    score = preds[:, class_index]

            grads = tape.gradient(score, conv_out)
            if grads is None:
                return False, "", ""

            pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
            heatmap = tf.reduce_sum(conv_out[0] * pooled_grads, axis=-1)
            heatmap = tf.maximum(heatmap, 0)
            max_val = float(tf.reduce_max(heatmap))
            if max_val <= 1e-8:
                return False, "", ""
            heatmap_np = (heatmap / max_val).numpy()

            heat_gray = Image.fromarray((heatmap_np * 255).astype(np.uint8)).resize(
                (self.image_size, self.image_size), Image.Resampling.BILINEAR
            )
            heat_rgb = _apply_jet_colormap(np.asarray(heat_gray, dtype=np.float32) / 255.0)
            heat_img = Image.fromarray(heat_rgb, mode="RGB")

            orig_rgb = pil_img.convert("RGB")
            overlay_img = Image.blend(orig_rgb, heat_img, alpha=0.45)

            buf_heat = io.BytesIO()
            heat_img.save(buf_heat, format="PNG")
            heat_b64 = "data:image/png;base64," + base64.b64encode(buf_heat.getvalue()).decode("ascii")

            buf_ov = io.BytesIO()
            overlay_img.save(buf_ov, format="PNG")
            ov_b64 = "data:image/png;base64," + base64.b64encode(buf_ov.getvalue()).decode("ascii")
            return True, heat_b64, ov_b64
        except Exception:
            return False, "", ""
