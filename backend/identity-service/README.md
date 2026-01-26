# Identity Service - Sprint 2

NestJS microservice for managing digital identity lifecycle with status tracking and audit logging.

## Features

- ✅ Identity CRUD operations
- ✅ Identity status management with history tracking
- ✅ Status enum: PENDING, AUTO_APPROVED, AUTO_REJECTED, MANUAL_REVIEW, APPROVED_AFTER_REVIEW, REJECTED_AFTER_REVIEW
- ✅ Status history tracking (status, actorId, reason, timestamp, rulesVersion)
- ✅ Audit logging for all status changes
- ✅ MongoDB integration with Mongoose

## Prerequisites

- Node.js 20+
- MongoDB (local or remote)
- npm or yarn

## Environment Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Update `.env` with your configuration:
   ```env
   MONGO_URI=mongodb://localhost:27017/digital-identity-platform
   PORT=3001
   NODE_ENV=development
   ```

## Installation

```bash
npm install
```

## Running the Application

### Development
```bash
npm run start:dev
```

### Production
```bash
npm run build
npm run start:prod
```

## API Endpoints

### Create Identity
```bash
POST /identities
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "dob": "1990-01-15",
  "cinNumber": "12345678"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3001/identities \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "John",
    "lastName": "Doe",
    "dob": "1990-01-15",
    "cinNumber": "12345678"
  }'
```

### Get Identity by ID
```bash
GET /identities/:id
```

**cURL Example:**
```bash
curl http://localhost:3001/identities/507f1f77bcf86cd799439011
```

### Update Identity Status
```bash
PATCH /identities/:id/status
Content-Type: application/json

{
  "status": "APPROVED_AFTER_REVIEW",
  "reason": "All documents verified",
  "rulesVersion": "v1.2.0"
}
```

**cURL Example:**
```bash
curl -X PATCH http://localhost:3001/identities/507f1f77bcf86cd799439011/status \
  -H "Content-Type: application/json" \
  -d '{
    "status": "APPROVED_AFTER_REVIEW",
    "reason": "All documents verified",
    "rulesVersion": "v1.2.0"
  }'
```

## Identity Status Values

- `PENDING` - Initial status, awaiting review
- `AUTO_APPROVED` - Automatically approved by system rules
- `AUTO_REJECTED` - Automatically rejected by system rules
- `MANUAL_REVIEW` - Requires manual review
- `APPROVED_AFTER_REVIEW` - Approved after manual review
- `REJECTED_AFTER_REVIEW` - Rejected after manual review

## Project Structure

```
src/
├── identities/              # Identity module
│   ├── dto/                # Data Transfer Objects
│   ├── schemas/            # Mongoose schemas
│   ├── identities.controller.ts
│   ├── identities.service.ts
│   └── identities.module.ts
├── audit/                  # Audit logging module
│   ├── schemas/            # Audit log schema
│   ├── audit-log.service.ts
│   └── audit.module.ts
├── common/                 # Shared code
│   └── guards/            # JWT auth guard (placeholder)
├── app.module.ts          # Root module
└── main.ts                # Application entry point
```

## Status History

Each identity maintains a `statusHistory` array that tracks all status changes:

```json
{
  "statusHistory": [
    {
      "status": "PENDING",
      "actorId": "system",
      "timestamp": "2024-01-15T10:00:00Z"
    },
    {
      "status": "APPROVED_AFTER_REVIEW",
      "actorId": "user-123",
      "reason": "All documents verified",
      "timestamp": "2024-01-15T11:30:00Z",
      "rulesVersion": "v1.2.0"
    }
  ]
}
```

## Audit Logging

All status changes are automatically logged to the `audit_logs` collection with:
- `action`: Action type (e.g., "IDENTITY_STATUS_CHANGED")
- `actorId`: User/system that performed the action
- `path`: API endpoint path
- `details`: Additional context (old status, new status, reason, etc.)
- `timestamp`: When the action occurred

## Development Notes

⚠️ **This is skeleton code with TODOs**. Business logic needs to be implemented:
- CIN number validation and uniqueness checks
- Status transition rules validation
- Auto-approval/rejection business rules
- Authorization checks
- JWT token extraction from requests

## Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov
```

## Next Steps

- [ ] Implement CIN number validation
- [ ] Implement status transition rules
- [ ] Add auto-approval/rejection business logic
- [ ] Complete JWT authentication integration
- [ ] Add authorization checks
- [ ] Implement rules versioning system
- [ ] Write unit and integration tests
