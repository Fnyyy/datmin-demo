"""
model.py - Load dataset, preprocess, train KMeans & RandomForest models.
Called once at FastAPI startup.
"""

import pandas as pd
import numpy as np
from sklearn.cluster import KMeans
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.decomposition import PCA
from sklearn.metrics import accuracy_score, classification_report
import os

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATASET_PATH = os.path.join(BASE_DIR, "dataset.csv")

# The 10 most important features (from notebook feature importance output)
TOP_FEATURES = [
    "Curricular units 2nd sem (approved)",
    "Curricular units 2nd sem (grade)",
    "Curricular units 1st sem (approved)",
    "Curricular units 1st sem (grade)",
    "Age at enrollment",
    "Curricular units 2nd sem (evaluations)",
    "Tuition fees up to date",
    "Curricular units 1st sem (evaluations)",
    "Course",
    "Father's occupation",
]


def load_models():
    """
    Reads dataset.csv, trains KMeans & RandomForest, returns a dict of
    all models + processed data needed by the API endpoints.
    """
    df = pd.read_csv(DATASET_PATH, sep=",", dtype_backend="numpy_nullable")
    # Convert all columns to regular Python types to avoid Arrow backend issues
    df = df.copy()
    # Strip whitespace from column names
    df.columns = [c.strip() for c in df.columns]
    # Ensure Target is a plain string series
    df["Target"] = df["Target"].astype(str)

    # -----------------------------------------------------------------------
    # Label-encode target
    # -----------------------------------------------------------------------
    le = LabelEncoder()
    df["Target_encoded"] = le.fit_transform(df["Target"])
    # le.classes_ → ['Dropout', 'Enrolled', 'Graduate']

    # -----------------------------------------------------------------------
    # Features for classification
    # -----------------------------------------------------------------------
    feature_cols = [c for c in df.columns if c not in ["Target", "Target_encoded"]]
    X = df[feature_cols].copy()
    y = df["Target_encoded"].copy()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=0
    )

    rf = RandomForestClassifier(n_estimators=200, random_state=42)
    rf.fit(X_train, y_train)

    y_pred = rf.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    report = classification_report(
        y_test, y_pred, target_names=le.classes_, output_dict=True
    )

    # Feature importances
    importance_df = pd.DataFrame(
        {"feature": feature_cols, "importance": rf.feature_importances_}
    ).sort_values("importance", ascending=False)

    # -----------------------------------------------------------------------
    # KMeans clustering (on numeric features)
    # -----------------------------------------------------------------------
    numeric_cols = X.select_dtypes(include=[np.number]).columns.tolist()
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(df[numeric_cols])

    kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
    df["Cluster"] = kmeans.fit_predict(X_scaled)

    # PCA 2D for scatter plot
    pca = PCA(n_components=2, random_state=42)
    X_pca = pca.fit_transform(X_scaled)
    df["PCA_1"] = X_pca[:, 0]
    df["PCA_2"] = X_pca[:, 1]

    # -----------------------------------------------------------------------
    # Age distribution
    # -----------------------------------------------------------------------
    age_col = "Age at enrollment"

    # -----------------------------------------------------------------------
    # Grade data per status (boxplot-like → percentile summaries)
    # -----------------------------------------------------------------------
    grade_cols = [
        "Curricular units 1st sem (grade)",
        "Curricular units 2nd sem (grade)",
    ]

    return {
        "df": df,
        "rf": rf,
        "kmeans": kmeans,
        "scaler": scaler,
        "le": le,
        "feature_cols": feature_cols,
        "importance_df": importance_df,
        "accuracy": acc,
        "report": report,
        "numeric_cols": numeric_cols,
        "age_col": age_col,
        "grade_cols": grade_cols,
    }

# model loading helper
