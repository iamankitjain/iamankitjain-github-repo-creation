# GitHub Repo Creator

A full-stack web application for creating and managing GitHub repositories with consistent governance settings across multiple GitHub accounts.

## What It Does

- **Manage GitHub accounts** — Store multiple GitHub Personal Access Tokens (PATs) with custom aliases
- **Create repositories** — Quickly spin up new GitHub repos across any managed account
- **Auto-configure repos** — Every new repository is automatically set up with:
  - A `CODEOWNERS` file
  - A `dev` branch alongside `main`
  - Branch protection rules on both branches (code owner approvals, linear history, no force pushes, conversation resolution, stale review dismissal)
- **Browse repositories** — View all repos across managed accounts, filtered by visibility

## Architecture

```
User → CloudFront → API Gateway → Lambda (FastAPI) → GitHub API
                                        ↕
                                   DynamoDB (account metadata)
                                   Secrets Manager (PATs)
```

- **Frontend**: React + TypeScript + Tailwind CSS, hosted on S3 behind CloudFront
- **Backend**: FastAPI running on AWS Lambda via Mangum
- **Infrastructure**: AWS CDK (Python)

## Security

- GitHub PATs are stored encrypted in Secrets Manager and never returned to the frontend
- All API requests are authenticated via an API key injected by CloudFront (not accessible to clients directly)
- IAM roles are scoped to only the secrets under the `github-repo-creator/accounts/*` prefix

## Project Structure

```
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app, CORS, auth middleware
│   │   ├── github.py         # GitHub API integration
│   │   ├── config.py         # Settings (DynamoDB table name, etc.)
│   │   ├── dependencies.py   # AWS service initialization
│   │   ├── models/           # Pydantic request/response models
│   │   └── routers/          # API route handlers (accounts, repos)
│   ├── mangum_handler.py     # AWS Lambda entry point
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.tsx           # App router
│   │   ├── api/              # HTTP client and API interfaces
│   │   ├── components/       # Layout, NavBar, UI primitives
│   │   └── pages/            # SettingsPage, ViewReposPage
│   ├── package.json
│   └── vite.config.ts
└── infra/
    ├── stack.py              # CDK stack (Lambda, API GW, DynamoDB, S3, CloudFront)
    ├── app.py                # CDK app entry point
    └── requirements.txt
```

## Getting Started

### Prerequisites

- Python 3.12+
- Node.js 20+
- AWS CLI configured
- AWS CDK v2 installed (`npm install -g aws-cdk`)

### Backend (local dev)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate       # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API will be available at `http://localhost:8000`.

### Frontend (local dev)

```bash
cd frontend
npm install
npm run dev
```

The dev server proxies `/api/*` requests to `http://localhost:8000`.

### Deploy to AWS

```bash
cd frontend
npm install
npm run build

cd ../infra
python -m venv .venv
source .venv/bin/activate       # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cdk deploy
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/accounts` | List all stored GitHub accounts |
| `POST` | `/api/accounts` | Add a new GitHub account (alias + PAT) |
| `DELETE` | `/api/accounts/{alias}` | Remove a GitHub account |
| `GET` | `/api/repos` | List repos across all accounts |
| `POST` | `/api/repos` | Create a new repository |

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DYNAMODB_TABLE` | DynamoDB table name | `github-repo-creator-accounts` |
| `API_KEY_SECRET_ARN` | Secrets Manager ARN for the API key | — |
| `LOG_LEVEL` | Logging level | `INFO` |
