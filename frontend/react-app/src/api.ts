import axios, { AxiosError } from 'axios';
import { API, JWT_PLACEHOLDER } from './config';

const json = { 'Content-Type': 'application/json' };
const auth = { Authorization: JWT_PLACEHOLDER };

// --- Identity Service ---
export async function createIdentity(body: {
  firstName: string;
  lastName: string;
  dob: string;
  cinNumber: string;
}) {
  const { data } = await axios.post(`${API.identity}/identities`, body, { headers: { ...json, ...auth } });
  return data;
}

export async function getIdentity(id: string) {
  const { data } = await axios.get(`${API.identity}/identities/${id}`, { headers: auth });
  return data;
}

export async function updateIdentityStatus(id: string, body: { status: string; reason?: string; rulesVersion?: string }) {
  const { data } = await axios.patch(`${API.identity}/identities/${id}/status`, body, { headers: { ...json, ...auth } });
  return data;
}

// --- OCR Service ---
export async function ocrExtract(file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await axios.post(`${API.ocr}/ocr/extract`, fd, { headers: auth } as Record<string, string>);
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
  const { data } = await axios.post(`${API.face}/face/embed`, fd, { headers: auth } as Record<string, string>);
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
  const { data } = await axios.post(`${API.liveness}/liveness/verify`, fd, { headers: auth } as Record<string, string>);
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

// --- Helpers ---
export function getErrorMessage(err: unknown): string {
  if (err instanceof AxiosError && err.response?.data) {
    const d = err.response.data as { detail?: string | { msg?: string }[] };
    if (typeof d.detail === 'string') return d.detail;
    if (Array.isArray(d.detail) && d.detail[0]?.msg) return d.detail[0].msg;
  }
  return err instanceof Error ? err.message : 'Request failed';
}
