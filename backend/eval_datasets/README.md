# Validation Evaluation Dataset Directory

Place independently labelled real leaf images here for batch evaluation and confidence threshold calibration (`backend/evaluate.py`).

## Option A — Class Folder Layout
Create subfolders matching exact class names in `backend/models/labels.txt`:
```text
backend/eval_datasets/validation/
├── Tomato___Early_blight/
│   ├── img_001.jpg
│   └── img_002.jpg
├── Tomato___healthy/
│   └── ...
├── Rice_Brown spot/
│   └── ...
└── Mango_Anthracnose/
    └── ...
```
Run evaluation:
```bat
backend\.venv\Scripts\python.exe backend\evaluate.py --dataset-dir backend\eval_datasets\validation --calibrate
```

## Option B — CSV Manifest
Create `validation.csv` with `image_path,label` headers and run:
```bat
backend\.venv\Scripts\python.exe backend\evaluate.py --manifest path\to\validation.csv --calibrate
```

Generated reports are saved in `backend/eval_reports/`:
- `summary.json`
- `confusion_matrix.csv` / `confusion_matrix.json`
- `crop_wise_accuracy.csv`
- `misclassifications.csv` / `misclassifications.json`
- `evaluation_report.md`
