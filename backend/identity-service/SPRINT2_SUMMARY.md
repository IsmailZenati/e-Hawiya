# Sprint 2 - Identity Service Summary

## ✅ Completed Components

### 1. Identity Schema (`src/identities/schemas/identity.schema.ts`)
- ✅ Mongoose Identity schema with:
  - `firstName` (required)
  - `lastName` (required)
  - `dob` (Date, required)
  - `cinNumber` (unique, required, 8 digits)
  - `status` (enum: PENDING, AUTO_APPROVED, AUTO_REJECTED, MANUAL_REVIEW, APPROVED_AFTER_REVIEW, REJECTED_AFTER_REVIEW)
  - `statusHistory` (array of status change entries)

### 2. Status History Tracking
- ✅ Each status change is appended to `statusHistory` array
- ✅ Tracks: status, actorId, reason, timestamp, rulesVersion
- ✅ Immutable history (append-only)

### 3. REST Endpoints (`src/identities/identities.controller.ts`)
- ✅ `POST /identities` - Create new identity
- ✅ `GET /identities/:id` - Get identity by ID
- ✅ `PATCH /identities/:id/status` - Update identity status (appends to history)

### 4. Audit Logging (`src/audit/`)
- ✅ AuditLog schema with: action, actorId, path, details, timestamp
- ✅ Automatic audit logging on status changes
- ✅ AuditLogService for logging operations
- ✅ Logs written to `audit_logs` MongoDB collection

### 5. DTOs (Data Transfer Objects)
- ✅ `CreateIdentityDto` - Validation for identity creation
- ✅ `UpdateStatusDto` - Validation for status updates

### 6. Configuration
- ✅ `.env.example` with MONGO_URI and PORT
- ✅ ConfigModule setup
- ✅ MongoDB connection via MongooseModule
- ✅ Global validation pipe

## 📋 Project Structure

```
backend/identity-service/
├── src/
│   ├── identities/              # Identity module
│   │   ├── dto/               # CreateIdentityDto, UpdateStatusDto
│   │   ├── schemas/           # Identity schema
│   │   ├── identities.controller.ts
│   │   ├── identities.service.ts
│   │   └── identities.module.ts
│   ├── audit/                 # Audit logging module
│   │   ├── schemas/           # AuditLog schema
│   │   ├── audit-log.service.ts
│   │   └── audit.module.ts
│   ├── common/                # Shared code
│   │   └── guards/           # JwtAuthGuard (placeholder)
│   ├── app.module.ts         # Root module
│   └── main.ts               # Bootstrap
├── .env.example               # Environment variables template
├── .gitignore                 # Git ignore rules
├── README.md                  # Project documentation
└── package.json              # Dependencies
```

## 📋 TODO Items (Skeleton Code)

All business logic is marked with `// TODO:` comments:

### Identities Service (`src/identities/identities.service.ts`)
- [ ] Validate CIN number uniqueness
- [ ] Validate date of birth (age requirements, format)
- [ ] Apply initial status rules (AUTO_APPROVED, AUTO_REJECTED, or PENDING)
- [ ] Validate status transition rules
- [ ] Check if actor has permission to change status
- [ ] Validate business rules based on rulesVersion

### Identities Controller (`src/identities/identities.controller.ts`)
- [ ] Extract actorId from JWT token
- [ ] Add proper JWT guard implementation

### JWT Auth Guard (`src/common/guards/jwt-auth.guard.ts`)
- [ ] Extract and validate JWT token from request headers
- [ ] Verify token signature and expiration
- [ ] Attach user info to request object

## 🚀 Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment:**
   ```bash
   cp .env.example .env
   # Edit .env with your MongoDB URI
   ```

3. **Start MongoDB** (if running locally)

4. **Run the application:**
   ```bash
   npm run start:dev
   ```

## 🧪 Testing with cURL

### Create Identity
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

### Get Identity
```bash
curl http://localhost:3001/identities/{identityId}
```

### Update Status
```bash
curl -X PATCH http://localhost:3001/identities/{identityId}/status \
  -H "Content-Type: application/json" \
  -d '{
    "status": "APPROVED_AFTER_REVIEW",
    "reason": "All documents verified",
    "rulesVersion": "v1.2.0"
  }'
```

## 📝 Next Steps

1. Implement CIN number validation and uniqueness checks
2. Implement status transition rules validation
3. Add auto-approval/rejection business logic
4. Complete JWT authentication integration
5. Add authorization checks
6. Implement rules versioning system
7. Write unit and integration tests

## 🔒 Security Notes

- JWT Auth Guard is currently a placeholder (allows all requests)
- TODO: Integrate with API Gateway's JWT validation
- TODO: Add role-based authorization for status changes
- TODO: Validate actor permissions before status updates
