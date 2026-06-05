# Secure Digital Identity Platform

A mono-repo for a secure digital identity platform based on microservices architecture.

## Structure

- `frontend/` - React-based frontend application
- `backend/` - Microservices (NestJS and FastAPI)
- `ai-services/` - AI/ML services
- `infrastructure/` - Docker, Kubernetes, and deployment configurations
- `docs/` - Documentation

## Docker (full stack)

### Build

```bash
docker compose build
```

### Run

```bash
docker compose up --build
```

- Frontend: `http://localhost:8080`
- API Gateway: `http://localhost:3000`
- Identity Service: `http://localhost:3001`
- Decision Engine: `http://localhost:8000`
- OCR Service: `http://localhost:8003`
- Face Service: `http://localhost:8004`
- Liveness Service: `http://localhost:8005`

### Stop

```bash
docker compose down
```

### Logs

```bash
docker compose logs -f
```

MongoDB persists data in the `mongo_data` named volume.

