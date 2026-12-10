import json
import sys
import tempfile
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

import evaluate  # noqa: E402
from model_bundle import extract_supported_crops, parse_class_label  # noqa: E402


class EvaluationMetricsTests(unittest.TestCase):
    def test_metrics_confusion_matrix_crop_accuracy_and_misclassifications(self):
        labels = [
            "Tomato___Early_blight",
            "Tomato___healthy",
            "Mango_Anthracnose",
            "Rice_Brown spot",
        ]
        records = [
            {
                "image_path": "a.jpg",
                "true_label": "Tomato___Early_blight",
                "true_crop": "Tomato",
                "predicted_label": "Tomato___Early_blight",
                "predicted_crop": "Tomato",
                "confidence": 0.92,
                "margin": 0.85,
                "top3_labels": ["Tomato___Early_blight", "Tomato___healthy", "Mango_Anthracnose"],
                "top_3": [],
                "uncertain": False,
                "ood_warning": False,
            },
            {
                "image_path": "b.jpg",
                "true_label": "Tomato___Early_blight",
                "true_crop": "Tomato",
                "predicted_label": "Tomato___healthy",
                "predicted_crop": "Tomato",
                "confidence": 0.55,
                "margin": 0.10,
                "top3_labels": ["Tomato___healthy", "Tomato___Early_blight", "Mango_Anthracnose"],
                "top_3": [],
                "uncertain": True,
                "ood_warning": False,
            },
            {
                "image_path": "c.jpg",
                "true_label": "Mango_Anthracnose",
                "true_crop": "Mango",
                "predicted_label": "Mango_Anthracnose",
                "predicted_crop": "Mango",
                "confidence": 0.96,
                "margin": 0.90,
                "top3_labels": ["Mango_Anthracnose", "Rice_Brown spot", "Tomato___healthy"],
                "top_3": [],
                "uncertain": False,
                "ood_warning": False,
            },
            {
                "image_path": "d.jpg",
                "true_label": "Rice_Brown spot",
                "true_crop": "Rice",
                "predicted_label": "Mango_Anthracnose",
                "predicted_crop": "Mango",
                "confidence": 0.48,
                "margin": 0.05,
                "top3_labels": ["Mango_Anthracnose", "Tomato___healthy", "Tomato___Early_blight"],
                "top_3": [],
                "uncertain": True,
                "ood_warning": False,
            },
        ]

        m = evaluate.compute_classification_metrics(records, labels)
        self.assertEqual(m["total_evaluated"], 4)
        self.assertEqual(m["top1_correct"], 2)
        self.assertEqual(m["top1_accuracy"], 0.5)
        self.assertEqual(m["top3_accuracy"], 0.75)
        self.assertEqual(m["misclassification_count"], 2)

        tomato_cw = [c for c in m["crop_wise_accuracy"] if c["crop"] == "Tomato"][0]
        self.assertEqual(tomato_cw["disease_accuracy"], 0.5)
        self.assertEqual(tomato_cw["crop_accuracy"], 1.0)

        cal = evaluate.sweep_confidence_thresholds(records, target_accepted_accuracy=0.95)
        self.assertIsNotNone(cal["recommended"])
        self.assertGreaterEqual(cal["recommended"]["accepted_accuracy"], 0.95)

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            evaluate.write_reports(m, cal, out_dir, [], [])
            for name in (
                "summary.json",
                "confusion_matrix.csv",
                "confusion_matrix.json",
                "crop_wise_accuracy.csv",
                "misclassifications.csv",
                "misclassifications.json",
                "evaluation_report.md",
            ):
                self.assertTrue((out_dir / name).is_file(), f"Missing generated report: {name}")

    def test_supported_crops_extraction_from_real_labels(self):
        cfg = json.loads((BACKEND_DIR / "models" / "model_config.json").read_text(encoding="utf-8"))
        labels = [cfg["class_names"][str(i)] for i in range(49)]
        crops = extract_supported_crops(labels)
        self.assertEqual(len(crops), 16)
        self.assertIn("Tomato", crops)
        self.assertIn("Rice", crops)
        self.assertIn("Mango", crops)
        self.assertEqual(parse_class_label("Tomato___Early_blight"), ("Tomato", "Early blight", False))


if __name__ == "__main__":
    unittest.main(verbosity=2)
