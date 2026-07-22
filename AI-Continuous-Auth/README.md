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
uvicorn app.main:app --reload --port 8000
```

#### Frontend
```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm start
```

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
