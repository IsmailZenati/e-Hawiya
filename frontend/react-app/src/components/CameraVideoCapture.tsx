import { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import { PrimaryButton, SecondaryButton } from './Buttons';

const MAX_DURATION_SEC = 10;
const STEP_ADVANCE_MS = 3000;

const DEFAULT_INSTRUCTION_POOL = [
  'Turn your head left',
  'Turn your head right',
  'Smile',
  'Blink twice',
  'Look up',
  'Look down',
  'Raise your hand',
] as const;

function pickRandomSequence(pool: readonly string[], min = 2, max = 3) {
  const len = Math.max(min, Math.min(max, pool.length));
  const count = Math.floor(Math.random() * (max - min + 1)) + min;
  const n = Math.max(min, Math.min(len, count));
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

type CameraVideoCaptureProps = {
  id: string;
  label: string;
  instructions?: string;
  onCapture: (file: File) => void | Promise<void>;
  onCancel?: () => void;
};

type FlowState = 'idle' | 'ready' | 'recording' | 'verifying' | 'completed' | 'failed';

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
  const [flow, setFlow] = useState<FlowState>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const instructionPool = useMemo(() => DEFAULT_INSTRUCTION_POOL as unknown as string[], []);
  const [sequence, setSequence] = useState<string[]>([]);
  const [stepIdx, setStepIdx] = useState(0);

  const stopCamera = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (stepTimerRef.current) {
      clearInterval(stepTimerRef.current);
      stepTimerRef.current = null;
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
    setElapsedSec(0);
    chunksRef.current = [];
    setError(null);
    setSequence([]);
    setStepIdx(0);
    setFlow('idle');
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
    setFlow('ready');
    const seq = pickRandomSequence(instructionPool, 2, 3);
    setSequence(seq);
    setStepIdx(0);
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
          setFlow('idle');
        }
      });
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [modalOpen, stopCamera]);

  const advanceStep = useCallback(() => {
    setStepIdx((i) => {
      const next = i + 1;
      if (next >= sequence.length) {
        // Finish sequence -> stop recording and submit
        if (recorderRef.current && recorderRef.current.state === 'recording') {
          recorderRef.current.stop();
        }
        return i;
      }
      return next;
    });
  }, [sequence.length]);

  const startRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || flow === 'recording' || flow === 'verifying') return;
    if (!sequence.length) {
      const seq = pickRandomSequence(instructionPool, 2, 3);
      setSequence(seq);
      setStepIdx(0);
    } else {
      setStepIdx(0);
    }
    setError(null);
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
      if (stepTimerRef.current) {
        clearInterval(stepTimerRef.current);
        stepTimerRef.current = null;
      }
      const blob = new Blob(chunksRef.current, { type: mime });
      const file = new File([blob], `liveness-${Date.now()}.webm`, { type: blob.type });
      setFlow('verifying');
      try {
        const result = onCapture(file);
        if (result && typeof (result as Promise<unknown>).then === 'function') {
          await (result as Promise<void>);
        }
        setFlow('completed');
      } finally {
        // Keep modal open to show "completed" / allow retry.
      }
    };
    recorder.start(200);
    setFlow('recording');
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
    stepTimerRef.current = setInterval(() => {
      advanceStep();
    }, STEP_ADVANCE_MS);
  }, [advanceStep, flow, instructionPool, onCapture, sequence.length]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
  }, []);

  const retry = useCallback(() => {
    if (flow === 'verifying') return;
    setError(null);
    setElapsedSec(0);
    chunksRef.current = [];
    const seq = pickRandomSequence(instructionPool, 2, 3);
    setSequence(seq);
    setStepIdx(0);
    setFlow('ready');
  }, [flow, instructionPool]);

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-900">{label}</label>
      {instructions && <p className="text-xs text-slate-600">{instructions}</p>}
      <PrimaryButton type="button" onClick={openModal}>
        Start liveness check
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
              Liveness check
            </h3>
            <p className="mb-2 text-xs text-slate-700">
              {flow === 'verifying'
                ? 'Verifying…'
                : flow === 'completed'
                  ? 'Liveness check completed.'
                  : 'Please follow the next instruction.'}
            </p>

            <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
                <p className="font-medium">
                  {sequence.length > 0 ? `Step ${Math.min(stepIdx + 1, sequence.length)} / ${sequence.length}` : 'Steps'}
                </p>
                <p className="font-mono text-[11px] text-slate-600">Max {MAX_DURATION_SEC}s</p>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-brand transition-all"
                  style={{
                    width:
                      sequence.length > 0
                        ? `${Math.round((Math.min(stepIdx, sequence.length - 1) / (sequence.length - 1 || 1)) * 100)}%`
                        : '0%',
                  }}
                />
              </div>
              {sequence.length > 0 && (
                <p className="mt-2 text-sm font-semibold text-slate-900">
                  {sequence[Math.min(stepIdx, sequence.length - 1)]}
                </p>
              )}
              {flow === 'recording' && (
                <p className="mt-1 text-xs text-slate-600">Tap “Next” after you perform the instruction.</p>
              )}
            </div>

            <div className="relative max-h-[40vh] min-h-[200px] overflow-hidden rounded-xl bg-slate-900">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {flow === 'recording' && (
                <div className="absolute right-2 top-2 rounded bg-red-600 px-2 py-0.5 text-xs font-medium text-white">
                  Rec {elapsedSec}s / {MAX_DURATION_SEC}s
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
              {flow === 'verifying' ? (
                <p className="text-sm text-slate-600">Verifying…</p>
              ) : flow === 'completed' ? (
                <>
                  <PrimaryButton type="button" onClick={() => { setModalOpen(false); stopCamera(); }}>
                    Done
                  </PrimaryButton>
                  <SecondaryButton type="button" onClick={retry}>
                    Retry
                  </SecondaryButton>
                </>
              ) : flow !== 'recording' ? (
                <>
                  <PrimaryButton type="button" onClick={startRecording}>
                    Start
                  </PrimaryButton>
                  <SecondaryButton type="button" onClick={retry}>
                    Randomize again
                  </SecondaryButton>
                  <SecondaryButton type="button" onClick={closeModal}>
                    Cancel
                  </SecondaryButton>
                </>
              ) : (
                <>
                  <PrimaryButton type="button" onClick={advanceStep}>
                    Next
                  </PrimaryButton>
                  <SecondaryButton type="button" onClick={stopRecording}>
                    Stop & submit
                  </SecondaryButton>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
