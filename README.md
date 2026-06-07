# Student Performance and Segmentation Analysis

This project aims to analyze student performance and perform segmentation using machine learning techniques.

## Project Overview
This repository contains a Flask web application and a Jupyter Notebook analyzing student academic performance and clustering them to identify patterns in graduation rates and dropouts.

## Installation
To install the dependencies, run:
```bash
pip install -r requirements.txt
```

## Running the App
You can run the web app with:
```bash
python -m app.main
```

## Project Structure
- `app/`: Contains the backend Flask app and frontend static assets.
- `dataset.csv`: Dataset containing student information.
- `Analisis_Performa_dan_Segmentasi_Siswa.ipynb`: Jupyter Notebook with the initial analysis.

## Web Dashboard Features
- **Model Evaluation**: Displays precision, recall, and F1-score of the classifier.
- **Student Segmentation**: Interactive scatter plots showing clusters.
- **Academic Metrics**: Charts showing student performance.

## Machine Learning Pipeline
The application utilizes a machine learning classifier to predict student academic outcomes (Dropout, Enrolled, Graduate).
- **Model Type**: Random Forest Classifier
- **Clustering**: K-Means clustering for student segmentation

## Dataset Details
The dataset includes attributes such as demographics, curricular units (grades, credits), socio-economic indicators, and macro-economic metrics.

## API Documentation
The backend runs on FastAPI and automatically generates API documentation at `/docs`.

## Technologies
- **Frontend**: HTML5, Vanilla CSS (with Glassmorphism design), JavaScript (Chart.js via CDN)
- **Backend**: FastAPI (Python)
- **Libraries**: scikit-learn, pandas, numpy

## Future Scope
- Integrate more advanced clustering algorithms.
- Add real-time user authentication and data history logging.
- Implement automated model retraining pipelines.
- Enhance dataset with more granular student activity logs.

## Contributors
- **Adifu** (adifunny720@gmail.com)
