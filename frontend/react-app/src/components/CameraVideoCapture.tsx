import { useRef, useState, useCallback, useEffect } from 'react';
import { PrimaryButton, SecondaryButton } from './Buttons';

const MAX_DURATION_SEC = 10;

type CameraVideoCaptureProps = {
  id: string;
  label: string;
  instructions?: string;
  onCapture: (file: File) => void | Promise<void>;
  onCancel?: () => void;
};

export function CameraVideoCapture({
  id,
  label,
  instructions,
  onCapture,
  onCancel,
}: CameraVideoCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopCamera = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
      recorderRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setRecording(false);
    setElapsedSec(0);
    chunksRef.current = [];
    setError(null);
  }, []);

  const closeModal = useCallback(() => {
    stopCamera();
    setModalOpen(false);
    onCancel?.();
  }, [stopCamera, onCancel]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const openModal = useCallback(() => {
    setError(null);
    setElapsedSec(0);
    setModalOpen(true);
  }, []);

  // When modal opens, start camera
  useEffect(() => {
    if (!modalOpen) return;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not access camera');
          setModalOpen(false);
        }
      });
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [modalOpen, stopCamera]);

  const startRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || recording) return;
    chunksRef.current = [];
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream);
    recorderRef.current = recorder;
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = async () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setRecording(false);
      const blob = new Blob(chunksRef.current, { type: mime });
      const file = new File([blob], `liveness-${Date.now()}.webm`, { type: blob.type });
      setSubmitting(true);
      try {
        const result = onCapture(file);
        if (result && typeof (result as Promise<unknown>).then === 'function') {
          await (result as Promise<void>);
        }
      } finally {
        setSubmitting(false);
        setModalOpen(false);
        stopCamera();
      }
    };
    recorder.start(200);
    setRecording(true);
    setElapsedSec(0);
    timerRef.current = setInterval(() => {
      setElapsedSec((s) => {
        if (s >= MAX_DURATION_SEC - 1) {
          if (recorderRef.current && recorderRef.current.state === 'recording') {
            recorderRef.current.stop();
          }
          return MAX_DURATION_SEC;
        }
        return s + 1;
      });
    }, 1000);
  }, [recording, onCapture, stopCamera]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
  }, []);

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-900">{label}</label>
      {instructions && <p className="text-xs text-slate-600">{instructions}</p>}
      <PrimaryButton type="button" onClick={openModal}>
        Record liveness video
      </PrimaryButton>
      {error && (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${id}-video-title`}
          onClick={closeModal}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id={`${id}-video-title`} className="mb-2 text-sm font-semibold text-slate-900">
              Liveness check (video, max {MAX_DURATION_SEC}s)
            </h3>
            <ul className="mb-3 list-inside list-disc text-xs text-slate-700">
              <li>Look at the camera</li>
              <li>Turn your head slowly left, then right</li>
              <li>Blink once or twice</li>
              <li>Stay in frame — recording will auto-stop at {MAX_DURATION_SEC} seconds</li>
            </ul>

            <div className="relative max-h-[40vh] min-h-[200px] overflow-hidden rounded-xl bg-slate-900">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {recording && (
                <div className="absolute right-2 top-2 rounded bg-red-600 px-2 py-0.5 text-xs font-medium text-white">
                  Rec {elapsedSec}s / {MAX_DURATION_SEC}s
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
              {submitting ? (
                <p className="text-sm text-slate-600">Running liveness check…</p>
              ) : !recording ? (
                <>
                  <PrimaryButton type="button" onClick={startRecording}>
                    Start recording
                  </PrimaryButton>
                  <SecondaryButton type="button" onClick={closeModal}>
                    Cancel
                  </SecondaryButton>
                </>
              ) : (
                <PrimaryButton type="button" onClick={stopRecording}>
                  Stop & submit
                </PrimaryButton>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
