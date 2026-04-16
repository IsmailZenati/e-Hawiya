import { useRef, useState, useCallback, useEffect, type MouseEvent } from 'react';
import { PrimaryButton, SecondaryButton } from './Buttons';

type CameraCaptureProps = {
  id: string;
  label: string;
  instructions?: string;
  facingMode?: 'user' | 'environment';
  liveTitle?: string;
  previewTitle?: string;
  showFrame?: boolean;
  guidanceLines?: string[];
  onCapture: (file: File) => void | Promise<void>;
  onCancel?: () => void;
};

type ModalState = 'closed' | 'live' | 'preview';

export function CameraCapture({
  id,
  label,
  instructions,
  facingMode = 'user',
  liveTitle,
  previewTitle,
  showFrame = false,
  guidanceLines,
  onCapture,
  onCancel,
}: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const capturedFileRef = useRef<File | null>(null);
  const [modalState, setModalState] = useState<ModalState>('closed');
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const revokePreview = useCallback(() => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
  }, [previewUrl]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setError(null);
    // Do NOT clear capturedFileRef here: when we go from 'live' to 'preview', the
    // useEffect cleanup runs stopCamera() and would wipe the file we just captured.
  }, []);

  const openModal = useCallback(() => {
    setError(null);
    capturedFileRef.current = null;
    setModalState('live');
  }, []);

  const closeModal = useCallback(() => {
    revokePreview();
    stopCamera();
    capturedFileRef.current = null;
    setModalState('closed');
    onCancel?.();
  }, [revokePreview, stopCamera, onCancel]);

  // When modal opens to 'live', start the camera after the video element is in the DOM
  useEffect(() => {
    if (modalState !== 'live') return;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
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
          setModalState('closed');
        }
      });
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [modalState, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const capture = useCallback(() => {
    const video = videoRef.current;
    if (!video || !streamRef.current || video.readyState !== 4) return;
    const w = video.videoWidth;
    const h = video.videoHeight;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
        stopCamera();
        capturedFileRef.current = file;
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(file);
        });
        setModalState('preview');
      },
      'image/jpeg',
      0.92,
    );
  }, [stopCamera]);

  const confirmPhoto = useCallback(
    (e?: MouseEvent<HTMLButtonElement>) => {
      e?.preventDefault();
      e?.stopPropagation();
      const file = capturedFileRef.current;
      if (!file) {
        setModalState('closed');
        return;
      }
      setConfirming(true);
      // Close modal first so UI updates; then notify parent with the file (keeps ref valid during call)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setModalState('closed');
      capturedFileRef.current = null;
      try {
        const result = onCapture(file);
        if (result && typeof (result as Promise<unknown>).finally === 'function') {
          (result as Promise<unknown>).finally(() => setConfirming(false));
        } else {
          setConfirming(false);
        }
      } catch (err) {
        setConfirming(false);
        throw err;
      }
    },
    [onCapture],
  );

  const retake = useCallback(async () => {
    capturedFileRef.current = null;
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setModalState('live');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not access camera';
      setError(msg);
      setModalState('closed');
    }
  }, []);

  const isOpen = modalState !== 'closed';

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-900">{label}</label>
      {instructions && (
        <p className="text-xs text-slate-600">{instructions}</p>
      )}
      <PrimaryButton type="button" onClick={openModal}>
        Open camera
      </PrimaryButton>
      {error && (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      )}

      {/* Modal popup */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${id}-modal-title`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id={`${id}-modal-title`} className="mb-3 text-sm font-semibold text-slate-900">
              {modalState === 'live'
                ? (liveTitle ?? (facingMode === 'user' ? 'Position your face in the frame' : 'Position your document in the frame'))
                : (previewTitle ?? 'Review your photo')}
            </h3>

            {modalState === 'live' && (
              <>
                <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-900">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full w-full object-cover"
                  />
                  {showFrame && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="h-[78%] w-[88%] rounded-2xl border-2 border-white/80 shadow-[0_0_0_2000px_rgba(0,0,0,0.2)]" />
                    </div>
                  )}
                </div>
                {guidanceLines && guidanceLines.length > 0 && (
                  <ul className="mt-3 list-inside list-disc text-xs text-slate-700">
                    {guidanceLines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <PrimaryButton type="button" onClick={capture}>
                    Capture photo
                  </PrimaryButton>
                  <SecondaryButton type="button" onClick={closeModal}>
                    Cancel
                  </SecondaryButton>
                </div>
              </>
            )}

            {modalState === 'preview' && (
              <>
                <div className="relative max-h-[50vh] min-h-[200px] overflow-hidden rounded-xl bg-slate-100">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Captured"
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Use this photo, retake, or cancel.
                </p>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
                  <PrimaryButton
                    type="button"
                    onClick={(e) => confirmPhoto(e)}
                    disabled={confirming}
                  >
                    {confirming ? 'Confirming…' : 'Confirm'}
                  </PrimaryButton>
                  <SecondaryButton type="button" onClick={retake} disabled={confirming}>
                    Retake photo
                  </SecondaryButton>
                  <SecondaryButton type="button" onClick={closeModal} disabled={confirming}>
                    Cancel
                  </SecondaryButton>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
