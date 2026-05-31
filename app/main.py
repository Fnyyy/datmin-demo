"""
main.py - FastAPI backend for Student Performance & Segmentation Dashboard.
"""

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional
import numpy as np
import os

from app.model import load_models, TOP_FEATURES

app = FastAPI(title="Student Dashboard API", version="1.0.0")

# ---------------------------------------------------------------------------
# Load models at startup
# ---------------------------------------------------------------------------
_state = {}


@app.on_event("startup")
def startup_event():
    print("Loading models... (this may take ~30s)")
    _state.update(load_models())
    print(f"Models loaded! Accuracy: {_state['accuracy']*100:.2f}%")


# ---------------------------------------------------------------------------
# Static files
# ---------------------------------------------------------------------------
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def index():
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))


# ---------------------------------------------------------------------------
# API Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/stats")
def get_stats():
    """Overview statistics."""
    df = _state["df"]
    target_counts = df["Target"].value_counts().to_dict()
    cluster_counts = df["Cluster"].value_counts().sort_index().to_dict()
    return {
        "total_students": len(df),
        "accuracy": round(_state["accuracy"] * 100, 2),
        "target_distribution": target_counts,
        "cluster_distribution": {str(k): v for k, v in cluster_counts.items()},
    }


@app.get("/api/charts/status-distribution")
def status_distribution():
    """Data for donut chart."""
    df = _state["df"]
    counts = df["Target"].value_counts()
    return {
        "labels": counts.index.tolist(),
        "values": counts.values.tolist(),
    }


@app.get("/api/charts/age-distribution")
def age_distribution():
    """Histogram data for age at enrollment per status."""
    df = _state["df"]
    age_col = _state["age_col"]
    result = {}
    for status in df["Target"].unique():
        ages = df[df["Target"] == status][age_col].tolist()
        result[status] = ages
    return result


@app.get("/api/charts/grade-performance")
def grade_performance():
    """Average grades per semester per status."""
    df = _state["df"]
    grade_cols = _state["grade_cols"]
    statuses = df["Target"].unique().tolist()
    result = {}
    for col in grade_cols:
        result[col] = {}
        for status in statuses:
            avg = round(df[df["Target"] == status][col].mean(), 3)
            result[col][status] = avg
    return result


@app.get("/api/charts/feature-importance")
def feature_importance():
    """Top 10 feature importances from RandomForest."""
    imp_df = _state["importance_df"].head(10)
    return {
        "features": imp_df["feature"].tolist(),
        "importances": [round(v, 4) for v in imp_df["importance"].tolist()],
    }


@app.get("/api/clusters")
def cluster_data():
    """K-Means cluster scatter (PCA 2D projection, sampled for performance)."""
    df = _state["df"]
    sample = df.sample(min(1000, len(df)), random_state=42)
    return {
        "pca1": sample["PCA_1"].round(4).tolist(),
        "pca2": sample["PCA_2"].round(4).tolist(),
        "clusters": sample["Cluster"].tolist(),
        "targets": sample["Target"].tolist(),
    }


@app.get("/api/model-report")
def model_report():
    """Classification report as structured JSON."""
    report = _state["report"]
    classes = _state["le"].classes_.tolist()
    result = []
    for cls in classes:
        if cls in report:
            m = report[cls]
            result.append(
                {
                    "class": cls,
                    "precision": round(m["precision"], 3),
                    "recall": round(m["recall"], 3),
                    "f1_score": round(m["f1-score"], 3),
                    "support": int(m["support"]),
                }
            )
    return {
        "per_class": result,
        "accuracy": round(_state["accuracy"], 4),
        "macro_avg": {
            k: round(v, 3)
            for k, v in report.get("macro avg", {}).items()
            if k != "support"
        },
    }


# ---------------------------------------------------------------------------
# Prediction endpoint
# ---------------------------------------------------------------------------


class PredictRequest(BaseModel):
    cu2_approved: float
    cu2_grade: float
    cu1_approved: float
    cu1_grade: float
    age: int
    cu2_evaluations: float
    tuition_up_to_date: int  # 0 or 1
    cu1_evaluations: float
    course: int
    fathers_occupation: int


@app.post("/api/predict")
def predict(req: PredictRequest):
    """Predict student status from the top-10 feature inputs."""
    rf = _state["rf"]
    le = _state["le"]
    feature_cols = _state["feature_cols"]

    # Build a full feature vector filled with column medians
    df = _state["df"]
    medians = df[feature_cols].median()
    row = medians.copy()

    # Override with user-provided values
    mapping = {
        "Curricular units 2nd sem (approved)": req.cu2_approved,
        "Curricular units 2nd sem (grade)": req.cu2_grade,
        "Curricular units 1st sem (approved)": req.cu1_approved,
        "Curricular units 1st sem (grade)": req.cu1_grade,
        "Age at enrollment": req.age,
        "Curricular units 2nd sem (evaluations)": req.cu2_evaluations,
        "Tuition fees up to date": req.tuition_up_to_date,
        "Curricular units 1st sem (evaluations)": req.cu1_evaluations,
        "Course": req.course,
        "Father's occupation": req.fathers_occupation,
    }
    for col, val in mapping.items():
        if col in row.index:
            row[col] = val

    X_input = row.values.reshape(1, -1)
    pred_idx = rf.predict(X_input)[0]
    proba = rf.predict_proba(X_input)[0]
    pred_label = le.classes_[pred_idx]

    return {
        "prediction": pred_label,
        "probabilities": {
            le.classes_[i]: round(float(p) * 100, 1) for i, p in enumerate(proba)
        },
    }

# backend server routes
