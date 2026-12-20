# MedConnect – Telehealth & Clinic Workflow Architecture

A runnable academic prototype based on the M626 System Architecture Design Report.

## What is included
- React patient/clinician dashboard prototype
- Node.js API service with appointment, consultation and prescription endpoints
- PostgreSQL schema with clinic/tenant identifiers and Row-Level Security policy example
- Redis cache integration for appointment availability
- RabbitMQ event publishing for notification events
- OpenAPI specification
- PlantUML C4 context, container and consultation sequence diagrams
- Architecture Decision Records (ADRs)

## Important scope and safety note
This is an educational prototype, not a production medical system. It does not process real patient information and is not certified for GDPR, HIPAA, e-prescribing, qualified electronic signatures or clinical use. Authentication is intentionally represented by a demo clinic/user header so the project can run locally. Replace it with OAuth 2.0 / OpenID Connect, secure session/token validation, secrets management, encryption key management, audit controls, monitoring, backups and legal/compliance review before any real deployment.

## Requirements
- Docker Desktop (or Docker Engine + Compose)
- Git

## Run locally
1. Extract the ZIP.
2. Open a terminal in the project folder.
3. Run:

   ```bash
   docker compose up --build
   ```

4. Open the frontend at http://localhost:5173
5. API health check: http://localhost:3000/health
6. RabbitMQ management UI: http://localhost:15672 (guest / guest)

The API initializes the database schema automatically when it starts.

## Demo identity / tenant
The frontend sends:
- `x-clinic-id: clinic-demo`
- `x-user-role: clinician`

These headers are for local demonstration only and must never be trusted in production.

## Useful API routes
- `GET /health`
- `GET /api/appointments`
- `POST /api/appointments`
- `POST /api/consultations/:appointmentId/start`
- `POST /api/consultations/:appointmentId/complete`
- `POST /api/prescriptions`
- `GET /api/prescriptions`

Example appointment request:

```json
{
  "patientName": "Alex Morgan",
  "clinicianName": "Dr. Taylor",
  "scheduledAt": "2027-01-15T10:00:00.000Z",
  "type": "VIDEO"
}
```

## Project structure

```text
medconnect-telehealth-architecture/
├── frontend/
├── services/
│   └── api/
├── docs/
│   ├── api-specs/
│   └── wireframes/
├── diagrams/
├── adrs/
├── database/
└── docker-compose.yml
```

## Suggested Git commands

```bash
git init
git add .
git commit -m "Add MedConnect architecture prototype"
git branch -M main
git remote add origin https://github.com/Premanth0526/m626-medconnect-architecture.git
git push -u origin main
```

If the repository already has a README or other files, clone the repository first and copy these project files into that folder instead of running `git init` again.
