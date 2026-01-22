# Environment Setup Guide

## Prerequisites Check

Before starting development, ensure you have the following installed:

### ✅ Verified Installed
- **Git**: 2.42.0+ ✅
- **Node.js**: v20.17.0+ ✅
- **Python**: 3.13.9+ ✅ (Required: 3.10+)
- **Nest CLI**: 11.0.7+ ✅
- **pip**: 25.2+ ✅

### ⚠️ Not Installed
- **MongoDB**: Not detected
  - Install MongoDB Community Edition: https://www.mongodb.com/try/download/community
  - Or use MongoDB Atlas (cloud): https://www.mongodb.com/cloud/atlas
  - Or use Docker: `docker run -d -p 27017:27017 --name mongodb mongo:latest`

## Environment Variables Setup

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Update `.env` with your actual values:
   ```env
   # MongoDB - Update with your MongoDB connection string
   MONGO_URI=mongodb://localhost:27017/digital-identity-platform
   
   # JWT Secrets - CHANGE THESE IN PRODUCTION!
   JWT_SECRET=dev-secret-key-change-in-production-min-32-chars
   JWT_REFRESH_SECRET=dev-refresh-secret-key-change-in-production-min-32-chars
   
   # Server
   PORT=3000
   NODE_ENV=development
   
   # Rate Limiting
   THROTTLE_TTL=60
   THROTTLE_LIMIT=10
   ```

## Installation Steps

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start MongoDB (if running locally):
   ```bash
   # Windows (if installed as service)
   net start MongoDB
   
   # Linux/Mac
   sudo systemctl start mongod
   # or
   mongod
   
   # Docker
   docker start mongodb
   ```

3. Start the development server:
   ```bash
   npm run start:dev
   ```

4. Verify the API Gateway is running:
   - Open: http://localhost:3000
   - Check console for: `🚀 API Gateway running on: http://localhost:3000`

## Testing the Setup

### Test Registration Endpoint
```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

### Test Login Endpoint
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

## Troubleshooting

### MongoDB Connection Error
- Ensure MongoDB is running
- Check `MONGO_URI` in `.env` is correct
- Verify MongoDB is accessible on the specified port

### Port Already in Use
- Change `PORT` in `.env` to a different port
- Or stop the process using port 3000

### Module Not Found Errors
- Run `npm install` again
- Delete `node_modules` and `package-lock.json`, then `npm install`

## Next Steps

After setup is complete, implement the TODO items in:
- `src/auth/auth.service.ts` - Authentication logic
- `src/users/users.service.ts` - User management logic
- `src/common/guards/roles.guard.ts` - Role checking logic
