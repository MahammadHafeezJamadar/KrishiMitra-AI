import io
import json
import sys
import unittest
from unittest import mock
from pathlib import Path

import numpy as np
from PIL import Image

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
sys.path.insert(0, str(BACKEND_DIR))

import app as flask_app  # noqa: E402
from leaf_validator import PendingLeafValidator  # noqa: E402


def _make_jpeg_bytes(rgb=(42, 138, 46), size=(224, 224)):
    buf = io.BytesIO()
    Image.new("RGB", size, rgb).save(buf, format="JPEG")
    return buf.getvalue()


class KrishiMitraDualModelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = flask_app.app.test_client()
        cls.bundle = flask_app.bundle
        cls.validator = flask_app.leaf_validator

    def test_01_both_models_loaded_and_strict_json_health(self):
        self.assertTrue(self.validator.is_available, "Leaf Validator should be loaded")
        self.assertTrue(self.bundle.is_ready, f"Disease model failed: {self.bundle.load_error}")
        self.assertEqual(len(self.bundle.labels), 49)
        self.assertEqual(self.bundle.image_size, 224)
        self.assertTrue(self.bundle.gradcam_available)

        h = self.client.get("/api/health")
        self.assertEqual(h.status_code, 200)
        # Parse with strict parse_constant to guarantee zero NaN/Infinity in JSON
        hd = json.loads(h.get_data(as_text=True))
        self.assertTrue(hd["dual_model_ready"])
        self.assertTrue(hd["leaf_validator_loaded"])
        self.assertTrue(hd["disease_model_loaded"])
        self.assertTrue(hd["non_leaf_validated"])
        self.assertEqual(hd["leaf_validator"]["input_dimensions"], [160, 160, 3])
        self.assertAlmostEqual(hd["leaf_validator"]["threshold"], 0.8017197847366333, places=6)
        self.assertFalse(hd["leaf_validator"]["tflite_supported"])
        self.assertIsNone(hd["leaf_validator"]["parity"]["leaf_validator.tflite"]["max_abs_error"])
        self.assertFalse(hd["leaf_validator"]["field_validation_complete"])

    def test_02_preprocessing_pipelines_never_interchanged(self):
        # Leaf Validator uses raw [0..255] float32 160x160; Disease Detector uses [0..1] 224x224
        white_bytes = _make_jpeg_bytes(rgb=(240, 200, 120), size=(300, 200))
        pil_dis, batch_dis = self.bundle.preprocess_bytes(white_bytes)
        self.assertEqual(pil_dis.size, (224, 224))
        self.assertEqual(batch_dis.shape, (1, 224, 224, 3))
        self.assertLessEqual(float(np.max(batch_dis)), 1.0)

        with mock.patch.object(self.validator, "model", wraps=self.validator.model) as m_val:
            with Image.open(io.BytesIO(white_bytes)) as im:
                self.validator.validate(im)
            called_x = m_val.call_args[0][0]
            self.assertEqual(called_x.shape, (1, 160, 160, 3))
            self.assertEqual(called_x.dtype, np.float32)
            self.assertGreater(float(np.max(called_x)), 100.0)

    def test_03_human_portrait_rejected_without_disease_inference(self):
        for name in ("expert-1.jpg", "expert-2.jpg"):
            raw = (REPO_ROOT / "kishanmitra-next" / "public" / "images" / "experts" / name).read_bytes()
            with mock.patch.object(self.bundle, "predict_h5") as mock_disease:
                r = self.client.post(
                    "/api/predict",
                    data={"image": (io.BytesIO(raw), name)},
                    content_type="multipart/form-data",
                )
                self.assertEqual(r.status_code, 422, f"{name} should be rejected with 422")
                data = r.get_json()
                self.assertFalse(data["ok"])
                self.assertEqual(data["errorCode"], "invalid_leaf_image")
                self.assertFalse(data["disease_inference_executed"])
                self.assertIn("Invalid Image", data["error"])
                mock_disease.assert_not_called()

    def test_04_machinery_equipment_and_green_nonleaf_rejected_with_422(self):
        candidates = [
            ("tractor-field.jpg", REPO_ROOT / "kishanmitra-next" / "public" / "images" / "farming" / "tractor-field.jpg"),
            ("spray-pump.jpg", REPO_ROOT / "kishanmitra-next" / "public" / "images" / "products" / "spray-pump.jpg"),
        ]
        for fname, fpath in candidates:
            raw = fpath.read_bytes()
            with mock.patch.object(self.bundle, "predict_h5") as mock_disease:
                r = self.client.post(
                    "/api/predict",
                    data={"image": (io.BytesIO(raw), fname)},
                    content_type="multipart/form-data",
                )
                self.assertEqual(r.status_code, 422)
                self.assertFalse(r.get_json()["disease_inference_executed"])
                mock_disease.assert_not_called()

        # Green-colored non-leaf block + blue non-leaf block
        for rgb, fname in [((20, 180, 40), "green_object.jpg"), ((10, 40, 230), "blue_sky.jpg")]:
            raw = _make_jpeg_bytes(rgb=rgb)
            with mock.patch.object(self.bundle, "predict_h5") as mock_disease:
                r = self.client.post(
                    "/api/predict",
                    data={"image": (io.BytesIO(raw), fname)},
                    content_type="multipart/form-data",
                )
                self.assertEqual(r.status_code, 422, f"Synthetic non-leaf {fname} should be rejected")
                mock_disease.assert_not_called()

    def test_05_stage1_validate_leaf_endpoint(self):
        leaf_bytes = (REPO_ROOT / "kishanmitra-next" / "public" / "leaf.webp").read_bytes()
        r_ok = self.client.post(
            "/api/validate-leaf",
            data={"image": (io.BytesIO(leaf_bytes), "leaf.webp")},
            content_type="multipart/form-data",
        )
        self.assertEqual(r_ok.status_code, 200)
        d_ok = r_ok.get_json()
        self.assertTrue(d_ok["ok"])
        self.assertTrue(d_ok["leaf_validation"]["accepted"])
        self.assertGreaterEqual(d_ok["leaf_validation"]["leaf_score"], self.validator.threshold)

        human_bytes = (REPO_ROOT / "kishanmitra-next" / "public" / "images" / "experts" / "expert-1.jpg").read_bytes()
        r_rej = self.client.post(
            "/api/validate-leaf",
            data={"image": (io.BytesIO(human_bytes), "expert.jpg")},
            content_type="multipart/form-data",
        )
        self.assertEqual(r_rej.status_code, 422)
        self.assertFalse(r_rej.get_json()["leaf_validation"]["accepted"])

    def test_06_accepted_leaf_filename_independence_and_gradcam(self):
        leaf_bytes = (REPO_ROOT / "kishanmitra-next" / "public" / "leaf.webp").read_bytes()
        r1 = self.client.post(
            "/api/predict",
            data={"image": (io.BytesIO(leaf_bytes), "apple_scab_fake.webp")},
            content_type="multipart/form-data",
        )
        r2 = self.client.post(
            "/api/predict",
            data={"image": (io.BytesIO(leaf_bytes), "completely_random_999.webp")},
            content_type="multipart/form-data",
        )
        self.assertEqual(r1.status_code, 200)
        self.assertEqual(r2.status_code, 200)
        d1, d2 = r1.get_json(), r2.get_json()
        self.assertTrue(d1["disease_inference_executed"])
        self.assertTrue(d1["leaf_validation"]["accepted"])
        self.assertEqual(d1["leaf_validation"]["leaf_score"], d2["leaf_validation"]["leaf_score"])
        self.assertEqual(d1["predicted_class"], d2["predicted_class"])
        self.assertEqual(d1["confidence"], d2["confidence"])
        self.assertEqual(len(d1["top_3"]), 3)
        self.assertTrue(d1["gradcam_available"])
        self.assertTrue(d1["gradcam_heatmap_base64"].startswith("data:image/png;base64,"))

    def test_07_crop_mismatch_and_threshold_floor_security(self):
        leaf_bytes = (REPO_ROOT / "kishanmitra-next" / "public" / "leaf.webp").read_bytes()
        r = self.client.post(
            "/api/predict",
            data={
                "image": (io.BytesIO(leaf_bytes), "leaf.webp"),
                "crop": "Apple",
                # Attempt to lower disease confidence threshold below backend 0.60 baseline
                "confidence_threshold": "0.10",
            },
            content_type="multipart/form-data",
        )
        self.assertEqual(r.status_code, 200)
        d = r.get_json()
        self.assertTrue(d["crop_mismatch"])
        self.assertFalse(d["diagnosis_confirmed"])
        self.assertFalse(d["treatment_allowed"])
        self.assertFalse(d["spray_handoff_allowed"])
        # Floor enforcement: applied min_confidence cannot drop below 0.60
        self.assertGreaterEqual(d["applied_thresholds"]["min_confidence"], 0.60)

    def test_08_validator_threshold_boundary_behavior(self):
        leaf_bytes = (REPO_ROOT / "kishanmitra-next" / "public" / "leaf.webp").read_bytes()
        t = self.validator.threshold
        # Just below threshold -> rejected 422 without calling disease model
        below = {
            "available": True,
            "accepted": False,
            "is_leaf": False,
            "status": "non_leaf_rejected",
            "simulated": False,
            "leaf_score": round(t - 0.0001, 6),
            "threshold": t,
            "message": "Invalid Image — Please upload a clear crop leaf photograph.",
        }
        with mock.patch.object(flask_app.leaf_validator, "validate", return_value=below), mock.patch.object(
            self.bundle, "predict_h5"
        ) as mock_dis:
            r_below = self.client.post(
                "/api/predict",
                data={"image": (io.BytesIO(leaf_bytes), "boundary.webp")},
                content_type="multipart/form-data",
            )
            self.assertEqual(r_below.status_code, 422)
            mock_dis.assert_not_called()

        # Exactly at threshold -> accepted 200 and disease model runs
        at_thresh = {**below, "accepted": True, "is_leaf": True, "status": "validated", "leaf_score": t}
        with mock.patch.object(flask_app.leaf_validator, "validate", return_value=at_thresh):
            r_at = self.client.post(
                "/api/predict",
                data={"image": (io.BytesIO(leaf_bytes), "boundary.webp")},
                content_type="multipart/form-data",
            )
            self.assertEqual(r_at.status_code, 200)
            self.assertTrue(r_at.get_json()["disease_inference_executed"])

    def test_09_validator_unavailable_returns_503_never_bypasses(self):
        leaf_bytes = (REPO_ROOT / "kishanmitra-next" / "public" / "leaf.webp").read_bytes()
        pending = PendingLeafValidator("Simulated outage for test")
        with mock.patch.object(flask_app, "leaf_validator", pending), mock.patch.object(
            self.bundle, "predict_h5"
        ) as mock_dis:
            h = self.client.get("/api/health")
            self.assertEqual(h.status_code, 200)
            self.assertFalse(h.get_json()["dual_model_ready"])

            r = self.client.post(
                "/api/predict",
                data={"image": (io.BytesIO(leaf_bytes), "leaf.webp")},
                content_type="multipart/form-data",
            )
            self.assertEqual(r.status_code, 503)
            self.assertEqual(r.get_json()["errorCode"], "leaf_validator_unavailable")
            mock_dis.assert_not_called()

    def test_10_invalid_and_corrupt_image_rejection(self):
        self.assertEqual(
            self.client.post("/api/predict", data={}, content_type="multipart/form-data").status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/predict",
                data={"image": (io.BytesIO(b"hello"), "not_an_image.txt")},
                content_type="multipart/form-data",
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/predict",
                data={"image": (io.BytesIO(b"corrupt_jpeg_bytes"), "broken.jpg")},
                content_type="multipart/form-data",
            ).status_code,
            400,
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
