# Student Performance Analyzer

Predicts students' final grades and flags those at risk of failing, using the UCI Student Performance dataset. The ML analyzer is a Random Forest written in TypeScript; it sits inside a study platform built with React and Express.

![ML Overview](docs/screenshots/ml-overview.png)
![Grade Predictor](docs/screenshots/ml-predictor.png)

## Key results

Measured on the real UCI `student-mat.csv` (395 students; 316 train / 79 test, stratified 80/20 split).

| Mode | MAE (grade points) | Baseline MAE | Accuracy (pass/fail) | Baseline accuracy | Recall on failing students |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Early warning (no G1/G2) | 2.91 | 3.36 | 69.6% | 67.1% | 23.1% |
| With previous grades (G1, G2) | 1.02 | 1.08 | 93.7% | 92.4% | 88.5% |

Baselines: predict the training mean grade (early mode); repeat the last period grade G2 (with-grades mode). A model only counts as useful if it beats its baseline.

5-fold cross-validated MAE: 3.04 (early warning) and 1.01 (with previous grades). Test R²: 0.26 and 0.86.

**Reading the results**

- **Early warning** beats its baseline (MAE 2.91 vs 3.36) but catches only 23% of failing students. Habits and background alone are a weak signal.
- **With previous grades** is only marginally better than simply repeating G2 (MAE 1.02 vs 1.08). With 79 test students this gap may be noise. G2 carries most of the signal (about 65% of feature importance). The model does catch 88.5% of failing students.
- **Rule-based risk score**: 136 students were flagged High risk and 78.7% of them failed the final exam; among the 192 Low-risk students only 1.0% failed. The rules use G1/G2, so this is not an early-warning measure.

To reproduce: upload `student-mat.csv` in the ML Analyzer, open the Grade Predictor tab and switch between the two modes.

## Features

### UCI ML Analyzer (5 tabs)

- **Overview**: cohort statistics, grade distribution, absences
- **Explore Factors**: how study time, failures, family support and more relate to the final grade (G3)
- **At-Risk Students**: rule-based early-warning score with the reasons for each flag, and CSV export
- **Grade Predictor**: Random Forest regression (final grade) and classification (pass/fail) in two modes: early warning and with previous grades
- **Study Coach**: personalised tips based on a student's habits

### Study platform

- **Student boards and profiles**: syllabus mapping for several education boards (CBSE, ICSE, IB, IGCSE, Indian state boards and more), grading scales and exam countdowns
- **AI doubt solver**: multi-turn tutor grounded in textbook chapters, with image and PDF input (Gemini API)
- **Focus camera**: attention and drowsiness detection in the browser using MediaPipe
- **Textbook directory**: chapter-wise listing with generated chapter notes
- **Parent companion app** (`/parent`): live sync of schedule progress and alerts between devices over WebSockets

## Screenshots

![At-Risk Students](docs/screenshots/ml-at-risk.png)
![Explore Factors](docs/screenshots/ml-explore.png)
![Student Desk](docs/screenshots/student-desk.png)
![Parent Monitor](docs/screenshots/parent-monitor.png)

## Tech stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite
- **Backend**: Node.js, Express, WebSocket (`ws`)
- **AI and vision**: Google Gemini API (`@google/genai`), MediaPipe Tasks Vision
- **Testing**: Vitest

## Getting started (Windows PowerShell)

Requires Node.js 18 or higher.

```powershell
git clone https://github.com/ramachandrane2008/student-performance-analyzer.git
cd student-performance-analyzer
npm install
copy .env.example .env
npm run dev
```

Open `http://localhost:3000`. Add your Gemini API key to `.env` (`GEMINI_API_KEY`) to use the AI features. The ML analyzer works without a key.

Other commands:

```powershell
npm run test     # unit tests
npm run build    # production build
```

## Dataset

The analyzer uses the UCI Student Performance dataset (Cortez and Silva, 2008). Download `student-mat.csv` from https://archive.ics.uci.edu/dataset/320/student+performance and upload it in the ML Analyzer tab. Semicolon- and comma-separated files are both supported (columns `G1`, `G2` and `G3` are required).

The app also includes a synthetic demo dataset for trying it out. It is not real student data.

## How the ML is evaluated

- Random Forest built from bootstrap-sampled decision trees, for both regression and classification
- Stratified 80/20 train/test split (pass/fail ratio preserved in both parts), with fixed random seeds
- Preprocessing (medians, modes) is fitted on training data only, to avoid data leakage; in cross-validation it is refitted on each fold's training part
- 5-fold stratified cross-validation to estimate how well the model generalizes
- Comparison against a simple baseline for MAE, RMSE, R² and accuracy
- Recall on failing students is reported, because catching them is the goal

Unit tests cover: no student overlap between train and test, preserved class ratio, metric ranges, no G1/G2 features in early-warning mode, and CSV parsing.

## Project structure

```text
src/lib/uciModel.ts       Random Forest, train/test split, metrics
src/lib/uciAnalysis.ts    statistics, correlations, risk scoring
src/lib/uciData.ts        CSV parsing, demo data
src/lib/__tests__/        Vitest unit tests
src/components/           React UI (analyzer tabs, study desk, parent app)
server.ts                 Express server, Gemini endpoints, parent sync
```

## Limitations

1. **Small dataset**: 395 students from two schools in Portugal. Results may not transfer to other schools.
2. **Small test set**: only 79 students are held out, so small differences between a model and its baseline can be noise.
3. **Correlation is not causation**: factors such as going out or alcohol use correlate with grades but do not prove a cause.
4. **Zero grades**: 38 of the 395 students have a final grade (G3) of 0, often a student who skipped the final exam, which pulls averages down.
5. **Risk score uses period grades**: the rule-based score relies on G1/G2, so it flags students mid-term rather than early.
6. **Local storage**: student profiles are stored in the browser (localStorage), not on a server.

## Security notes

- Pairing PINs and server-generated IDs use Node.js `crypto` (`randomInt`, `randomBytes`).
- The parent live-camera feature is **off by default** (`ENABLE_PARENT_CAMERA=false`). While it is off, the camera routes and WebSocket relays return 403.
- Enable it (`ENABLE_PARENT_CAMERA=true` in `.env`) only for local testing. Add authentication before deploying publicly, or keep it off.
- Never commit your `.env` file. It is listed in `.gitignore`.

## Acknowledgements

Dataset: P. Cortez and A. Silva, "Using Data Mining to Predict Secondary School Student Performance", FUBUTEC 2008. Built with the help of AI coding tools (Google AI Studio).

## License

Apache-2.0. See `LICENSE`.
