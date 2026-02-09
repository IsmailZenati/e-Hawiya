# Google Sign-In Setup Guide

## Quick Fix: Add Google Client ID

To enable Google Sign-In, you need to:

### Step 1: Get a Google Client ID

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing)
3. Navigate to **APIs & Services** → **Credentials**
4. Click **Create Credentials** → **OAuth client ID**
5. Choose **Web application**
6. Add authorized JavaScript origins:
   - `http://localhost:5173` (for local development)
   - Your production URL (when deploying)
7. Copy the **Client ID** (looks like: `123456789-abc.apps.googleusercontent.com`)

### Step 2: Add to Environment File

Create a file `.env.local` in `frontend/react-app/` (or add to existing `.env.local`):

```env
VITE_GOOGLE_CLIENT_ID=your-client-id-here.apps.googleusercontent.com
```

**Important:** 
- The file must be named `.env.local` (not `.env`)
- Vite requires the `VITE_` prefix for environment variables
- Restart your dev server after adding the variable

### Step 3: Restart Dev Server

```bash
# Stop the current dev server (Ctrl+C)
# Then restart:
cd frontend/react-app
npm run dev
```

### Step 4: Also Add to Backend

Add the same Client ID to `backend/api-gateway/.env`:

```env
GOOGLE_CLIENT_ID=your-client-id-here.apps.googleusercontent.com
```

This is required for backend token verification.

## Testing

After setup:
1. Go to `/signup` page
2. Click "Sign up with Google"
3. Google popup should appear
4. Select your Gmail account
5. Email should pre-fill in the form

## Troubleshooting

- **"Google Sign-In is not configured"**: Check that `.env.local` exists and has `VITE_GOOGLE_CLIENT_ID`
- **"Popup blocked"**: Check browser popup settings
- **"Invalid client"**: Verify the Client ID is correct and origins are configured in Google Console

## Note for Development

If you don't want to set up Google Sign-In right now, you can still sign up manually by entering a Gmail address directly in the form.
