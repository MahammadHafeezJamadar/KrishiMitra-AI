"""Backend Dual-Stage Leaf Validator integration for KrishiMitra AI (Team AGRONEXUS).

Prefers leaf_validator.keras with leaf_validator.h5 as a compatible fallback.
TFLite inference is intentionally disabled/unsupported because TFLite parity failed.
No leaf validation is ever simulated when trained validator weights are unavailable.
"""
from abc import ABC, abstractmethod
import io
import json
import math
import os
from pathlib import Path
from typing import Any, Dict, Optional

os.environ.setdefault("KERAS_HOME", str(Path(__file__).resolve().parent / ".keras"))

import numpy as np
from PIL import Image, ImageOps
import tensorflow as tf

from h5_compat import load_h5_model_compat


def sanitize_json_value(val: Any) -> Any:
    """Recursively replace NaN/Inf floats with None for valid strict JSON responses."""
    if isinstance(val, float):
        return val if math.isfinite(val) else None
    if isinstance(val, dict):
        return {k: sanitize_json_value(v) for k, v in val.items()}
    if isinstance(val, list):
        return [sanitize_json_value(v) for v in val]
    return val


class LeafValidatorInterface(ABC):
    """Contract for binary leaf vs. non-leaf pre-screening models."""

    @property
    @abstractmethod
    def is_available(self) -> bool:
        raise NotImplementedError

    @abstractmethod
    def status_info(self) -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    def validate(self, pil_image: Image.Image) -> Dict[str, Any]:
        raise NotImplementedError

    def validate_bytes(self, raw_bytes: bytes) -> Dict[str, Any]:
        with Image.open(io.BytesIO(raw_bytes)) as im:
            im.verify()
        with Image.open(io.BytesIO(raw_bytes)) as im:
            return self.validate(im)


class PendingLeafValidator(LeafValidatorInterface):
    """Returned when Leaf Validator weights/config are unavailable or failed benchmark/load."""

    def __init__(self, reason: Optional[str] = None, config_meta: Optional[Dict[str, Any]] = None):
        self._reason = reason or (
            "Leaf Validator model weights not connected. No simulated leaf validation is performed."
        )
        self._config_meta = sanitize_json_value(config_meta or {})

    @property
    def is_available(self) -> bool:
        return False

    def status_info(self) -> Dict[str, Any]:
        return sanitize_json_value(
            {
                "available": False,
                "status": "not_connected",
                "simulated": False,
                "architecture": self._config_meta.get("architecture"),
                "active_format": None,
                "input_dimensions": [160, 160, 3],
                "threshold": self._config_meta.get("accept_threshold"),
                "benchmark_pass": bool(self._config_meta.get("benchmark_pass", False)),
                "field_validation_complete": bool(
                    self._config_meta.get("field_validation_complete", False)
                ),
                "message": self._reason,
                "error": self._reason,
            }
        )

    def validate(self, pil_image: Image.Image) -> Dict[str, Any]:
        raise RuntimeError(self._reason)


class LeafValidator(LeafValidatorInterface):
    """Loads exported leaf_validator.keras (or leaf_validator.h5 fallback) cleanly."""

    def __init__(self, model_dir: Path, require_benchmark: bool = True):
        self.root = Path(model_dir)
        self.config_path = self.root / "leaf_validator_config.json"
        self.metrics_path = self.root / "leaf_validator_metrics.json"
        self.labels_path = self.root / "leaf_validator_labels.txt"

        raw_cfg = json.loads(self.config_path.read_text(encoding="utf-8"))
        self.config = sanitize_json_value(raw_cfg)

        if require_benchmark and not self.config.get("benchmark_pass", False):
            raise RuntimeError("Leaf validator did not pass its dataset benchmark.")

        self.threshold = float(self.config["accept_threshold"])
        if not math.isfinite(self.threshold) or not 0.0 <= self.threshold <= 1.0:
            raise RuntimeError("No usable calibrated leaf threshold.")

        self.width, self.height = map(int, self.config["input_size"])
        self.architecture = str(self.config.get("architecture", "MobileNetV2 alpha 0.75"))
        self.active_format = None
        self.model = None
        self.load_errors = []

        # Prefer .keras first, use .h5 as compatible fallback; never simulate TFLite
        keras_path = self.root / "leaf_validator.keras"
        if keras_path.is_file():
            try:
                self.model = tf.keras.models.load_model(str(keras_path), compile=False)
                self.active_format = "KERAS"
            except Exception as exc:
                self.load_errors.append(f"leaf_validator.keras: {type(exc).__name__}: {exc}")

        if self.model is None:
            h5_path = self.root / "leaf_validator.h5"
            if h5_path.is_file():
                try:
                    self.model = load_h5_model_compat(h5_path)
                    self.active_format = "H5"
                except Exception as exc:
                    self.load_errors.append(f"leaf_validator.h5: {type(exc).__name__}: {exc}")

        if self.model is None:
            raise RuntimeError("Cannot load leaf validator: " + "; ".join(self.load_errors))

        if (
            tuple(self.model.input_shape[1:]) != (self.height, self.width, 3)
            or self.model.output_shape[-1] != 1
        ):
            raise RuntimeError(
                f"Validator shape mismatch: got input={self.model.input_shape} output={self.model.output_shape}, "
                f"expected (None, {self.height}, {self.width}, 3) -> (None, 1)"
            )

        self.recorded_metrics = {}
        if self.metrics_path.is_file():
            try:
                m_raw = json.loads(self.metrics_path.read_text(encoding="utf-8"))
                self.recorded_metrics = sanitize_json_value(
                    {
                        "validation": m_raw.get("validation"),
                        "test": m_raw.get("test"),
                    }
                )
            except Exception:
                self.recorded_metrics = {}

    @property
    def is_available(self) -> bool:
        return self.model is not None

    def status_info(self) -> Dict[str, Any]:
        return sanitize_json_value(
            {
                "available": self.is_available,
                "status": "ready" if self.is_available else "load_error",
                "simulated": False,
                "architecture": self.architecture,
                "active_format": self.active_format,
                "tflite_supported": False,
                "input_dimensions": [self.height, self.width, 3],
                "input_range": self.config.get("input_range", [0, 255]),
                "preprocessing": self.config.get(
                    "preprocessing",
                    "embedded Rescaling(1/127.5, offset=-1); do NOT divide by 255 externally",
                ),
                "threshold": self.threshold,
                "benchmark_pass": bool(self.config.get("benchmark_pass", False)),
                "field_validation_complete": bool(
                    self.config.get("field_validation_complete", False)
                ),
                "parity": self.config.get("parity", {}),
                "recorded_metrics": self.recorded_metrics,
                "limitations": self.config.get("limitations", ""),
                "message": (
                    f"Trained Leaf Validator ready ({self.active_format}, {self.width}x{self.height} RGB 0-255, threshold={self.threshold:.4f})."
                ),
            }
        )

    def validate(self, pil_image: Image.Image) -> Dict[str, Any]:
        # Already decoded PIL Image; EXIF-transposed RGB bilinear 160x160 in [0..255] float32.
        # Do NOT divide by 255 externally because Rescaling is embedded inside the model.
        image = (
            ImageOps.exif_transpose(pil_image)
            .convert("RGB")
            .resize((self.width, self.height), Image.Resampling.BILINEAR)
        )
        x = np.asarray(image, dtype=np.float32)[None]
        score = float(np.asarray(self.model(x, training=False)).reshape(-1)[0])
        if not math.isfinite(score) or not 0.0 <= score <= 1.0:
            raise RuntimeError("Invalid leaf model output.")

        accepted = score >= self.threshold
        return {
            "available": True,
            "accepted": accepted,
            "is_leaf": accepted,
            "status": "validated" if accepted else "non_leaf_rejected",
            "simulated": False,
            "leaf_score": round(score, 6),
            "leaf_confidence_pct": round(score * 100.0, 2),
            "threshold": self.threshold,
            "threshold_pct": round(self.threshold * 100.0, 2),
            "label": "leaf" if accepted else "invalid",
            "architecture": self.architecture,
            "active_format": self.active_format,
            "input_dimensions": [self.height, self.width, 3],
            "field_validation_complete": bool(self.config.get("field_validation_complete", False)),
            "message": (
                "Leaf validated."
                if accepted
                else "Invalid Image — Please upload a clear crop leaf photograph."
            ),
        }


def load_leaf_validator(models_dir: Path, image_size: int = 160) -> LeafValidatorInterface:
    """Load the real trained Leaf Validator bundle if present; return PendingLeafValidator on missing/error."""
    root = Path(models_dir)
    env_dir = os.getenv("LEAF_VALIDATOR_DIR", "").strip()
    if env_dir:
        root = Path(env_dir)

    cfg_path = root / "leaf_validator_config.json"
    if not cfg_path.is_file():
        return PendingLeafValidator("leaf_validator_config.json not found; validator unavailable.")

    try:
        return LeafValidator(root, require_benchmark=True)
    except Exception as exc:
        cfg_meta = {}
        try:
            cfg_meta = json.loads(cfg_path.read_text(encoding="utf-8"))
        except Exception:
            pass
        return PendingLeafValidator(
            reason=f"{type(exc).__name__}: {exc}",
            config_meta=cfg_meta,
        )
