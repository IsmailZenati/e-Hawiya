import axios, { AxiosError } from 'axios';
import { API, getAccessToken } from './config';
import { emitAuthExpired } from './utils/authEvents';

const json = { 'Content-Type': 'application/json' };

function authHeader() {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Global auth failure handler: auto-logout on expired/invalid tokens (401).
axios.interceptors.response.use(
  (res) => res,
  (err) => {
    try {
      const status = (err as any)?.response?.status;
      if (status === 401) {
        emitAuthExpired();
      }
    } catch {
      // ignore
    }
    return Promise.reject(err);
  },
);

// --- Identity Service ---
export async function createIdentity(body: {
  firstName?: string;
  lastName?: string;
  dob: string;
  cinNumber: string;
  email: string;
  phone?: string;
}) {
  const { data } = await axios.post(`${API.identity}/identities`, body, {
    headers: { ...json },
  });
  return data;
}

export async function cinRegistryCheck(cinNumber: string) {
  const { data } = await axios.get(`${API.identity}/cin-registry/${cinNumber}`, { headers: { ...json } });
  return data as { exists: boolean; passed: boolean };
}

export async function getIdentity(id: string) {
  const { data } = await axios.get(`${API.identity}/identities/${id}`, {
    headers: authHeader(),
  });
  return data;
}

export async function getIdentityArtifact(
  identityId: string,
  kind: 'cin-front' | 'cin-back' | 'passport' | 'selfie' | 'liveness-video',
) {
  const url = `${String(API.identity).replace(/\/$/, '')}/identities/${identityId}/artifacts/${kind}`;
  const { data } = await axios.get(url, {
    headers: authHeader(),
    responseType: 'blob',
  });
  return data as Blob;
}

export async function findIdentityByCin(cinNumber: string) {
  const { data } = await axios.get(`${API.identity}/identities/by-cin/${cinNumber}`, {
    headers: { ...json },
  });
  return data;
}

export async function updateIdentityContact(
  id: string,
  body: { email?: string; phone?: string },
) {
  const { data } = await axios.patch(`${API.identity}/identities/${id}/contact`, body, {
    headers: { ...json },
  });
  return data;
}

export async function listIdentities(params?: {
  status?: string;
  email?: string;
  cinNumber?: string;
  deletionPending?: boolean;
  limit?: number;
  skip?: number;
}) {
  const { data } = await axios.get(`${API.identity}/identities`, {
    headers: authHeader(),
    params: {
      ...params,
      deletionPending: params?.deletionPending ? 'true' : undefined,
    },
  });
  return data as any[];
}

export async function approveDeletionRequest(identityId: string) {
  const { data } = await axios.post(
    `${API.identity}/identities/${identityId}/deletion-request/approve`,
    {},
    { headers: { ...json, ...authHeader() } },
  );
  return data as { success: boolean; message: string };
}

export async function denyDeletionRequest(identityId: string) {
  const { data } = await axios.post(
    `${API.identity}/identities/${identityId}/deletion-request/deny`,
    {},
    { headers: { ...json, ...authHeader() } },
  );
  return data as { success: boolean; message: string };
}

export async function getIdentityKpis(days = 7) {
  const { data } = await axios.get(`${API.identity}/identities/kpis/summary`, {
    headers: authHeader(),
    params: { days },
  });
  return data as {
    generatedAt: string;
    windowDays: number;
    totals: { all: number; activeQueue: number };
    statusCounts: Record<string, number>;
    decisionCounts: Record<string, number>;
    riskSummary: { legit: number; suspicious: number; pending: number; rejected: number; needsReview: number };
    averages: { ocr: number | null; face: number | null; liveness: number | null };
    recent: { createdLastWindow: number; reviewedLastWindow: number };
  };
}

export async function listAuditLogs(params?: {
  actorId?: string;
  action?: string;
  identityId?: string;
  startDate?: string;
  endDate?: string;
}) {
  const { data } = await axios.get(`${API.identity}/audit-logs`, {
    headers: authHeader(),
    params,
  });
  return data as any[];
}

export async function updateIdentityStatus(id: string, body: { status: string; reason?: string; rulesVersion?: string }) {
  const { data } = await axios.patch(`${API.identity}/identities/${id}/status`, body, {
    headers: { ...json, ...authHeader() },
  });
  return data;
}

export async function deleteIdentity(id: string) {
  await axios.delete(`${API.identity}/identities/${id}`, {
    headers: { ...json, ...authHeader() },
  });
}

export async function updateIdentityProgress(id: string, lastStep: number) {
  await axios.patch(`${API.identity}/identities/${id}/progress`, { lastStep }, { headers: { ...json } });
}

export async function updateIdentityOcr(id: string, data: { firstName?: string; lastName?: string }) {
  await axios.patch(`${API.identity}/identities/${id}/ocr`, data, { headers: { ...json } });
}

export async function uploadIdentityArtifact(
  identityId: string,
  kind: 'cin-front' | 'cin-back' | 'passport' | 'selfie' | 'liveness-video',
  file: File,
) {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await axios.post(`${API.identity}/identities/${identityId}/artifacts/${kind}`, fd, {
    headers: authHeader(),
  });
  return data;
}

export async function faceMatch(identityId: string) {
  const { data } = await axios.post(
    `${API.identity}/identities/${identityId}/face-match`,
    {},
    { headers: { ...json, ...authHeader() } },
  );
  return data as { ok: boolean; matchPercent?: number; passed?: boolean; message?: string; recapture?: 'cin-front' | 'selfie' };
}

export async function updateIdentityEvaluation(
  identityId: string,
  body: {
    ocrScore?: number;
    faceScore?: number;
    livenessScore?: number;
    decision?: string;
    verificationFlags?: Record<string, unknown>;
  },
) {
  const { data } = await axios.patch(`${API.identity}/identities/${identityId}/evaluation`, body, {
    headers: { ...json, ...authHeader() },
  });
  return data;
}

// --- OCR Service ---
export async function ocrExtract(file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await axios.post(`${API.ocr}/ocr/extract`, fd);
  return data;
}

export async function ocrValidate(body: { firstName: string; lastName: string; dob: string; cinNumber: string }) {
  const { data } = await axios.post(`${API.ocr}/ocr/validate`, body, { headers: { ...json } });
  return data;
}

// --- Face Service ---
export async function faceEmbed(file: File) {
  const url = `${API.face}/face/embed`;
  if (!file || !(file instanceof File)) {
    throw new Error('Invalid file for face embed');
  }
  const fd = new FormData();
  fd.append('file', file);
  try {
    const { data } = await axios.post(url, fd, { timeout: 20000 });
    return data;
  } catch (e) {
    throw e;
  }
}

export async function faceCompare(embeddingA: number[], embeddingB: number[]) {
  const { data } = await axios.post(`${API.face}/face/compare`, { embeddingA, embeddingB }, { headers: { ...json } });
  return data;
}

// --- Liveness Service ---
export async function livenessVerify(file: File) {
  const url = `${API.liveness}/liveness/verify`;
  const fd = new FormData();
  fd.append('file', file);
  try {
    const { data } = await axios.post(url, fd, {
      headers: authHeader(),
      timeout: 30000,
    });
    return data as { passed: boolean; message?: string; liveness_score?: number; metadata?: unknown };
  } catch (e) {
    throw e;
  }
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

// --- Auth / OTP (API Gateway) ---
export async function register(body: { email: string; password: string; googleToken?: string }) {
  const { data } = await axios.post(`${API.auth}/auth/register`, body, {
    headers: { ...json },
  });
  return data as { accessToken: string; refreshToken: string };
}

export async function followUpRegister(body: { cinNumber: string; phone: string }) {
  const { data } = await axios.post(`${API.auth}/auth/followup/register`, body, { headers: { ...json } });
  return data as { accessToken: string; refreshToken: string; digitalIdentifier: string };
}

export async function followUpLogin(body: { cinNumber: string; phone: string; code: string }) {
  const { data } = await axios.post(`${API.auth}/auth/followup/login`, body, { headers: { ...json } });
  return data as { accessToken: string; refreshToken: string };
}

export async function issueOfficialPin() {
  const { data } = await axios.post(`${API.auth}/auth/official/issue-pin`, {}, { headers: authHeader() });
  return data as { digitalIdentifier: string; pin: string };
}

export async function officialLogin(body: { digitalIdentifier: string; pin: string }) {
  const { data } = await axios.post(`${API.auth}/auth/official/login`, body, { headers: { ...json } });
  return data as { accessToken: string; refreshToken: string };
}

export async function forgotOfficialPin(email: string) {
  const { data } = await axios.post(
    `${API.auth}/auth/official/forgot-pin`,
    { email: email.trim().toLowerCase() },
    { headers: { ...json } },
  );
  return data as { success: boolean; message: string };
}

export async function getAuthProfile() {
  const { data } = await axios.get(`${API.auth}/auth/me`, { headers: authHeader() });
  return data as {
    id: string;
    email: string;
    roles: string[];
    cinNumber?: string | null;
    digitalIdentifier?: string | null;
    hasOfficialPin: boolean;
    applicantEmail?: string | null;
  };
}

export async function getAccountSummary() {
  const { data } = await axios.get(`${API.auth}/auth/account/summary`, { headers: authHeader() });
  return data as {
    id: string;
    email: string;
    roles: string[];
    cinNumber?: string | null;
    digitalIdentifier?: string | null;
    hasOfficialPin: boolean;
    applicantEmail?: string | null;
    hasIdentity: boolean;
    identityId: string | null;
    identityStatus: string | null;
    blocksVerification: boolean;
    deletionRequestPending: boolean;
    identity?: {
      firstName?: string;
      lastName?: string;
      dob?: string;
      cinNumber?: string;
      email?: string;
      decision?: string;
    };
  };
}

export async function submitAccountDeletionRequest(body: { reasonPreset: string; message?: string }) {
  const { data } = await axios.post(`${API.auth}/auth/account/deletion-request`, body, {
    headers: { ...json, ...authHeader() },
  });
  return data as { success: boolean; message: string };
}

export async function requestPinChangeOtp() {
  const { data } = await axios.post(`${API.auth}/auth/official/pin-change/request-otp`, {}, {
    headers: { ...json, ...authHeader() },
  });
  return data as { success: boolean; message: string; expiresIn?: number };
}

export async function changeOfficialPin(body: { code: string; newPin: string }) {
  const { data } = await axios.post(`${API.auth}/auth/official/pin-change/confirm`, body, {
    headers: { ...json, ...authHeader() },
  });
  return data as { success: boolean; message: string };
}

/** Sends a random 6-digit code to the user's email (via identity-service SMTP). */
export async function sendOtp(phone: string, email?: string, cinNumber?: string) {
  const body: { phone: string; email?: string; cinNumber?: string } = { phone };
  if (email?.trim()) body.email = email.trim().toLowerCase();
  if (cinNumber?.trim()) body.cinNumber = cinNumber.trim();
  const { data } = await axios.post(`${API.auth}/otp/send`, body, { headers: { ...json } });
  return data as { success: boolean; message: string; expiresIn?: number };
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
export async function getOfficialCredentialsByCin(cinNumber: string) {
  const { data } = await axios.get(`${API.auth}/users/official/by-cin/${encodeURIComponent(cinNumber)}`, {
    headers: authHeader(),
  });
  return data as {
    cinNumber: string;
    digitalIdentifier: string | null;
    hasOfficialPin: boolean;
    pinLastIssued: string | null;
  };
}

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

export async function deleteUser(id: string) {
  await axios.delete(`${API.auth}/users/${id}`, {
    headers: authHeader(),
  });
}

// --- Helpers ---
export function getErrorMessage(err: unknown): string {
  if (err instanceof AxiosError) {
    // Network error (backend not running)
    if (!err.response) {
      const url = err.config?.url || '';
      if (url.includes('8003')) {
        return `Network error: OCR service is unreachable (${API.ocr})`;
      }
      if (url.includes('8004')) {
        return `Network error: Face service is unreachable (${API.face})`;
      }
      if (url.includes('8005')) {
        return `Network error: Liveness service is unreachable (${API.liveness})`;
      }
      if (url.includes('8000')) {
        return `Network error: Decision Engine is unreachable (${API.decision})`;
      }
      if (url.includes('3001')) {
        return `Network error: Identity service is unreachable (${API.identity})`;
      }
      return `Network error: API Gateway is unreachable (${API.auth})`;
    }
    // Backend returned an error
    if (err.response.data) {
      const d = err.response.data as {
        detail?: string | { msg?: string }[];
        message?: string | string[];
      };
      if (typeof d.detail === 'string') return d.detail;
      if (typeof d.message === 'string') return d.message;
      if (Array.isArray(d.message) && d.message[0]) return String(d.message[0]);
      if (Array.isArray(d.detail) && d.detail[0]?.msg) return d.detail[0].msg;
    }
    return `Server error: ${err.response.status} ${err.response.statusText}`;
  }
  return err instanceof Error ? err.message : 'Request failed';
}
