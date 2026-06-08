# CIG Event Media Platform

A full-stack event media management platform with AI-powered image tagging and face recognition. Built with Node.js/Express (backend), React/Vite (frontend), and Python/FastAPI (AI service).

---

## 📁 Project Structure

```
CIG_DEV_PS/
├── .gitattributes                  # Line-ending rules (LF normalized across OS)
├── .gitignore                      # Files excluded from git (see section below)
│
├── ai-service/                     # Python FastAPI — AI inference microservice
│   ├── main.py                     # FastAPI app: image tagging + face extraction endpoints
│   ├── requirements.txt            # Python dependencies
│   └── tests/
│       ├── conftest.py             # Pytest fixtures
│       └── test_main.py            # AI service unit tests
│
├── backend/                        # Node.js / Express REST API
│   ├── .env.example                # Environment variable template (safe to commit)
│   ├── jest.config.js              # Jest test configuration
│   ├── migrate.js                  # Database migration runner
│   ├── package.json                # Node dependencies & scripts
│   ├── package-lock.json           # Locked dependency tree
│   │
│   ├── db/
│   │   └── schema.sql              # PostgreSQL schema (tables, indexes, constraints)
│   │
│   ├── src/
│   │   ├── app.js                  # Express app factory (middleware, routes, S3, AI client)
│   │   ├── constants.js            # Shared enums: ROLES, VISIBILITIES, MEDIA_TYPES etc.
│   │   ├── server.js               # HTTP + WebSocket server entry point
│   │   ├── socket.js               # Socket.IO real-time notification setup
│   │   │
│   │   ├── controllers/
│   │   │   ├── aiController.js     # AI tagging & face-match request handlers
│   │   │   ├── authController.js   # Register / Login (4-role system)
│   │   │   ├── eventController.js  # Event CRUD handlers
│   │   │   ├── mediaController.js  # Media upload / delete / presign handlers
│   │   │   └── searchController.js # Full-text event + media search handlers
│   │   │
│   │   ├── db/
│   │   │   └── pool.js             # PostgreSQL connection pool (pg)
│   │   │
│   │   ├── errors/
│   │   │   └── ApiError.js         # Custom error class with HTTP status codes
│   │   │
│   │   ├── middleware/
│   │   │   ├── authenticate.js     # JWT verification middleware
│   │   │   ├── authorizeRoles.js   # Role-based access control middleware
│   │   │   └── errorHandler.js     # Global error + 404 handler
│   │   │
│   │   ├── repositories/
│   │   │   ├── aiRepository.js     # DB queries for AI tags & face embeddings
│   │   │   ├── eventRepository.js  # DB queries for events
│   │   │   ├── interactionRepository.js # DB queries for likes/interactions
│   │   │   ├── mediaRepository.js  # DB queries for media items
│   │   │   └── userRepository.js   # DB queries for users
│   │   │
│   │   ├── routes/
│   │   │   ├── aiRoutes.js         # /api/ai routes
│   │   │   ├── authRoutes.js       # /api/auth routes
│   │   │   ├── eventRoutes.js      # /api/events routes
│   │   │   ├── mediaRoutes.js      # /api/media routes
│   │   │   └── searchRoutes.js     # /api/search routes
│   │   │
│   │   ├── services/
│   │   │   ├── aiInferenceClient.js    # HTTP client to call the Python AI service
│   │   │   └── notificationService.js  # Real-time notification service (Socket.IO)
│   │   │
│   │   └── utils/
│   │       ├── asyncHandler.js     # Wraps async route handlers to forward errors
│   │       ├── cosineSimilarity.js # Vector math for face-embedding comparison
│   │       ├── date.js             # Date formatting helpers
│   │       ├── mediaKeys.js        # S3 object key generators
│   │       ├── password.js         # bcrypt hash & verify
│   │       ├── s3Service.js        # AWS S3 presigned URL generation
│   │       ├── token.js            # JWT sign & verify
│   │       ├── validators.js       # Input validation (roles, email, media types etc.)
│   │       └── watermark.js        # Image watermarking utility
│   │
│   ├── tests/
│   │   ├── ai.test.js              # Integration tests — AI endpoints
│   │   ├── auth.test.js            # Integration tests — Auth endpoints
│   │   ├── events.test.js          # Integration tests — Events endpoints
│   │   ├── media.test.js           # Integration tests — Media endpoints
│   │   ├── watermark.test.js       # Unit tests — Watermark utility
│   │   └── helpers/
│   │       └── testApp.js          # Test app factory with in-memory DB
│   │
│   └── uploads/
│       └── .gitkeep                # Keeps uploads/ folder in git (actual files ignored)
│
└── frontend/                       # React 18 + Vite SPA
    ├── index.html                  # Vite HTML entry point
    ├── babel.config.cjs            # Babel config (for Jest)
    ├── jest.config.cjs             # Jest config (jsdom environment)
    ├── postcss.config.js           # PostCSS config (for Tailwind)
    ├── tailwind.config.js          # Tailwind CSS configuration
    ├── vite.config.js              # Vite build configuration
    ├── package.json                # Frontend dependencies & scripts
    ├── package-lock.json           # Locked dependency tree
    │
    └── src/
        ├── main.jsx                # React app entry (mounts <App />)
        ├── App.jsx                 # Root component — BrowserRouter + role-based routes
        ├── styles.css              # Global styles
        │
        ├── api/
        │   └── client.js           # Fetch wrapper, auth token storage (localStorage)
        │
        ├── components/
        │   ├── AdvancedSearchBar.jsx    # Search bar with filters
        │   ├── AuthForms.jsx            # Login + Register forms
        │   ├── CreateEventForm.jsx      # Event creation form
        │   ├── EventDashboard.jsx       # Main dashboard view
        │   ├── MediaGrid.jsx            # Photo/video grid display
        │   ├── PhotosOfMeGallery.jsx    # Face-match personal gallery
        │   ├── ProfileSelfieSection.jsx # Selfie upload for face recognition
        │   ├── ProtectedRoute.jsx       # Role-based route guard
        │   └── UploadDropzone.jsx       # Drag-and-drop media upload
        │
        ├── hooks/
        │   └── useSocketNotifications.js # Socket.IO real-time notifications hook
        │
        ├── __tests__/
        │   ├── AdvancedSearchBar.test.jsx
        │   ├── App.test.jsx
        │   ├── MediaGrid.test.jsx
        │   ├── PhotosOfMeGallery.test.jsx
        │   ├── ProfileSelfieSection.test.jsx
        │   └── UploadDropzone.test.jsx
        │
        └── test/
            ├── setupTests.js       # Jest + Testing Library global setup
            └── styleMock.js        # CSS module mock for Jest
```

---

## 🚫 Files Ignored by Git (Not Pushed)

The following are excluded via [`.gitignore`](.gitignore) and were **never committed**:

| Path | Reason |
|---|---|
| `backend/.env` | Contains JWT secret, DB password, AWS keys |
| `frontend/.env` | Contains API URL config |
| `backend/node_modules/` | 200MB+ of installed packages — run `npm install` |
| `frontend/node_modules/` | 300MB+ of installed packages — run `npm install` |
| `backend/uploads/events/` | User-uploaded photos/videos (runtime data) |
| `backend/uploads/users/` | User profile selfies (runtime data) |
| `ai-service/__pycache__/` | Python bytecode cache — auto-generated |
| `.pytest_cache/` | Pytest internal cache |
| `frontend/dist/` | Vite production build output |
| `*.log` | Runtime log files |
| `.vscode/`, `.idea/` | Personal editor settings |
| `*.pem`, `*.key`, `*.cert` | SSL certificates and private keys |

> ✅ `backend/.env.example` **is committed** — it's the safe template showing all required keys without real values.

---

## ⚙️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, Socket.IO client |
| Backend | Node.js, Express, PostgreSQL (pg), JWT, AWS S3 |
| AI Service | Python, FastAPI, face recognition / image tagging |
| Auth | JWT tokens, bcrypt passwords, 4-role RBAC |
| Real-time | Socket.IO |
| Testing | Jest, React Testing Library, Pytest |

---

## 👥 Role System

| Role | Route | Access |
|---|---|---|
| `Admin` | `/admin` | Full platform management |
| `Photographer` | `/photographer` | Upload and manage media |
| `Club Member` | `/member` | View private events & media |
| `Viewer` | `/` | Public events only (default) |

---

## 🚀 Getting Started

### 1. Backend

```bash
cd backend
cp .env.example .env        # Fill in your real credentials
npm install
node migrate.js             # Run DB migrations
npm run dev                 # Start Express server (port 5000)
```

### 2. AI Service

```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate      # Windows
pip install -r requirements.txt
uvicorn main:app --reload   # Start FastAPI (port 8000)
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev                 # Start Vite dev server (port 5173)
```

---

## 🧪 Running Tests

```bash
# Backend tests
cd backend && npm test

# Frontend tests
cd frontend && npm test

# AI service tests
cd ai-service && pytest
```

---

## 📋 Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in:

```env
PORT=5000
JWT_SECRET=your-strong-secret-here
PGUSER=postgres
PGPASSWORD=your-db-password
PGHOST=localhost
PGPORT=5432
PGDATABASE=event_media_db
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_BUCKET_NAME=your-bucket
AI_SERVICE_URL=http://127.0.0.1:8000
```
