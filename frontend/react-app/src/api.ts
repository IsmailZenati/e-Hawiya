import axios, { AxiosError } from 'axios';
import { API, getAccessToken } from './config';

const json = { 'Content-Type': 'application/json' };

function authHeader() {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// --- Identity Service ---
export async function createIdentity(body: {
  firstName: string;
  lastName: string;
  dob: string;
  cinNumber: string;
  email: string;
  phone: string;
  mobileOperator: string;
}) {
  const { data } = await axios.post(`${API.identity}/identities`, body, {
    headers: { ...json },
  });
  return data;
}

export async function getIdentity(id: string) {
  const { data } = await axios.get(`${API.identity}/identities/${id}`, {
    headers: authHeader(),
  });
  return data;
}

export async function updateIdentityStatus(id: string, body: { status: string; reason?: string; rulesVersion?: string }) {
  const { data } = await axios.patch(`${API.identity}/identities/${id}/status`, body, {
    headers: { ...json, ...authHeader() },
  });
  return data;
}

// --- OCR Service ---
export async function ocrExtract(file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await axios.post(`${API.ocr}/ocr/extract`, fd, {
    headers: authHeader(),
  } as Record<string, string>);
  return data;
}

export async function ocrValidate(body: { firstName: string; lastName: string; dob: string; cinNumber: string }) {
  const { data } = await axios.post(`${API.ocr}/ocr/validate`, body, { headers: { ...json } });
  return data;
}

// --- Face Service ---
export async function faceEmbed(file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await axios.post(`${API.face}/face/embed`, fd, {
    headers: authHeader(),
  } as Record<string, string>);
  return data;
}

export async function faceCompare(embeddingA: number[], embeddingB: number[]) {
  const { data } = await axios.post(`${API.face}/face/compare`, { embeddingA, embeddingB }, { headers: { ...json } });
  return data;
}

// --- Liveness Service ---
export async function livenessVerify(file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await axios.post(`${API.liveness}/liveness/verify`, fd, {
    headers: authHeader(),
  } as Record<string, string>);
  return data;
}

// --- Decision Engine ---
export async function decisionEvaluate(body: {
  ocr_score: number;
  face_score?: number;
  liveness_score?: number;
  metadata?: Record<string, unknown>;
}) {
  const { data } = await axios.post(`${API.decision}/evaluate`, body, { headers: { ...json } });
  return data;
}

// --- Auth (API Gateway) ---
export async function register(body: { email: string; password: string; googleToken?: string }) {
  const { data } = await axios.post(`${API.auth}/auth/register`, body, {
    headers: { ...json },
  });
  return data as { accessToken: string; refreshToken: string };
}

// --- OTP (API Gateway) ---
export async function sendOtp(phone: string) {
  const { data } = await axios.post(
    `${API.auth}/otp/send`,
    { phone },
    { headers: { ...json } },
  );
  return data as { success: boolean; message: string };
}

export async function verifyOtp(phone: string, code: string) {
  const { data } = await axios.post(
    `${API.auth}/otp/verify`,
    { phone, code },
    { headers: { ...json } },
  );
  return data as { success: boolean; message: string };
}

export async function login(body: { email: string; password: string }) {
  const { data } = await axios.post(`${API.auth}/auth/login`, body, {
    headers: { ...json },
  });
  return data as { accessToken: string; refreshToken: string };
}

// --- Users (API Gateway - Admin only) ---
export async function getUsers() {
  const { data } = await axios.get(`${API.auth}/users`, {
    headers: authHeader(),
  });
  return data;
}

export async function getUser(id: string) {
  const { data } = await axios.get(`${API.auth}/users/${id}`, {
    headers: authHeader(),
  });
  return data;
}

export async function updateUserRoles(id: string, roles: string[]) {
  const { data } = await axios.patch(
    `${API.auth}/users/${id}/roles`,
    { roles },
    {
      headers: { ...json, ...authHeader() },
    },
  );
  return data;
}

export async function updateUserStatus(id: string, isActive: boolean) {
  const { data } = await axios.patch(
    `${API.auth}/users/${id}/status`,
    { isActive },
    {
      headers: { ...json, ...authHeader() },
    },
  );
  return data;
}

// --- Helpers ---
export function getErrorMessage(err: unknown): string {
  if (err instanceof AxiosError) {
    // Network error (backend not running)
    if (!err.response) {
      return 'Network error: Make sure the API Gateway is running on http://localhost:3000';
    }
    // Backend returned an error
    if (err.response.data) {
      const d = err.response.data as { detail?: string | { msg?: string }[]; message?: string };
      if (typeof d.detail === 'string') return d.detail;
      if (typeof d.message === 'string') return d.message;
      if (Array.isArray(d.detail) && d.detail[0]?.msg) return d.detail[0].msg;
    }
    return `Server error: ${err.response.status} ${err.response.statusText}`;
  }
  return err instanceof Error ? err.message : 'Request failed';
}
