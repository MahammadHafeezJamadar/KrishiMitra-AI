"""Compatibility loader and convolutional layer inspector for Keras H5 models."""
import json
import os
import tempfile
from pathlib import Path

os.environ.setdefault("KERAS_HOME", str(Path(__file__).resolve().parent / ".keras"))

import h5py
import tensorflow as tf


def _sanitize_layer_config(obj):
    """Recursively strip Keras 3 / legacy serialization keys without touching weights."""
    if isinstance(obj, dict):
        cleaned = {}
        for k, v in obj.items():
            if k == "batch_shape" and "batch_input_shape" not in obj:
                cleaned["batch_input_shape"] = v
            elif k == "optional":
                continue
            elif k == "dtype" and isinstance(v, dict) and v.get("class_name") == "DTypePolicy":
                cleaned[k] = v.get("config", {}).get("name", "float32")
            else:
                cleaned[k] = _sanitize_layer_config(v)
        if cleaned.get("groups") == 1 and "DepthwiseConv2D" in str(obj):
            cleaned.pop("groups", None)
        return cleaned
    if isinstance(obj, list):
        return [_sanitize_layer_config(x) for x in obj]
    return obj


def load_h5_model_compat(h5_path):
    """Load an existing .h5 Keras model without modifying the original trained weights."""
    path = Path(h5_path)
    if not path.is_file():
        raise FileNotFoundError(f"Model file not found: {path}")

    try:
        return tf.keras.models.load_model(str(path), compile=False)
    except Exception as primary_err:
        # Fallback: copy to temp file with sanitized model_config JSON if needed
        try:
            with h5py.File(str(path), "r") as src:
                raw_cfg = src.attrs.get("model_config")
                if raw_cfg is None:
                    raise primary_err
                cfg_str = raw_cfg.decode("utf-8") if isinstance(raw_cfg, bytes) else str(raw_cfg)
                cfg_json = json.loads(cfg_str)
                sanitized = _sanitize_layer_config(cfg_json)

            with tempfile.NamedTemporaryFile(suffix=".h5", delete=False) as tmp:
                tmp_path = Path(tmp.name)
            try:
                tmp_path.write_bytes(path.read_bytes())
                with h5py.File(str(tmp_path), "r+") as dst:
                    dst.attrs["model_config"] = json.dumps(sanitized).encode("utf-8")
                return tf.keras.models.load_model(str(tmp_path), compile=False)
            finally:
                tmp_path.unlink(missing_ok=True)
        except Exception:
            raise primary_err


def find_last_conv_layer(model):
    """
    Inspect Keras model layers (including nested MobileNetV2 base model)
    and return (submodel_name_or_None, conv_layer_name_or_None).
    """
    submodel_name = None
    conv_name = None

    for layer in model.layers:
        cls_name = layer.__class__.__name__.lower()
        if "conv2d" in cls_name:
            submodel_name = None
            conv_name = layer.name
        elif hasattr(layer, "layers"):
            for sub in layer.layers:
                sub_cls = sub.__class__.__name__.lower()
                if "conv2d" in sub_cls or sub.name in ("Conv_1", "Conv_1_bn", "out_relu"):
                    if "conv" in sub_cls or sub.name == "Conv_1":
                        submodel_name = layer.name
                        conv_name = sub.name
            # Prefer MobileNetV2's final feature block 'out_relu' or 'Conv_1' if present
            layer_names = {s.name for s in layer.layers}
            if "out_relu" in layer_names:
                submodel_name = layer.name
                conv_name = "out_relu"
            elif "Conv_1" in layer_names:
                submodel_name = layer.name
                conv_name = "Conv_1"

    return submodel_name, conv_name
