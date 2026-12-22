
# AI-Based Continuous Authentication using Behavioral Biometrics

A production-ready web application that continuously verifies user identity throughout a session using AI-powered behavioral biometrics. Instead of trusting a user after a single login, the system monitors typing, mouse, and scrolling behavior in real-time.

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                      React Frontend                          │
│  ┌─────────┐ ┌──────────┐ ┌──────────┐ ┌────────────────┐  │
│  │ Auth UI │ │Dashboard │ │  Admin   │ │Behavior Tracker │  │
│  └─────────┘ └──────────┘ └──────────┘ └────────────────┘  │
└──────────────────────┬───────────────────────────────────────┘
                       │ Axios / JWT
┌──────────────────────▼───────────────────────────────────────┐
│                    FastAPI Backend                            │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐   │
│  │Auth Route│ │Behavior  │ │Security  │ │Admin Route   │   │
│  │          │ │Route     │ │Route     │ │              │   │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └──────┬───────┘   │
│       │             │            │               │            │
│  ┌────▼─────────────▼────────────▼───────────────▼───────┐   │
│  │                   Service Layer                        │   │
│  └────┬─────────────┬────────────┬───────────────┬───────┘   │
│       │             │            │               │            │
│  ┌────▼────┐  ┌─────▼─────┐  ┌──▼──┐  ┌───────▼────────┐   │
│  │Auth Svc │  │Behavior   │  │ML   │  │Admin Service   │   │
│  │         │  │Service    │  │Pipe │  │                │   │
│  └─────────┘  └───────────┘  └─────┘  └────────────────┘   │
└──────────────────────┬───────────────────────────────────────┘
                       │
┌──────────────────────▼───────────────────────────────────────┐
│  ┌──────────────┐  ┌───────────────┐  ┌──────────────────┐  │
│  │  PostgreSQL  │  │  ML Models    │  │  Scikit-learn    │  │
│  │  Database    │  │  (Isolation   │  │  IsolationForest │  │
│  │              │  │   Forest)     │  │  OneClassSVM     │  │
│  └──────────────┘  └───────────────┘  └──────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

## Features

### Authentication
- **Registration**: Account creation with bcrypt password hashing
- **Security Questions**: 5 selectable questions with SHA-256 hashed answers
- **JWT Authentication**: Token-based session management
- **Role-based Access**: Admin and regular user roles

### Behavioral Biometrics
- **Keyboard Analysis**: Typing speed, hold time, flight time, digraph/trigraph timing, error rate
- **Mouse Analysis**: Speed, acceleration, click duration, cursor curvature, idle time, travel distance
- **Scroll Analysis**: Speed, distance, pause duration, frequency
- **17-feature vector** extracted per verification cycle

### AI/ML Pipeline
- **Primary Model**: Isolation Forest anomaly detection
- **Alternative Models**: One-Class SVM, Random Forest (switchable)
- **Real-time Inference**: ~50ms prediction time
- **Similarity Scoring**: 0-100% trust score with risk classification

### Continuous Authentication
- **5-second verification cycles** during active sessions
- **3-tier warning system** before identity verification
- **Security question fallback** for identity re-verification
- **Automatic session termination** after failed verification

### Dashboards
- **User Dashboard**: Trust meter, similarity score, behavior graphs, risk level
- **Admin Dashboard**: User management, suspicious sessions, analytics, security incidents

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Tailwind CSS, Chart.js |
| Backend | FastAPI, Python 3.11, SQLAlchemy, Pydantic |
| ML | Scikit-learn, NumPy, Pandas, Joblib |
| Auth | JWT (python-jose), bcrypt, SHA-256 |
| Database | PostgreSQL 16 |
| Container | Docker, Docker Compose |

## Quick Start

### Prerequisites
- Docker & Docker Compose
- Python 3.11+ (for local development)
- Node.js 20+ (for local development)

### Docker Setup (Recommended)

```bash
# Clone and navigate to project
cd AI-Continuous-Auth

# Start all services
docker-compose up --build

# Access the application
# Frontend: http://localhost:3000
# Backend API: http://localhost:8000
# Swagger Docs: http://localhost:8000/docs
```

### Local Development

#### Backend
```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate    # Linux/Mac

# Install dependencies
pip install -r requirements.txt

# Set up database
# Create PostgreSQL database named 'biometric_auth'

# Copy and configure environment
copy .env.example .env

# Run the server

```

#### Frontend
```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm start
```

#### Desktop mode: system-wide continuous authentication

Run the Electron desktop app to monitor behaviour in **every app** (Chrome, editors, chat apps…), not only inside the web page:

```bash
cd frontend
npm run dev:desktop
```

- Typing rhythm, mouse movement, clicks and scrolling are captured system-wide with [`uiohook-napi`](https://github.com/SnosMe/uiohook-napi) (macOS, Windows, Linux). Only timings and key categories (character / backspace) are used, never which key was pressed.
- Every 5 seconds the app checks whichever signals had recent activity: typing speed against the enrolled WPM baseline, and mouse speed, click duration and scroll speed against baselines learned during enrollment. Any signal out of range counts as a warning. Tolerances live in `backend/app/ml/modality_checker.py`.
- When behaviour deviates while you're in another app, a warning card slides in at the top-right of the screen, over any app. After 3 warnings the app comes to the front (over fullscreen apps too) and requires identity verification.
- On macOS the menu bar shows the live trust score.
- **macOS permission:** the first launch asks for Accessibility access. Enable it in *System Settings → Privacy & Security → Accessibility* for the app that launched Electron (your terminal or VS Code, or "Electron"). Monitoring starts automatically once it's granted. If keyboard events still don't arrive, also enable *Input Monitoring* and restart the app.
- After a successful identity verification, monitoring pauses for 60 seconds and then resumes.
- **Enrollment** has five 40-second exercises: copying a passage, typing freely in your own words, filling in a form, clicking targets of different sizes and distances, and scrolling an article. A review screen then scores each signal and lets you retake weak steps before training. Limits are learned per user from how much their own samples vary.
- **Calibration:** for the first 3 minutes after enrollment the dashboard only collects real-world samples, with no warnings. These samples are then added to the profile (or press *Skip*). Logic is in `backend/app/ml/profile_learning.py`.
- **Adaptive profile:** after each normal check, the baselines move slightly towards your current behaviour (at most ±25% from the enrolled values). Anomalous windows are never learned.
- If ports 8000/3000 are taken, run the backend on another port and point the frontend at it: `API_URL=http://localhost:8001 npx vite --port 3001`, then `ELECTRON_START_URL=http://localhost:3001 npx electron .`

#### Browser extension: monitoring in every tab

A website can only see input in its own tab, so BioAuth ships a browser extension (`browser-extension/`, Chrome / Edge / Brave) that monitors every tab:

1. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the `browser-extension` folder (or download the zip from the **Add extension** button in the app header).
2. Open BioAuth (localhost works automatically). For a deployed site, click the extension icon once and choose **Use this site as my BioAuth app**.
3. Sign in and keep the dashboard tab open. Typing, mouse, click and scroll timings from every tab are checked against your profile, and warning cards appear on whichever site you're using. After 3 warnings, the BioAuth tab comes to the front for identity verification. The toolbar badge shows the live trust score.

Only timings are sent, never key contents. The extension cannot see apps outside the browser; use the desktop app for that. `npm run build` packages the extension as `frontend/public/bioauth-extension.zip` for the download button. Set `VITE_EXTENSION_STORE_URL` to point the button at a Chrome Web Store listing instead.

### Deploying (Vercel + Render)

The React frontend deploys to **Vercel**. The FastAPI backend (scikit-learn, PostgreSQL) deploys to **Render** using `render.yaml` at the repository root.

1. **Backend:** in Render, choose *New → Blueprint* and select this repository. It creates `bioauth-api` and a PostgreSQL database. Note the API URL, e.g. `https://bioauth-api.onrender.com`.
2. **Frontend:** in Vercel, choose *Add New → Project*, import the repository, set **Root Directory** to `AI-Continuous-Auth/frontend`, and add the environment variable `VITE_API_URL=https://bioauth-api.onrender.com`. Then deploy. `frontend/vercel.json` handles page refreshes and deep links.
3. **Connect them:** in Render, set `CORS_ORIGINS` to `["https://<your-app>.vercel.app"]` and redeploy the backend. Vercel preview URLs are already allowed by `CORS_ORIGIN_REGEX`.
4. **Extension:** on the deployed site, click the extension icon and choose **Use this site as my BioAuth app**.

Notes: Render's free tier sleeps after inactivity, so the first request can take about a minute. Run `npm run build:extension` after changing `browser-extension/`, then commit `frontend/public/bioauth-extension.zip`.

### Running Tests
```bash
cd backend
pytest app/tests/ -v
```

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login and get JWT |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/auth/me` | Get current user |

### Security Questions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/security/questions` | Get all questions |
| POST | `/api/security/answers` | Submit 5 answers |
| POST | `/api/security/verify` | Verify an answer |
| GET | `/api/security/my-questions` | Get user's questions |

### Behavioral Biometrics
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/behavior/enroll` | Enroll behavior profile |
| POST | `/api/behavior/capture` | Capture behavior sample |
| POST | `/api/behavior/verify` | Verify behavior |
| GET | `/api/behavior/profile` | Get behavior profile |
| GET | `/api/behavior/logs` | Get behavior logs |
| GET | `/api/behavior/analytics` | Get analytics |
| POST | `/api/behavior/check-modalities` | Check key hold, mouse, click and scroll against the user's baselines |
| GET | `/api/behavior/status` | Profile, calibration and adaptation status |
| POST | `/api/behavior/calibrate` | Merge real-world calibration samples into the profile |
| POST | `/api/behavior/adapt` | Nudge baselines towards a normal window |

### Dashboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard/` | User dashboard data |
| GET | `/api/dashboard/admin` | Admin dashboard data |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/users` | List all users |
| GET | `/api/admin/sessions/suspicious` | Suspicious sessions |
| GET | `/api/admin/logs` | Auth logs |
| GET | `/api/admin/analytics/behavior` | Behavior analytics |
| GET | `/api/admin/analytics/risk` | Risk analytics |
| GET | `/api/admin/incidents` | Security incidents |

## Project Structure

```
AI-Continuous-Auth/
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   ├── config.py          # Application settings
│   │   │   └── database.py        # SQLAlchemy setup
│   │   ├── models/
│   │   │   ├── user.py            # User model
│   │   │   ├── security_question.py
│   │   │   ├── behavior.py        # Behavior profiles & logs
│   │   │   └── authentication.py  # Auth logs
│   │   ├── schemas/
│   │   │   ├── user.py
│   │   │   ├── security_question.py
│   │   │   ├── behavior.py
│   │   │   └── auth.py
│   │   ├── routes/
│   │   │   ├── auth_routes.py
│   │   │   ├── security_routes.py
│   │   │   ├── behavior_routes.py
│   │   │   ├── dashboard_routes.py
│   │   │   └── admin_routes.py
│   │   ├── services/
│   │   │   ├── auth_service.py
│   │   │   ├── behavior_service.py
│   │   │   └── admin_service.py
│   │   ├── ml/
│   │   │   ├── feature_extractor.py
│   │   │   ├── model_trainer.py
│   │   │   └── behavior_analyzer.py
│   │   ├── utils/
│   │   │   ├── security.py
│   │   │   └── dependencies.py
│   │   ├── tests/
│   │   │   ├── test_auth.py
│   │   │   └── test_behavior.py
│   │   └── main.py
│   ├── ml_models/
│   ├── sample_data.py
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout.tsx
│   │   │   ├── ProtectedRoute.tsx
│   │   │   ├── TrustMeter.tsx
│   │   │   ├── BehaviorChart.tsx
│   │   │   ├── TypingGraph.tsx
│   │   │   ├── MouseGraph.tsx
│   │   │   ├── ScrollGraph.tsx
│   │   │   ├── RiskBadge.tsx
│   │   │   ├── WarningBanner.tsx
│   │   │   ├── BehaviorEnrollment.tsx
│   │   │   ├── AdminStats.tsx
│   │   │   └── SessionTimeline.tsx
│   │   ├── pages/
│   │   │   ├── LandingPage.tsx
│   │   │   ├── LoginPage.tsx
│   │   │   ├── RegisterPage.tsx
│   │   │   ├── EnrollPage.tsx
│   │   │   ├── DashboardPage.tsx
│   │   │   ├── VerifyIdentityPage.tsx
│   │   │   └── AdminPage.tsx
│   │   ├── services/
│   │   │   ├── api.ts
│   │   │   ├── authService.ts
│   │   │   ├── behaviorService.ts
│   │   │   ├── securityService.ts
│   │   │   ├── dashboardService.ts
│   │   │   └── adminService.ts
│   │   ├── hooks/
│   │   │   └── useBehaviorTracker.ts
│   │   ├── types/
│   │   │   └── index.ts
│   │   ├── App.tsx
│   │   ├── index.tsx
│   │   └── index.css
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── Dockerfile
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

## Authentication Flow

### First-Time User
```
Register → Security Questions → Behavior Enrollment → Dashboard
```

### Returning User
```
Login → Dashboard (continuous monitoring begins)
```

### Suspicious Behavior Detected
```
Behavior Mismatch → Warning 1 → Warning 2 → Security Question Verification
                                                              ↓
                                              Correct → Resume Session
                                              Wrong ×3 → Force Logout
```

## Configuration

Environment variables (`.env`):

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql://...` | PostgreSQL connection string |
| `SECRET_KEY` | - | JWT signing key |
| `SIMILARITY_THRESHOLD` | `0.70` | Minimum similarity to pass verification |
| `MAX_WARNINGS` | `2` | Warnings before identity check |
| `MAX_VERIFICATION_ATTEMPTS` | `3` | Security question attempts |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | JWT token lifetime |

## License

MIT
