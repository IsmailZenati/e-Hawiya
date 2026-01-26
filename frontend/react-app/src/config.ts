/**
 * API base URLs. Override via .env (VITE_*).
 * TODO: JWT from auth context; RBAC; rate limiting / captcha.
 */
const env =
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string> }).env) ||
  {};

export const API = {
  identity: env.VITE_IDENTITY_URL || 'http://localhost:3001',
  ocr: env.VITE_OCR_URL || 'http://localhost:8003',
  face: env.VITE_FACE_URL || 'http://localhost:8004',
  liveness: env.VITE_LIVENESS_URL || 'http://localhost:8005',
  decision: env.VITE_DECISION_URL || 'http://localhost:8000',
  auth: env.VITE_AUTH_URL || 'http://localhost:3000',
} as const;

export const ACCESS_TOKEN_KEY = 'ehawiya:accessToken';

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

