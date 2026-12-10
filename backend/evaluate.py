"""Batch evaluation and confidence threshold calibration for KrishiMitra AI.

Evaluates the actual MobileNetV2 model on independently labelled real leaf images
(folder-per-class directory or CSV manifest), computes accuracy, per-class and
macro/weighted precision, recall, F1-score, confusion matrix, crop-wise accuracy,
and misclassification reports, and optionally calibrates confidence thresholds.
"""
import argparse
import csv
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import sys
from typing import Dict, List, Optional, Tuple

BASE_DIR = Path(__file__).resolve().parent
os.environ.setdefault("KERAS_HOME", str(BASE_DIR / ".keras"))

import numpy as np

from model_bundle import ModelBundle, parse_class_label

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def _canon_label(text: str) -> str:
    return " ".join(str(text).strip().lower().replace("___", "_").split())


def resolve_ground_truth_label(raw_name: str, model_labels: List[str]) -> Optional[str]:
    if raw_name in model_labels:
        return raw_name
    canon_map = {_canon_label(lbl): lbl for lbl in model_labels}
    return canon_map.get(_canon_label(raw_name))


def discover_dataset_samples(
    model_labels: List[str],
    dataset_dir: Optional[Path] = None,
    manifest_path: Optional[Path] = None,
) -> Tuple[List[Tuple[Path, str]], List[str]]:
    """Discover (image_path, model_class_label) pairs from folder tree or CSV manifest."""
    samples: List[Tuple[Path, str]] = []
    unmatched: List[str] = []

    if manifest_path is not None:
        mpath = Path(manifest_path).resolve()
        if not mpath.is_file():
            raise FileNotFoundError(f"Manifest file not found: {mpath}")
        with mpath.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                img_rel = (row.get("image_path") or row.get("path") or row.get("file") or "").strip()
                lbl_raw = (row.get("label") or row.get("class") or row.get("class_name") or "").strip()
                if not img_rel or not lbl_raw:
                    continue
                img_p = Path(img_rel)
                if not img_p.is_absolute():
                    img_p = (mpath.parent / img_p).resolve()
                resolved = resolve_ground_truth_label(lbl_raw, model_labels)
                if resolved is None:
                    if lbl_raw not in unmatched:
                        unmatched.append(lbl_raw)
                    continue
                if img_p.is_file():
                    samples.append((img_p, resolved))
        return samples, unmatched

    if dataset_dir is None:
        raise ValueError("Provide either --dataset-dir or --manifest.")

    root = Path(dataset_dir).resolve()
    if not root.is_dir():
        raise FileNotFoundError(f"Dataset directory not found: {root}")

    for child in sorted(root.iterdir()):
        if not child.is_dir():
            continue
        direct = resolve_ground_truth_label(child.name, model_labels)
        if direct is not None:
            for fp in sorted(child.rglob("*")):
                if fp.is_file() and fp.suffix.lower() in IMAGE_EXTS:
                    samples.append((fp, direct))
        else:
            # Also support two-level <crop>/<disease> layout if present
            matched_any_sub = False
            for sub in sorted(child.iterdir()):
                if not sub.is_dir():
                    continue
                combined = resolve_ground_truth_label(f"{child.name}___{sub.name}", model_labels) or resolve_ground_truth_label(
                    f"{child.name}_{sub.name}", model_labels
                )
                if combined is not None:
                    matched_any_sub = True
                    for fp in sorted(sub.rglob("*")):
                        if fp.is_file() and fp.suffix.lower() in IMAGE_EXTS:
                            samples.append((fp, combined))
            if not matched_any_sub and child.name not in unmatched:
                unmatched.append(child.name)

    return samples, unmatched


def compute_classification_metrics(records: List[Dict], all_labels: List[str]) -> Dict:
    """Compute confusion matrix, precision/recall/F1, top-1/top-3, and crop-wise metrics."""
    if not records:
        raise ValueError("Cannot compute evaluation metrics on 0 records.")

    label_to_idx = {lbl: idx for idx, lbl in enumerate(all_labels)}
    present_indices = sorted(
        {label_to_idx[r["true_label"]] for r in records}
        | {label_to_idx[r["predicted_label"]] for r in records}
    )
    active_labels = [all_labels[i] for i in present_indices]
    act_to_pos = {lbl: pos for pos, lbl in enumerate(active_labels)}
    k = len(active_labels)
    cm = np.zeros((k, k), dtype=int)

    top1_correct = 0
    top3_correct = 0
    crop_stats: Dict[str, Dict[str, int]] = {}
    misclassifications: List[Dict] = []

    for r in records:
        t_lbl = r["true_label"]
        p_lbl = r["predicted_label"]
        cm[act_to_pos[t_lbl], act_to_pos[p_lbl]] += 1

        if t_lbl == p_lbl:
            top1_correct += 1
        else:
            misclassifications.append(
                {
                    "image_path": r["image_path"],
                    "true_label": t_lbl,
                    "true_crop": r["true_crop"],
                    "predicted_label": p_lbl,
                    "predicted_crop": r["predicted_crop"],
                    "confidence": round(float(r["confidence"]) * 100.0, 2),
                    "margin": round(float(r["margin"]) * 100.0, 2),
                    "top_3": r.get("top_3", []),
                    "uncertain": bool(r.get("uncertain", False)),
                    "ood_warning": bool(r.get("ood_warning", False)),
                }
            )

        if t_lbl in r.get("top3_labels", []):
            top3_correct += 1

        t_crop = r["true_crop"]
        st = crop_stats.setdefault(t_crop, {"total": 0, "disease_correct": 0, "crop_correct": 0})
        st["total"] += 1
        if t_lbl == p_lbl:
            st["disease_correct"] += 1
        if r["true_crop"].lower() == r["predicted_crop"].lower():
            st["crop_correct"] += 1

    per_class = []
    macro_p_vals, macro_r_vals, macro_f1_vals, supports = [], [], [], []
    total_n = len(records)

    for pos, lbl in enumerate(active_labels):
        tp = int(cm[pos, pos])
        fp = int(np.sum(cm[:, pos]) - tp)
        fn = int(np.sum(cm[pos, :]) - tp)
        support = int(np.sum(cm[pos, :]))
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0
        per_class.append(
            {
                "label": lbl,
                "precision": round(prec, 4),
                "recall": round(rec, 4),
                "f1_score": round(f1, 4),
                "support": support,
                "tp": tp,
                "fp": fp,
                "fn": fn,
            }
        )
        if support > 0:
            macro_p_vals.append(prec)
            macro_r_vals.append(rec)
            macro_f1_vals.append(f1)
            supports.append(support)

    weights = np.array(supports, dtype=np.float64)
    w_sum = float(np.sum(weights)) or 1.0
    macro_p = float(np.mean(macro_p_vals)) if macro_p_vals else 0.0
    macro_r = float(np.mean(macro_r_vals)) if macro_r_vals else 0.0
    macro_f1 = float(np.mean(macro_f1_vals)) if macro_f1_vals else 0.0
    weighted_p = float(np.sum(np.array(macro_p_vals) * weights) / w_sum)
    weighted_r = float(np.sum(np.array(macro_r_vals) * weights) / w_sum)
    weighted_f1 = float(np.sum(np.array(macro_f1_vals) * weights) / w_sum)

    crop_wise = []
    for cname in sorted(crop_stats.keys()):
        st = crop_stats[cname]
        tot = st["total"]
        crop_wise.append(
            {
                "crop": cname,
                "total": tot,
                "disease_correct": st["disease_correct"],
                "disease_accuracy": round(st["disease_correct"] / tot, 4),
                "crop_correct": st["crop_correct"],
                "crop_accuracy": round(st["crop_correct"] / tot, 4),
            }
        )

    return {
        "total_evaluated": total_n,
        "top1_correct": top1_correct,
        "top1_accuracy": round(top1_correct / total_n, 4),
        "top3_accuracy": round(top3_correct / total_n, 4),
        "macro_precision": round(macro_p, 4),
        "macro_recall": round(macro_r, 4),
        "macro_f1": round(macro_f1, 4),
        "weighted_precision": round(weighted_p, 4),
        "weighted_recall": round(weighted_r, 4),
        "weighted_f1": round(weighted_f1, 4),
        "per_class": per_class,
        "crop_wise_accuracy": crop_wise,
        "confusion_matrix_labels": active_labels,
        "confusion_matrix": cm.tolist(),
        "misclassification_count": len(misclassifications),
        "misclassifications": misclassifications,
    }


def sweep_confidence_thresholds(records: List[Dict], target_accepted_accuracy: float = 0.95) -> Dict:
    """Calibrate confidence and margin thresholds on real validation records."""
    if not records:
        raise ValueError("Cannot calibrate thresholds with 0 records.")

    best_candidate = None
    sweep_rows = []
    total = len(records)

    for conf_t in [round(0.40 + 0.05 * i, 2) for i in range(12)]:  # 0.40 .. 0.95
        for margin_t in [0.05, 0.10, 0.15, 0.20, 0.25]:
            accepted = [r for r in records if r["confidence"] >= conf_t and r["margin"] >= margin_t]
            n_acc = len(accepted)
            cov = n_acc / total
            acc_on_accepted = (
                sum(1 for r in accepted if r["true_label"] == r["predicted_label"]) / n_acc
                if n_acc > 0
                else 0.0
            )
            meets_target = n_acc > 0 and acc_on_accepted >= target_accepted_accuracy
            row = {
                "min_confidence": conf_t,
                "min_margin": margin_t,
                "accepted_count": n_acc,
                "rejected_count": total - n_acc,
                "coverage": round(cov, 4),
                "accepted_accuracy": round(acc_on_accepted, 4),
                "meets_target": meets_target,
            }
            sweep_rows.append(row)

    target_hits = [r for r in sweep_rows if r["meets_target"]]
    if target_hits:
        # Highest coverage meeting accuracy target; tie-break by lower threshold / higher accuracy
        best_candidate = sorted(
            target_hits, key=lambda x: (-x["coverage"], -x["accepted_accuracy"], x["min_confidence"])
        )[0]
    else:
        # Fallback: highest harmonic balance of accepted_accuracy and coverage
        non_empty = [r for r in sweep_rows if r["accepted_count"] > 0]
        if non_empty:
            best_candidate = sorted(
                non_empty,
                key=lambda x: (
                    -(
                        2 * x["accepted_accuracy"] * x["coverage"]
                        / max(x["accepted_accuracy"] + x["coverage"], 1e-9)
                    ),
                    -x["accepted_accuracy"],
                ),
            )[0]

    # Per-crop minimum confidence suggestion where >= 5 samples exist for that crop
    per_crop: Dict[str, Dict[str, float]] = {}
    crops = sorted({r["true_crop"] for r in records})
    for c in crops:
        c_recs = [r for r in records if r["true_crop"] == c]
        if len(c_recs) < 5:
            continue
        chosen_t = None
        for conf_t in [round(0.45 + 0.05 * i, 2) for i in range(11)]:
            acc = [r for r in c_recs if r["confidence"] >= conf_t]
            if not acc:
                continue
            acc_rate = sum(1 for r in acc if r["true_label"] == r["predicted_label"]) / len(acc)
            if acc_rate >= target_accepted_accuracy:
                chosen_t = conf_t
                break
        if chosen_t is not None:
            per_crop[c] = {
                "min_confidence": chosen_t,
                "min_margin": best_candidate["min_margin"] if best_candidate else 0.15,
            }

    return {
        "recommended": best_candidate,
        "per_crop": per_crop,
        "sweep": sweep_rows,
    }


def write_reports(metrics: Dict, calibration_res: Dict, output_dir: Path, skipped_files: List[Dict], unmatched: List[str]):
    output_dir.mkdir(parents=True, exist_ok=True)

    full_summary = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "skipped_count": len(skipped_files),
        "skipped_files": skipped_files,
        "unmatched_labels": unmatched,
        "metrics": metrics,
        "threshold_sweep_recommended": calibration_res.get("recommended"),
        "per_crop_recommended_thresholds": calibration_res.get("per_crop", {}),
    }
    (output_dir / "summary.json").write_text(json.dumps(full_summary, indent=2), encoding="utf-8")

    # Confusion Matrix CSV & JSON
    cm_labels = metrics["confusion_matrix_labels"]
    cm_mat = metrics["confusion_matrix"]
    (output_dir / "confusion_matrix.json").write_text(
        json.dumps({"labels": cm_labels, "matrix": cm_mat}, indent=2), encoding="utf-8"
    )
    with (output_dir / "confusion_matrix.csv").open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["true\\pred"] + cm_labels)
        for lbl, row in zip(cm_labels, cm_mat):
            w.writerow([lbl] + row)

    # Crop-wise Accuracy CSV
    with (output_dir / "crop_wise_accuracy.csv").open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(
            f,
            fieldnames=["crop", "total", "disease_correct", "disease_accuracy", "crop_correct", "crop_accuracy"],
        )
        w.writeheader()
        w.writerows(metrics["crop_wise_accuracy"])

    # Misclassifications CSV & JSON
    (output_dir / "misclassifications.json").write_text(
        json.dumps(metrics["misclassifications"], indent=2), encoding="utf-8"
    )
    with (output_dir / "misclassifications.csv").open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(
            f,
            fieldnames=[
                "image_path",
                "true_label",
                "true_crop",
                "predicted_label",
                "predicted_crop",
                "confidence",
                "margin",
                "uncertain",
                "ood_warning",
            ],
        )
        w.writeheader()
        for item in metrics["misclassifications"]:
            w.writerow({k: item[k] for k in w.fieldnames})

    # Markdown Report
    md_lines = [
        "# KrishiMitra AI — Real Validation Evaluation Report",
        "",
        f"- **Generated at**: `{full_summary['generated_at']}`",
        f"- **Images Evaluated**: `{metrics['total_evaluated']}` (Skipped/corrupt: `{len(skipped_files)}`)",
        f"- **Top-1 Accuracy**: `{metrics['top1_accuracy'] * 100:.2f}%` ({metrics['top1_correct']}/{metrics['total_evaluated']})",
        f"- **Top-3 Accuracy**: `{metrics['top3_accuracy'] * 100:.2f}%`",
        f"- **Macro Precision / Recall / F1**: `{metrics['macro_precision']:.4f}` / `{metrics['macro_recall']:.4f}` / `{metrics['macro_f1']:.4f}`",
        f"- **Weighted Precision / Recall / F1**: `{metrics['weighted_precision']:.4f}` / `{metrics['weighted_recall']:.4f}` / `{metrics['weighted_f1']:.4f}`",
        f"- **Misclassifications**: `{metrics['misclassification_count']}`",
        "",
        "## Crop-Wise Accuracy",
        "",
        "| Crop | Samples | Disease Accuracy | Crop Accuracy |",
        "| --- | ---: | ---: | ---: |",
    ]
    for cw in metrics["crop_wise_accuracy"]:
        md_lines.append(
            f"| {cw['crop']} | {cw['total']} | {cw['disease_accuracy'] * 100:.2f}% | {cw['crop_accuracy'] * 100:.2f}% |"
        )
    if calibration_res.get("recommended"):
        rec = calibration_res["recommended"]
        md_lines.extend(
            [
                "",
                "## Threshold Calibration Recommendation",
                "",
                f"- **Min Confidence**: `{rec['min_confidence']}` | **Min Margin**: `{rec['min_margin']}`",
                f"- **Accepted Coverage**: `{rec['coverage'] * 100:.2f}%` ({rec['accepted_count']}/{metrics['total_evaluated']})",
                f"- **Accuracy on Accepted Predictions**: `{rec['accepted_accuracy'] * 100:.2f}%`",
            ]
        )
    (output_dir / "evaluation_report.md").write_text("\n".join(md_lines) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="Batch evaluate KrishiMitra MobileNetV2 on real labelled images.")
    parser.add_argument("--dataset-dir", help="Root folder containing per-class image subfolders.")
    parser.add_argument("--manifest", help="CSV file with image_path,label columns.")
    parser.add_argument("--output-dir", default=str(BASE_DIR / "eval_reports"), help="Output directory for reports.")
    parser.add_argument("--use-tflite", action="store_true", help="Evaluate TFLite interpreter instead of H5.")
    parser.add_argument("--calibrate", action="store_true", help="Write calibrated thresholds to backend/thresholds.json.")
    parser.add_argument("--target-accuracy", type=float, default=0.95, help="Target accepted accuracy for calibration.")
    args = parser.parse_args()

    bundle = ModelBundle(BASE_DIR / "models")
    bundle.load()
    if not bundle.is_ready:
        print(f"ERROR: H5 model not loaded: {bundle.load_error}", file=sys.stderr)
        sys.exit(1)

    samples, unmatched = discover_dataset_samples(
        bundle.labels,
        dataset_dir=Path(args.dataset_dir) if args.dataset_dir else None,
        manifest_path=Path(args.manifest) if args.manifest else None,
    )
    if not samples:
        print(
            "ERROR: No matching labelled images found. Ensure subfolder names or CSV labels match backend/models/labels.txt.",
            file=sys.stderr,
        )
        if unmatched:
            print(f"Unmatched label names encountered: {unmatched}", file=sys.stderr)
        sys.exit(2)

    records = []
    skipped = []
    for img_path, true_label in samples:
        try:
            raw_bytes = img_path.read_bytes()
            pil_img, batch = bundle.preprocess_bytes(raw_bytes)
            probs = bundle.predict_tflite(batch) if args.use_tflite else bundle.predict_h5(batch)
        except Exception as exc:
            skipped.append({"image_path": str(img_path), "error": f"{type(exc).__name__}: {exc}"})
            continue

        top_idx = np.argsort(probs)[::-1][:3]
        best_i = int(top_idx[0])
        second_i = int(top_idx[1]) if len(top_idx) > 1 else best_i
        pred_label = bundle.labels[best_i]
        true_crop, _, _ = parse_class_label(true_label)
        pred_crop, _, _ = parse_class_label(pred_label)
        safety = bundle.assess_prediction_safety(pil_img, probs, predicted_crop=pred_crop)

        records.append(
            {
                "image_path": str(img_path),
                "true_label": true_label,
                "true_crop": true_crop,
                "predicted_label": pred_label,
                "predicted_crop": pred_crop,
                "confidence": float(probs[best_i]),
                "margin": float(probs[best_i] - probs[second_i]),
                "top3_labels": [bundle.labels[int(i)] for i in top_idx],
                "top_3": [
                    {"label": bundle.labels[int(i)], "confidence": round(float(probs[int(i)]) * 100.0, 2)}
                    for i in top_idx
                ],
                "uncertain": safety["uncertain"],
                "ood_warning": safety["ood_warning"],
            }
        )

    if not records:
        print("ERROR: All candidate images failed decoding or inference.", file=sys.stderr)
        sys.exit(3)

    metrics = compute_classification_metrics(records, bundle.labels)
    calibration_res = sweep_confidence_thresholds(records, target_accepted_accuracy=args.target_accuracy)
    out_dir = Path(args.output_dir)
    write_reports(metrics, calibration_res, out_dir, skipped, unmatched)

    print(f"Evaluated: {metrics['total_evaluated']} images (skipped={len(skipped)})")
    print(f"Top-1 Accuracy: {metrics['top1_accuracy'] * 100:.2f}% | Top-3: {metrics['top3_accuracy'] * 100:.2f}%")
    print(f"Macro F1: {metrics['macro_f1']:.4f} | Weighted F1: {metrics['weighted_f1']:.4f}")
    print(f"Reports written to: {out_dir}")

    if args.calibrate and calibration_res.get("recommended"):
        rec = calibration_res["recommended"]
        thresh_data = json.loads(bundle.thresholds_path.read_text(encoding="utf-8")) if bundle.thresholds_path.is_file() else {}
        thresh_data["default_min_confidence"] = rec["min_confidence"]
        thresh_data["default_min_margin"] = rec["min_margin"]
        thresh_data["per_crop"] = calibration_res.get("per_crop", {})
        thresh_data["calibration"] = {
            "calibrated_on_validation_set": True,
            "calibration_source": str(args.dataset_dir or args.manifest),
            "calibrated_at": datetime.now(timezone.utc).isoformat(),
            "validation_samples": metrics["total_evaluated"],
            "target_accepted_accuracy": args.target_accuracy,
            "achieved_accepted_accuracy": rec["accepted_accuracy"],
            "achieved_coverage": rec["coverage"],
        }
        bundle.thresholds_path.write_text(json.dumps(thresh_data, indent=2), encoding="utf-8")
        print(f"Updated calibrated thresholds at: {bundle.thresholds_path}")


if __name__ == "__main__":
    main()
