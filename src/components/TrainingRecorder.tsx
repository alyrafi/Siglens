import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Circle,
  Hand,
  RotateCcw,
  Square,
  SwitchCamera,
} from 'lucide-react';
import {
  HAND_CONNECTIONS,
  createSeededRng,
  extractMotionSignature,
  extractNormalizedVector,
  generateSyntheticHandLandmarks,
  type HandPoint3D,
  type MotionPoint2D,
  type MotionSignature,
} from '../lib/bisindoEngine';
import {
  computeCoverDrawRect,
  openCameraStream,
  projectVideoPointToCanvas,
  syncCanvasBufferToDisplaySize,
  type CameraFacingMode,
  type CoverDrawRect,
} from '../lib/cameraStream';

export const RECORDING_TARGET_FRAMES = 30;

export interface RecordedGesturePayload {
  frames: number[][]; // Exactly 30 recorded 63D normalized hand vectors
  hands: 1 | 2;
  motionSignature: MotionSignature;
  captureMode: 'webcam' | 'manual_canvas';
  previewLandmarks: HandPoint3D[][];
  previewTrail: MotionPoint2D[];
  recordedAt: number;
}

interface TrainingRecorderProps {
  recordedSummary: {
    frameCount: number;
    hands: 1 | 2;
    pathLength: number;
    captureMode: 'webcam' | 'manual_canvas';
  } | null;
  onRecordingComplete: (payload: RecordedGesturePayload) => void;
  onClearRecording: () => void;
}

function drawRecorderSkeleton(
  ctx: CanvasRenderingContext2D,
  handsList: HandPoint3D[][],
  rect: CoverDrawRect,
  mirrored: boolean,
  isRecording: boolean
) {
  for (const landmarks of handsList) {
    ctx.strokeStyle = isRecording ? 'rgba(244, 63, 94, 0.92)' : 'rgba(6, 182, 212, 0.92)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [aIdx, bIdx] of HAND_CONNECTIONS) {
      const a = landmarks[aIdx];
      const b = landmarks[bIdx];
      if (!a || !b) continue;
      const pa = projectVideoPointToCanvas(a.x, a.y, rect, mirrored);
      const pb = projectVideoPointToCanvas(b.x, b.y, rect, mirrored);
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
    }
    ctx.stroke();

    for (let i = 0; i < landmarks.length; i++) {
      const pt = landmarks[i];
      const p = projectVideoPointToCanvas(pt.x, pt.y, rect, mirrored);
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isTip ? 4.2 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? '#F8FAFC' : isRecording ? '#FB7185' : '#06B6D4';
      ctx.fill();
    }
  }
}

function drawRecorderTrail(
  ctx: CanvasRenderingContext2D,
  trail: MotionPoint2D[],
  rect: CoverDrawRect,
  mirrored: boolean,
  isRecording: boolean
) {
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < trail.length; i++) {
    const alpha = (i / trail.length) * 0.85;
    const p0 = projectVideoPointToCanvas(trail[i - 1].x, trail[i - 1].y, rect, mirrored);
    const p1 = projectVideoPointToCanvas(trail[i].x, trail[i].y, rect, mirrored);
    ctx.strokeStyle = isRecording
      ? `rgba(244, 63, 94, ${alpha.toFixed(2)})`
      : `rgba(34, 211, 238, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 2 + (i / trail.length) * 2.2;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function TrainingRecorder({
  recordedSummary,
  onRecordingComplete,
  onClearRecording,
}: TrainingRecorderProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [captureMode, setCaptureMode] = useState<'webcam' | 'manual_canvas'>('webcam');
  const [cameraOn, setCameraOn] = useState(false);
  // Default to front camera ('user') because the user records themselves; 1-tap toggle for rear ('environment')
  const [facingMode, setFacingMode] = useState<CameraFacingMode>('user');
  const [actualFacingMode, setActualFacingMode] = useState<CameraFacingMode>('user');
  const [webcamLoading, setWebcamLoading] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [handDetectedCount, setHandDetectedCount] = useState<number>(0);

  const [countdown, setCountdown] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [capturedCount, setCapturedCount] = useState(0);

  const isRecordingRef = useRef(false);
  const onCompleteRef = useRef(onRecordingComplete);
  onCompleteRef.current = onRecordingComplete;

  const recordedVectorsRef = useRef<number[][]>([]);
  const recordedTrailRef = useRef<MotionPoint2D[]>([]);
  const recordedHandsRef = useRef<1 | 2>(1);
  const midLandmarksRef = useRef<HandPoint3D[][]>([]);
  const lastCaptureTimeRef = useRef<number>(0);
  const countdownTimerRef = useRef<number | null>(null);

  // Manual fallback pointer state (only used when user explicitly switches to manual canvas without camera)
  const pointerPosRef = useRef<MotionPoint2D | null>(null);
  const pointerActiveRef = useRef(false);

  const clearCountdown = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(null);
  }, []);

  const finishRecording = useCallback((mode: 'webcam' | 'manual_canvas') => {
    isRecordingRef.current = false;
    setIsRecording(false);

    const frames = [...recordedVectorsRef.current];
    const trail = [...recordedTrailRef.current];
    const hands = recordedHandsRef.current;
    const previewLandmarks = midLandmarksRef.current;

    if (frames.length === 0) return;

    const motionSignature = extractMotionSignature(trail, hands);
    onCompleteRef.current({
      frames,
      hands,
      motionSignature,
      captureMode: mode,
      previewLandmarks,
      previewTrail: trail,
      recordedAt: Date.now(),
    });
  }, []);

  const beginFrameCapture = useCallback(() => {
    onClearRecording();
    recordedVectorsRef.current = [];
    recordedTrailRef.current = [];
    recordedHandsRef.current = 1;
    midLandmarksRef.current = [];
    lastCaptureTimeRef.current = 0;
    setCapturedCount(0);
    isRecordingRef.current = true;
    setIsRecording(true);
  }, [onClearRecording]);

  const handleStartRecording = () => {
    if (isRecordingRef.current || countdown !== null) return;
    if (captureMode === 'webcam' && !cameraOn) {
      setWebcamError('Aktifkan kamera terlebih dahulu sebelum merekam gerakan 30 frame.');
      return;
    }
    setWebcamError(null);

    if (captureMode === 'manual_canvas') {
      beginFrameCapture();
      return;
    }

    // 3-second readiness countdown so user can get into position before 30-frame self-recording starts
    let remaining = 3;
    setCountdown(remaining);
    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearCountdown();
        beginFrameCapture();
      } else {
        setCountdown(remaining);
      }
    }, 850);
  };

  const handleCancelRecording = () => {
    clearCountdown();
    isRecordingRef.current = false;
    setIsRecording(false);
    setCapturedCount(0);
    recordedVectorsRef.current = [];
    recordedTrailRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearCountdown();
    };
  }, [clearCountdown]);

  // Live Webcam + MediaPipe HandLandmarker 30-Frame Self-Recording Loop
  useEffect(() => {
    if (captureMode !== 'webcam' || !cameraOn) {
      setHandDetectedCount(0);
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let animId = 0;
    let detector: {
      detectForVideo: (
        video: HTMLVideoElement,
        timestampMs: number
      ) => { landmarks?: HandPoint3D[][] };
      close: () => void;
    } | null = null;

    const liveTrail: MotionPoint2D[] = [];

    async function bootWebcamRecorder() {
      try {
        setWebcamError(null);
        setWebcamLoading(true);

        const opened = await openCameraStream(facingMode, 1280);
        stream = opened.stream;
        setActualFacingMode(opened.actualFacingMode);
        const shouldMirror = opened.actualFacingMode === 'user';

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const vision = await import('@mediapipe/tasks-vision');
        const filesetResolver = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        const landmarker = await vision.HandLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        });

        if (cancelled) {
          landmarker.close();
          return;
        }

        detector = landmarker;
        setWebcamLoading(false);

        const processFrame = (now: number) => {
          if (cancelled) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (!v || !c || v.readyState < 2 || !detector) {
            animId = window.requestAnimationFrame(processFrame);
            return;
          }

          syncCanvasBufferToDisplaySize(c);
          const ctx = c.getContext('2d');
          if (!ctx) return;

          const res = detector.detectForVideo(v, performance.now());
          const videoW = v.videoWidth || c.width;
          const videoH = v.videoHeight || c.height;
          const coverRect = computeCoverDrawRect(videoW, videoH, c.width, c.height);

          // Transparent overlay only; native DOM <video object-cover> handles distortion-free camera rendering
          ctx.clearRect(0, 0, c.width, c.height);

          const detected = res.landmarks ?? [];
          setHandDetectedCount(detected.length);

          if (detected.length > 0) {
            const palm = detected[0][9];
            liveTrail.push({ x: palm.x, y: palm.y });
            if (liveTrail.length > 30) liveTrail.shift();

            const handCount: 1 | 2 = detected.length >= 2 ? 2 : 1;
            drawRecorderTrail(ctx, liveTrail, coverRect, shouldMirror, isRecordingRef.current);
            drawRecorderSkeleton(ctx, detected, coverRect, shouldMirror, isRecordingRef.current);

            // Capture 30 distinct frames (~65ms interval -> ~2 seconds of natural gesture movement)
            if (isRecordingRef.current && now - lastCaptureTimeRef.current >= 65) {
              lastCaptureTimeRef.current = now;
              const vec = extractNormalizedVector(detected[0]);
              recordedVectorsRef.current.push(vec);
              recordedTrailRef.current.push({ x: palm.x, y: palm.y });
              if (handCount === 2) recordedHandsRef.current = 2;

              const count = recordedVectorsRef.current.length;
              if (count === Math.floor(RECORDING_TARGET_FRAMES / 2) || midLandmarksRef.current.length === 0) {
                midLandmarksRef.current = detected.map((hand) =>
                  hand.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z }))
                );
              }
              setCapturedCount(count);

              if (count >= RECORDING_TARGET_FRAMES) {
                finishRecording('webcam');
              }
            }
          } else if (!isRecordingRef.current) {
            liveTrail.length = 0;
          }

          animId = window.requestAnimationFrame(processFrame);
        };

        animId = window.requestAnimationFrame(processFrame);
      } catch (err) {
        if (!cancelled) {
          setWebcamLoading(false);
          setCameraOn(false);
          setWebcamError(
            err instanceof Error
              ? err.message
              : 'Kamera tidak dapat diakses. Periksa izin kamera atau gunakan Kanvas Manual.'
          );
        }
      }
    }

    void bootWebcamRecorder();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(animId);
      if (detector) {
        try {
          detector.close();
        } catch {
          // ignore
        }
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [captureMode, cameraOn, facingMode, finishRecording]);

  // Manual Canvas Fallback Loop (free-draw custom 30-frame trajectory when camera isn't used)
  useEffect(() => {
    if (captureMode !== 'manual_canvas') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const previewTrail: MotionPoint2D[] = [];
    const rng = createSeededRng(Date.now() % 10000);

    const tick = (now: number) => {
      syncCanvasBufferToDisplaySize(canvas);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
      ctx.lineWidth = 1;
      for (let x = 70; x < w; x += 70) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 70; y < h; y += 70) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const pos = pointerPosRef.current ?? { x: 0.5, y: 0.6 };
      const tilt = (pos.x - 0.5) * 0.9;
      const hand = generateSyntheticHandLandmarks(
        { thumb: true, index: true, middle: true, ring: true, pinky: true, hands: 1, tiltRad: tilt },
        {
          centerX: pos.x,
          centerY: pos.y,
          scale: 0.28,
          noiseStd: isRecordingRef.current ? 0.003 : 0,
          rng,
        }
      );

      const palm = hand[9];
      if (pointerActiveRef.current || isRecordingRef.current) {
        previewTrail.push({ x: palm.x, y: palm.y });
        if (previewTrail.length > 30) previewTrail.shift();
      }

      const simRect = computeCoverDrawRect(16, 10, w, h);
      drawRecorderTrail(ctx, previewTrail, simRect, false, isRecordingRef.current);
      drawRecorderSkeleton(ctx, [hand], simRect, false, isRecordingRef.current);

      if (isRecordingRef.current && now - lastCaptureTimeRef.current >= 55) {
        lastCaptureTimeRef.current = now;
        recordedVectorsRef.current.push(extractNormalizedVector(hand));
        recordedTrailRef.current.push({ x: palm.x, y: palm.y });
        recordedHandsRef.current = 1;
        const count = recordedVectorsRef.current.length;
        if (count === Math.floor(RECORDING_TARGET_FRAMES / 2) || midLandmarksRef.current.length === 0) {
          midLandmarksRef.current = [hand];
        }
        setCapturedCount(count);

        if (count >= RECORDING_TARGET_FRAMES) {
          finishRecording('manual_canvas');
        }
      }

      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(animId);
    };
  }, [captureMode, finishRecording]);

  const updatePointerFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.12, Math.min(0.88, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.18, Math.min(0.88, (e.clientY - rect.top) / rect.height));
    pointerPosRef.current = { x: nx, y: ny };
  };

  const progressPct = isRecording
    ? Math.min(100, Math.round((capturedCount / RECORDING_TARGET_FRAMES) * 100))
    : recordedSummary
      ? 100
      : 0;

  return (
    <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0B0E17] p-4">
      {/* Recorder Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-100">
            Layar Rekam Diri Sendiri ({RECORDING_TARGET_FRAMES} Frame)
          </p>
          <p className="text-[11px] text-slate-400">
            {captureMode === 'webcam'
              ? 'Peragakan gerakan tangan bebas Anda sendiri selama 30 frame di depan kamera.'
              : 'Geser jari/kursor bebas di area kanvas untuk merekam lintasan 30 frame.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {captureMode === 'webcam' && (
            <>
              <button
                type="button"
                data-testid="toggle-recorder-facing"
                onClick={() =>
                  setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'))
                }
                aria-label={
                  facingMode === 'user'
                    ? 'Ganti ke kamera belakang'
                    : 'Ganti ke kamera depan'
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-white whitespace-nowrap"
              >
                <SwitchCamera className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                <span>{facingMode === 'user' ? 'Depan' : 'Belakang'}</span>
              </button>

              <button
                type="button"
                data-testid="toggle-recorder-webcam"
                onClick={() => {
                  setWebcamError(null);
                  if (cameraOn) {
                    handleCancelRecording();
                    setCameraOn(false);
                  } else {
                    setCameraOn(true);
                  }
                }}
                disabled={webcamLoading}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  cameraOn
                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                    : 'border-cyan-500/50 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25'
                }`}
              >
                {cameraOn ? (
                  <>
                    <CameraOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Matikan Kamera</span>
                  </>
                ) : (
                  <>
                    <Camera className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                    <span>{webcamLoading ? 'Menyiapkan...' : 'Aktifkan Kamera'}</span>
                  </>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            data-testid="toggle-recorder-mode"
            onClick={() => {
              handleCancelRecording();
              if (captureMode === 'webcam') {
                setCameraOn(false);
                setCaptureMode('manual_canvas');
              } else {
                setCaptureMode('webcam');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
          >
            <span>{captureMode === 'webcam' ? 'Kanvas Manual' : 'Pakai Kamera'}</span>
          </button>
        </div>
      </div>

      {/* Live Recording Viewport */}
      <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden rounded-xl border border-slate-800 bg-[#070A11]">
        {/* Native DOM Video Layer: distortion-free object-cover on iOS Safari, Android, and desktop */}
        <div
          aria-hidden={!(captureMode === 'webcam' && cameraOn)}
          className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${
            captureMode === 'webcam' && cameraOn ? 'block' : 'hidden'
          }`}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            data-testid="recorder-camera-video"
            className={`h-full w-full object-cover object-center ${
              actualFacingMode === 'user' ? '-scale-x-100' : ''
            }`}
          />
        </div>

        {/* Transparent Keypoint & Motion Trail Overlay Canvas */}
        <canvas
          ref={canvasRef}
          width={640}
          height={400}
          data-testid="training-recorder-canvas"
          onPointerDown={(e) => {
            if (captureMode !== 'manual_canvas') return;
            pointerActiveRef.current = true;
            updatePointerFromEvent(e);
          }}
          onPointerMove={(e) => {
            if (captureMode !== 'manual_canvas' || !pointerActiveRef.current) return;
            updatePointerFromEvent(e);
          }}
          onPointerUp={() => {
            pointerActiveRef.current = false;
          }}
          onPointerLeave={() => {
            pointerActiveRef.current = false;
          }}
          className={`relative z-10 h-full w-full ${
            captureMode === 'manual_canvas' ? 'cursor-crosshair touch-none' : 'pointer-events-none'
          }`}
        />

        {/* Camera-off prompt overlay */}
        {captureMode === 'webcam' && !cameraOn && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#070A11]/90 p-5 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-cyan-500/40 bg-cyan-500/10">
              <Camera className="h-5 w-5 text-cyan-400" aria-hidden="true" />
            </div>
            <div className="max-w-xs space-y-1">
              <p className="text-sm font-semibold text-slate-100">
                Rekam Gerakan Anda Sendiri (30 Frame)
              </p>
              <p className="text-xs text-slate-400">
                Aktifkan kamera depan atau belakang untuk merekam posisi jari dan gerakan Anda
                secara langsung.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setWebcamError(null);
                setCameraOn(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Aktifkan Kamera Rekam</span>
            </button>
          </div>
        )}

        {/* 3-Second Countdown Overlay */}
        {countdown !== null && (
          <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#070A11]/65 backdrop-blur-[2px]">
            <p className="text-xs font-medium uppercase tracking-widest text-cyan-300">
              Bersiap Peragakan Gerakan
            </p>
            <p className="mt-1 font-mono text-6xl font-bold tabular-nums text-white">{countdown}</p>
          </div>
        )}

        {/* Optical corner frame guides */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-2.5 z-20">
          <span className="absolute top-0 left-0 h-3 w-3 border-t border-l border-cyan-400/50" />
          <span className="absolute top-0 right-0 h-3 w-3 border-t border-r border-cyan-400/50" />
          <span className="absolute bottom-0 left-0 h-3 w-3 border-b border-l border-cyan-400/50" />
          <span className="absolute bottom-0 right-0 h-3 w-3 border-b border-r border-cyan-400/50" />
        </div>

        {/* Top compact telemetry readout */}
        <div className="pointer-events-none absolute top-2.5 right-3 left-3 z-20 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span
            data-testid="recorder-frame-counter"
            className={`rounded border px-2 py-0.5 font-mono tabular-nums ${
              isRecording
                ? 'border-rose-500/60 bg-rose-950/90 text-rose-100'
                : 'border-slate-700/70 bg-[#0B0E17]/85 text-slate-200'
            }`}
          >
            {isRecording
              ? `MEREKAM · ${capturedCount}/${RECORDING_TARGET_FRAMES} frame`
              : recordedSummary
                ? `SELESAI · ${recordedSummary.frameCount}/${RECORDING_TARGET_FRAMES} frame`
                : captureMode === 'webcam' && cameraOn
                  ? `${facingMode === 'user' ? 'Kamera Depan' : 'Kamera Belakang'} · Siap`
                  : captureMode === 'manual_canvas'
                    ? 'Kanvas Manual · 30 frame'
                    : 'Kamera Nonaktif'}
          </span>

          {captureMode === 'webcam' && cameraOn && (
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 ${
                handDetectedCount > 0
                  ? 'border-emerald-500/50 bg-emerald-950/85 text-emerald-200'
                  : 'border-amber-500/40 bg-[#0B0E17]/85 text-amber-200'
              }`}
            >
              <Hand className="h-3 w-3" aria-hidden="true" />
              <span>
                {handDetectedCount > 0
                  ? `${handDetectedCount * 21} titik tangan`
                  : 'Arahkan tangan ke kamera'}
              </span>
            </span>
          )}
        </div>

        {/* Bottom recording progress bar */}
        <div className="absolute right-0 bottom-0 left-0 z-20 h-1.5 bg-slate-900">
          <div
            className={`h-full transition-[width] duration-75 ${
              isRecording ? 'bg-rose-500' : recordedSummary ? 'bg-emerald-400' : 'bg-cyan-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {webcamError && (
        <div
          role="alert"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
        >
          {webcamError}
        </div>
      )}

      {/* Primary 30-Frame Record Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {!isRecording && countdown === null ? (
            <button
              type="button"
              data-testid="start-gesture-recording-btn"
              onClick={handleStartRecording}
              disabled={captureMode === 'webcam' && (!cameraOn || webcamLoading)}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-500/60 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-100 transition-colors hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              <Circle className="h-3 w-3 fill-rose-500 text-rose-500" aria-hidden="true" />
              <span>
                {recordedSummary
                  ? `Rekam Ulang (${RECORDING_TARGET_FRAMES} Frame)`
                  : `Mulai Rekam (${RECORDING_TARGET_FRAMES} Frame)`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCancelRecording}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-500 bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-400 whitespace-nowrap"
            >
              <Square className="h-3 w-3 fill-white" aria-hidden="true" />
              <span>
                {countdown !== null
                  ? `Batalkan (${countdown})`
                  : `Batalkan (${capturedCount}/${RECORDING_TARGET_FRAMES})`}
              </span>
            </button>
          )}

          {recordedSummary && !isRecording && (
            <button
              type="button"
              onClick={() => {
                setCapturedCount(0);
                onClearRecording();
              }}
              aria-label="Hapus rekaman 30 frame sementara"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111827] px-2.5 py-2 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {recordedSummary ? (
          <p
            data-testid="recorded-summary-badge"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {recordedSummary.frameCount} frame terekam ({recordedSummary.hands} tangan · lintasan{' '}
              {recordedSummary.pathLength.toFixed(2)})
            </span>
          </p>
        ) : (
          <p className="text-[11px] text-slate-400">
            {captureMode === 'webcam'
              ? 'Rekam 30 frame gerakan asli Anda, lalu beri nama kosakata di bawah.'
              : 'Klik Mulai Rekam lalu gerakkan kursor di kanvas hingga 30 frame penuh.'}
          </p>
        )}
      </div>
    </div>
  );
}
