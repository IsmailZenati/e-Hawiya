/**
 * JWT decoding utility
 * Note: This is client-side decoding only for extracting payload.
 * Token verification is done server-side.
 */

export interface JWTPayload {
  sub: string;
  email: string;
  roles: string[];
  iat?: number;
  exp?: number;
}

export function decodeJWT(token: string): JWTPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    const payload = parts[1];
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decoded) as JWTPayload;
  } catch (error) {
    console.error('Error decoding JWT:', error);
    return null;
  }
}

export function isTokenExpired(token: string): boolean {
  const payload = decodeJWT(token);
  if (!payload || !payload.exp) {
    return true;
  }
  // Check if token expires in less than 1 minute (buffer)
  const expirationTime = payload.exp * 1000;
  const currentTime = Date.now();
  return expirationTime < currentTime + 60000; // 1 minute buffer
}
