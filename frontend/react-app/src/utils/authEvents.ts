export type AuthExpiredHandler = () => void;

let handler: AuthExpiredHandler | null = null;

export function setAuthExpiredHandler(next: AuthExpiredHandler | null) {
  handler = next;
}

export function emitAuthExpired() {
  try {
    handler?.();
  } catch {
    // ignore
  }
}

