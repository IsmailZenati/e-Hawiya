# API Gateway - Sprint 1

NestJS API Gateway with JWT authentication, RBAC, and audit logging.

## Features

- ✅ JWT Authentication with access tokens and refresh token rotation
- ✅ Role-Based Access Control (RBAC) with roles: admin, operator, auditor, user
- ✅ Global audit interceptor for request logging
- ✅ OWASP security guards (Helmet, Rate Limiting)
- ✅ MongoDB integration with Mongoose
- ✅ Input validation with class-validator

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
   JWT_SECRET=your-super-secret-jwt-key-change-in-production
   JWT_REFRESH_SECRET=your-super-secret-refresh-token-key-change-in-production
   PORT=3000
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

### Authentication

- `POST /auth/register` - Register a new user
  ```json
  {
    "email": "user@example.com",
    "password": "password123"
  }
  ```

- `POST /auth/login` - Login and get tokens
  ```json
  {
    "email": "user@example.com",
    "password": "password123"
  }
  ```

- `POST /auth/refresh` - Refresh access token
  ```json
  {
    "refreshToken": "your-refresh-token"
  }
  ```

## Project Structure

```
src/
├── auth/                 # Authentication module
│   ├── dto/             # Data Transfer Objects
│   ├── strategies/      # Passport strategies
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   └── auth.module.ts
├── users/               # Users module
│   ├── schemas/         # Mongoose schemas
│   ├── users.service.ts
│   └── users.module.ts
├── common/              # Shared code
│   ├── decorators/     # Custom decorators (@Roles)
│   ├── guards/         # Guards (JWT, Roles)
│   ├── interceptors/   # Audit interceptor
│   ├── middleware/     # Rate limiter middleware
│   └── schemas/        # Audit log schema
├── app.module.ts       # Root module
└── main.ts            # Application entry point
```

## Security Features

### OWASP Guards

1. **Helmet** - Sets various HTTP headers for security
2. **Rate Limiting** - Prevents abuse with throttling (configurable via THROTTLE_TTL and THROTTLE_LIMIT)

### RBAC

Use the `@Roles()` decorator to protect routes:

```typescript
import { Roles } from './common/decorators/roles.decorator';
import { UserRole } from './users/schemas/user.schema';

@Get('admin-only')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
getAdminData() {
  // Only admins can access this
}
```

### Audit Logging

All requests are automatically logged to the `audit_logs` collection with:
- Request path
- HTTP method
- User ID (if authenticated)
- Timestamp

## Development Notes

⚠️ **This is skeleton code with TODOs**. Business logic needs to be implemented:
- Password hashing in auth service
- Token generation and validation
- User creation and lookup
- Role checking logic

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

- [ ] Implement password hashing with bcrypt
- [ ] Complete JWT token generation and validation
- [ ] Implement refresh token rotation
- [ ] Add user creation and validation logic
- [ ] Complete role-based access control
- [ ] Add error handling and logging
- [ ] Write unit and integration tests
