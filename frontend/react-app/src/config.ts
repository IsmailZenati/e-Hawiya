/**
 * API base URLs. Override via .env (VITE_*).
 * TODO: JWT from auth context; RBAC; rate limiting / captcha.
 */
const env = import.meta.env || {};

// Face and liveness go through the gateway so we get one origin and logs in the gateway + AI services.
const authBase = env.VITE_AUTH_URL || 'http://localhost:3000';
const authBaseClean = authBase.replace(/\/$/, '');
export const API = {
  identity: env.VITE_IDENTITY_URL || 'http://localhost:3001',
  ocr: env.VITE_OCR_URL || 'http://localhost:8003',
  face: env.VITE_FACE_URL || `${authBaseClean}/api/face`,
  liveness: env.VITE_LIVENESS_URL || `${authBaseClean}/api/liveness`,
  decision: env.VITE_DECISION_URL || 'http://localhost:8000',
  auth: authBase,
} as const;

export const ACCESS_TOKEN_KEY = 'ehawiya:accessToken';

// Google OAuth Client ID (optional - set via .env)
// Vite exposes env vars via import.meta.env
export const GOOGLE_CLIENT_ID = (env.VITE_GOOGLE_CLIENT_ID as string) || '';

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

