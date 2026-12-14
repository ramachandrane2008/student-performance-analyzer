# Student Performance Analyzer

Predicts students' final grades and flags those at risk of failing, using the UCI Student Performance dataset. The ML analyzer is a Random Forest written in TypeScript; it sits inside a study platform built with React and Express.

![ML Overview](docs/screenshots/ml-overview.png)
![Grade Predictor](docs/screenshots/ml-predictor.png)

## Key results

Measured on the real UCI `student-mat.csv` (395 students).

| Mode | MAE (grade points) | Baseline MAE | Accuracy (pass/fail) | Recall on failing students |
| :--- | :--- | :--- | :--- | :--- |
| Early warning (no G1/G2) | TBD | TBD | TBD | TBD |
| With previous grades (G1, G2) | TBD | TBD | TBD | TBD |

Baselines: predict the training mean grade (early mode); repeat the last period grade G2 (with-grades mode). A model only counts as useful if it beats its baseline.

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

- Stratified 80/20 train/test split (pass/fail ratio preserved in both parts)
- Preprocessing (medians, modes) is fitted on training data only, to avoid data leakage
- Cross-validation to estimate how well the model generalizes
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
2. **Correlation is not causation**: factors such as going out or alcohol use correlate with grades but do not prove a cause.
3. **Zero grades**: a final grade (G3) of 0 is often a student who skipped the final exam, which pulls averages down.
4. **Local storage**: student profiles are stored in the browser (localStorage), not on a server.

## Security notes

- Pairing PINs and server-generated IDs use Node.js `crypto` (`randomInt`, `randomBytes`).
- The parent live-camera feature is **off by default** (`ENABLE_PARENT_CAMERA=false`). While it is off, the camera routes and WebSocket relays return 403.
- Enable it (`ENABLE_PARENT_CAMERA=true` in `.env`) only for local testing. Add authentication before deploying publicly, or keep it off.
- Never commit your `.env` file. It is listed in `.gitignore`.

## Acknowledgements

Dataset: P. Cortez and A. Silva, "Using Data Mining to Predict Secondary School Student Performance", FUBUTEC 2008. Built with the help of AI coding tools (Google AI Studio).

## License

Apache-2.0. See `LICENSE`.