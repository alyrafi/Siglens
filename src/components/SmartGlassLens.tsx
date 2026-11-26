import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Volume2,
  VolumeX,
  AlertCircle,
  SwitchCamera,
  Plus,
} from 'lucide-react';
import { DOMAIN_LABELS, type BisindoDomain } from '../data/bisindoCatalog';
import {
  HAND_CONNECTIONS,
  classifyWithKnn,
  extractMotionSignature,
  extractNormalizedVector,
  type HandPoint3D,
  type KeypointSample,
  type MotionPoint2D,
} from '../lib/bisindoEngine';
import {
  computeCoverDrawRect,
  openCameraStream,
  projectVideoPointToCanvas,
  syncCanvasBufferToDisplaySize,
  type CameraFacingMode,
  type CoverDrawRect,
} from '../lib/cameraStream';

export interface ActiveTranslation {
  word: string;
  domain: BisindoDomain;
  confidence: number;
  latencyMs: number;
  engine: string;
  motionNote?: string;
  keypointsCount: number;
  timestamp: number;
}

interface SmartGlassLensProps {
  cameraActive: boolean;
  cameraFacingMode: CameraFacingMode;
  onToggleCameraFacing: () => void;
  onCameraError: (message: string | null) => void;
  onCameraReady: () => void;
  cameraError: string | null;
  activeTranslation: ActiveTranslation | null;
  previewSample: KeypointSample | null;
  onLivePrediction: (prediction: ActiveTranslation) => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  isSpeaking: boolean;
  onReplayAudio: () => void;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  datasetSamples: KeypointSample[];
  recordedWordsCount: number;
  onGoToRecorder: () => void;
}

const HOLD_FRAMES_REQUIRED = 6;

function drawMotionTrail(
  ctx: CanvasRenderingContext2D,
  trail: MotionPoint2D[],
  rect: CoverDrawRect,
  mirrored: boolean
) {
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < trail.length; i++) {
    const progress = i / trail.length;
    const p0 = projectVideoPointToCanvas(trail[i - 1].x, trail[i - 1].y, rect, mirrored);
    const p1 = projectVideoPointToCanvas(trail[i].x, trail[i].y, rect, mirrored);
    ctx.strokeStyle = `rgba(34, 211, 238, ${(progress * 0.72).toFixed(2)})`;
    ctx.lineWidth = 1.5 + progress * 2.5;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawKeypointSkeleton(
  ctx: CanvasRenderingContext2D,
  handsList: HandPoint3D[][],
  rect: CoverDrawRect,
  mirrored: boolean
) {
  for (const landmarks of handsList) {
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.88)';
    ctx.lineWidth = 2.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
      const a = landmarks[startIdx];
      const b = landmarks[endIdx];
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
      const isWrist = i === 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, isTip ? 4.5 : isWrist ? 5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? '#F8FAFC' : '#06B6D4';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#0B0E17';
      ctx.stroke();
    }
  }
}

export function SmartGlassLens({
  cameraActive,
  cameraFacingMode,
  onToggleCameraFacing,
  onCameraError,
  onCameraReady,
  cameraError,
  activeTranslation,
  previewSample,
  onLivePrediction,
  audioEnabled,
  onToggleAudio,
  isSpeaking,
  onReplayAudio,
  focusMode,
  onToggleFocusMode,
  datasetSamples,
  recordedWordsCount,
  onGoToRecorder,
}: SmartGlassLensProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [holdProgressPct, setHoldProgressPct] = useState(0);
  const [liveKeypoints, setLiveKeypoints] = useState(0);
  const [liveLatencyMs, setLiveLatencyMs] = useState(0);
  const [showSkeletonOverlay, setShowSkeletonOverlay] = useState(true);
  const [cameraFallbackNotice, setCameraFallbackNotice] = useState<string | null>(null);
  const [actualFacingMode, setActualFacingMode] = useState<CameraFacingMode>(cameraFacingMode);

  const datasetRef = useRef(datasetSamples);
  datasetRef.current = datasetSamples;
  const onLivePredictionRef = useRef(onLivePrediction);
  onLivePredictionRef.current = onLivePrediction;
  const showSkeletonRef = useRef(showSkeletonOverlay);
  showSkeletonRef.current = showSkeletonOverlay;
  const previewSampleRef = useRef(previewSample);
  previewSampleRef.current = previewSample;

  // Preview mode canvas renderer: replays the user's own recorded hand keypoints & 30-frame motion trail
  useEffect(() => {
    if (cameraActive) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId = 0;
    let step = 0;

    setLiveKeypoints(previewSample?.previewLandmarks ? previewSample.previewLandmarks.length * 21 : 0);
    setLiveLatencyMs(activeTranslation?.latencyMs ?? 0);
    setHoldProgressPct(activeTranslation ? 100 : 0);

    const renderPreview = () => {
      syncCanvasBufferToDisplaySize(canvas);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const sample = previewSampleRef.current;
      if (showSkeletonRef.current && sample?.previewLandmarks?.length) {
        const simRect = computeCoverDrawRect(16, 10, w, h);
        const trail = sample.previewTrail ?? [];
        if (trail.length > 1) {
          const visibleCount = Math.max(2, Math.floor(step) % (trail.length + 1));
          drawMotionTrail(ctx, trail.slice(0, visibleCount), simRect, false);
        }
        drawKeypointSkeleton(ctx, sample.previewLandmarks, simRect, false);
        step += 0.35;
      }

      frameId = window.requestAnimationFrame(renderPreview);
    };

    frameId = window.requestAnimationFrame(renderPreview);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [cameraActive, previewSample, activeTranslation]);

  // Live webcam + MediaPipe Tasks Vision HandLandmarker matching ONLY the user's personal recorded dataset
  useEffect(() => {
    if (!cameraActive) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let animId = 0;
    let handLandmarker: {
      detectForVideo: (
        video: HTMLVideoElement,
        timestampMs: number
      ) => { landmarks?: HandPoint3D[][] };
      close: () => void;
    } | null = null;

    let candidateWord = '';
    let holdFrames = 0;
    let lastPublishedWord = '';
    const liveTrailBuffer: MotionPoint2D[] = [];

    async function startLiveCamera() {
      try {
        onCameraError(null);
        setCameraFallbackNotice(null);

        const opened = await openCameraStream(cameraFacingMode, 1280);
        stream = opened.stream;
        setActualFacingMode(opened.actualFacingMode);
        const shouldMirror = opened.actualFacingMode === 'user';

        if (opened.fellBack && cameraFacingMode === 'environment') {
          setCameraFallbackNotice(
            'Perangkat ini hanya memiliki 1 kamera, otomatis menggunakan kamera yang tersedia.'
          );
        }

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

        const detector = await vision.HandLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.6,
          minHandPresenceConfidence: 0.6,
          minTrackingConfidence: 0.6,
        });

        if (cancelled) {
          detector.close();
          return;
        }

        handLandmarker = detector;
        onCameraReady();

        const processFrame = () => {
          if (cancelled) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (!v || !c || v.readyState < 2 || !handLandmarker) {
            animId = window.requestAnimationFrame(processFrame);
            return;
          }

          syncCanvasBufferToDisplaySize(c);
          const ctx = c.getContext('2d');
          if (!ctx) return;

          const tStart = performance.now();
          const res = handLandmarker.detectForVideo(v, tStart);
          const inferMs = Math.max(12, Math.round(performance.now() - tStart));

          const videoW = v.videoWidth || c.width;
          const videoH = v.videoHeight || c.height;
          const coverRect = computeCoverDrawRect(videoW, videoH, c.width, c.height);

          // Native DOM <video object-cover> renders camera without distortion; canvas draws overlays only
          ctx.clearRect(0, 0, c.width, c.height);

          const detectedHands = res.landmarks ?? [];
          setLiveKeypoints(detectedHands.length * 21);
          setLiveLatencyMs(inferMs);

          if (detectedHands.length > 0) {
            const palm = detectedHands[0][9];
            liveTrailBuffer.push({ x: palm.x, y: palm.y });
            if (liveTrailBuffer.length > 30) liveTrailBuffer.shift();

            const handCount: 1 | 2 = detectedHands.length >= 2 ? 2 : 1;
            const motionSig = extractMotionSignature(liveTrailBuffer, handCount);

            if (showSkeletonRef.current) {
              drawMotionTrail(ctx, liveTrailBuffer, coverRect, shouldMirror);
              drawKeypointSkeleton(ctx, detectedHands, coverRect, shouldMirror);
            }

            // Recognize ONLY against the user's own permanently saved 30-frame recordings
            if (datasetRef.current.length > 0) {
              const primaryVec = extractNormalizedVector(detectedHands[0]);
              const prediction = classifyWithKnn(primaryVec, datasetRef.current, {
                k: 5,
                minSimilarity: 0.86,
                hands: handCount,
                motionVector: motionSig.motionVector,
              });

              if (prediction) {
                if (prediction.word === candidateWord) {
                  holdFrames = Math.min(HOLD_FRAMES_REQUIRED, holdFrames + 1);
                } else {
                  candidateWord = prediction.word;
                  holdFrames = 1;
                }

                setHoldProgressPct(Math.round((holdFrames / HOLD_FRAMES_REQUIRED) * 100));

                if (holdFrames >= HOLD_FRAMES_REQUIRED && prediction.word !== lastPublishedWord) {
                  lastPublishedWord = prediction.word;
                  const matchedSample = datasetRef.current.find((s) => s.word === prediction.word);
                  onLivePredictionRef.current({
                    word: prediction.word,
                    domain: prediction.domain,
                    confidence: prediction.confidence,
                    latencyMs: inferMs,
                    engine: 'Model Rekaman Pribadi (30 Frame)',
                    motionNote: matchedSample?.motionNote,
                    keypointsCount: detectedHands.length * 21,
                    timestamp: Date.now(),
                  });
                }
              } else {
                holdFrames = Math.max(0, holdFrames - 1);
                setHoldProgressPct(Math.round((holdFrames / HOLD_FRAMES_REQUIRED) * 100));
              }
            } else {
              holdFrames = 0;
              setHoldProgressPct(0);
            }
          } else {
            liveTrailBuffer.length = 0;
            holdFrames = 0;
            lastPublishedWord = '';
            setHoldProgressPct(0);
          }

          animId = window.requestAnimationFrame(processFrame);
        };

        animId = window.requestAnimationFrame(processFrame);
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Kamera tidak dapat diakses. Periksa izin kamera pada browser Anda.';
          onCameraError(msg);
        }
      }
    }

    void startLiveCamera();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(animId);
      if (handLandmarker) {
        try {
          handLandmarker.close();
        } catch {
          // ignore
        }
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [cameraActive, cameraFacingMode, onCameraError, onCameraReady]);

  const latencySeconds = (liveLatencyMs / 1000).toFixed(2);

  return (
    <section aria-label="Layar optik kacamata pintar SIGNLENS" className="flex flex-col gap-3">
      {/* Optical Smart Glasses Lens Frame */}
      <div
        data-testid="smart-glass-lens"
        data-mode={cameraActive ? 'camera' : 'standby'}
        className={`relative w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-[#070A11] ${
          focusMode
            ? 'min-h-[440px] sm:min-h-0 sm:aspect-[16/9] sm:max-h-[76vh]'
            : 'min-h-[390px] sm:min-h-0 sm:aspect-[16/10]'
        }`}
      >
        {/* Native DOM Video Layer: guarantees true aspect-ratio object-cover on iOS Safari & Android */}
        <div
          aria-hidden={!cameraActive}
          className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${
            cameraActive ? 'block' : 'hidden'
          }`}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            data-testid="hud-camera-video"
            className={`h-full w-full object-cover object-center ${
              actualFacingMode === 'user' ? '-scale-x-100' : ''
            }`}
          />
        </div>

        {/* Standby clean dark optical grid background when camera is off */}
        {!cameraActive && (
          <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-[#090D16] via-[#0B1220] to-[#070A11]" />
        )}

        {/* Transparent Real-time 21-Keypoint + Motion Trail Overlay Canvas */}
        <canvas
          ref={canvasRef}
          width={960}
          height={600}
          data-testid="hud-keypoint-canvas"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        />

        {/* Optical Corner Reticle Guides */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-3 sm:inset-4 z-20">
          <span className="absolute top-0 left-0 h-3.5 w-3.5 border-t border-l border-cyan-400/50" />
          <span className="absolute top-0 right-0 h-3.5 w-3.5 border-t border-r border-cyan-400/50" />
          <span className="absolute bottom-0 left-0 h-3.5 w-3.5 border-b border-l border-cyan-400/50" />
          <span className="absolute bottom-0 right-0 h-3.5 w-3.5 border-b border-r border-cyan-400/50" />
        </div>

        {/* HUD Overlay Layer */}
        <div className="relative z-30 flex h-full min-h-[inherit] flex-col justify-between p-3.5 sm:p-5">
          {/* Top Optical Telemetry Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 md:flex-nowrap">
            <div className="flex items-center gap-2 rounded-md border border-slate-700/70 bg-[#0B0E17]/80 px-2.5 py-1.5 text-[11px] sm:text-xs text-slate-200 backdrop-blur-sm min-w-0">
              {cameraActive && (
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                />
              )}
              <span className="truncate font-medium text-slate-100">
                {cameraActive
                  ? cameraFacingMode === 'environment'
                    ? 'Kamera Belakang'
                    : 'Kamera Depan'
                  : 'Layar Siaga'}
              </span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="font-mono tabular-nums text-cyan-300 whitespace-nowrap">
                {liveKeypoints} titik
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-500">
                ·
              </span>
              <span className="hidden sm:inline font-mono tabular-nums text-slate-300 whitespace-nowrap">
                {recordedWordsCount} kosakata
              </span>
              {liveLatencyMs > 0 && (
                <>
                  <span aria-hidden="true" className="hidden md:inline text-slate-500">
                    ·
                  </span>
                  <span className="hidden md:inline font-mono tabular-nums text-slate-300 whitespace-nowrap">
                    {liveLatencyMs} ms
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="toggle-camera-facing-hud"
                onClick={onToggleCameraFacing}
                aria-label={
                  cameraFacingMode === 'environment'
                    ? 'Ganti ke kamera depan'
                    : 'Ganti ke kamera belakang'
                }
                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  cameraFacingMode === 'environment'
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                    : 'border-slate-700/70 bg-[#0B0E17]/80 text-slate-200 hover:border-cyan-500/60 hover:text-white'
                }`}
              >
                <SwitchCamera className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                <span>{cameraFacingMode === 'environment' ? 'Belakang' : 'Depan'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSkeletonOverlay((v) => !v)}
                aria-pressed={showSkeletonOverlay}
                aria-label={
                  showSkeletonOverlay
                    ? 'Sembunyikan titik dan lintasan tangan'
                    : 'Tampilkan titik dan lintasan tangan'
                }
                className={`inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  showSkeletonOverlay
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-700/70 bg-[#0B0E17]/80 text-slate-400 hover:text-slate-100'
                }`}
              >
                Keypoint
              </button>
              <button
                type="button"
                onClick={onToggleAudio}
                aria-pressed={audioEnabled}
                aria-label={audioEnabled ? 'Bisukan audio suara' : 'Aktifkan audio suara'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-700/70 bg-[#0B0E17]/80 text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-white"
              >
                {audioEnabled ? (
                  <Volume2 className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={onToggleFocusMode}
                aria-pressed={focusMode}
                aria-label={focusMode ? 'Keluar dari Mode Lensa Penuh' : 'Masuk ke Mode Lensa Penuh'}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-700/70 bg-[#0B0E17]/80 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-white whitespace-nowrap shrink-0"
              >
                {focusMode ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Keluar Fokus</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Lensa Penuh</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {cameraFallbackNotice && cameraActive && !cameraError && (
            <div
              role="status"
              className="mx-auto max-w-lg rounded-lg border border-slate-700/80 bg-[#0B0E17]/90 px-3.5 py-2 text-xs text-slate-300"
            >
              {cameraFallbackNotice}
            </div>
          )}

          {cameraError && (
            <div
              role="alert"
              className="mx-auto flex max-w-lg items-start gap-2.5 rounded-lg border border-amber-500/40 bg-[#0B0E17]/95 px-4 py-3 text-xs text-amber-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <div>
                <p className="font-semibold text-amber-100">Akses Kamera Tidak Tersedia</p>
                <p className="mt-0.5 text-amber-200/85">{cameraError}</p>
              </div>
            </div>
          )}

          {/* Bottom High-Contrast HUD Translation Subtitle & Audio Bar */}
          <div className="rounded-xl border border-slate-700/80 bg-[#0B0E17]/88 px-3.5 py-3 sm:px-5 sm:py-4 backdrop-blur-md">
            <div className="mb-2 h-[2px] w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-cyan-400 transition-[width] duration-100 ease-out"
                style={{ width: `${holdProgressPct}%` }}
              />
            </div>

            {recordedWordsCount === 0 ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-cyan-400">Dataset Kosong (0 Kosakata)</p>
                  <p
                    data-testid="hud-translated-text"
                    className="mt-0.5 text-base font-bold text-white sm:text-xl"
                  >
                    Rekam kosakata & gerakan Anda sendiri terlebih dahulu
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Buka menu Dataset & Latih untuk merekam 30 frame gerakan pribadi secara
                    permanen.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="hud-go-record-btn"
                  onClick={onGoToRecorder}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Rekam 30 Frame</span>
                </button>
              </div>
            ) : !activeTranslation ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-medium text-cyan-400">
                    {recordedWordsCount} Kosakata Rekaman Siap Dikenali
                  </p>
                  <p
                    data-testid="hud-translated-text"
                    className="mt-0.5 text-base font-bold text-white sm:text-xl"
                  >
                    {cameraActive
                      ? 'Peragakan gerakan yang sudah Anda rekam...'
                      : 'Aktifkan Kamera atau pilih kosakata di panel kanan'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-slate-400">
                    <span className="font-medium text-cyan-400">
                      {DOMAIN_LABELS[activeTranslation.domain]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Kecocokan {activeTranslation.confidence.toFixed(1)}%
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Latensi {latencySeconds} dtk</span>
                    <span aria-hidden="true" className="hidden sm:inline">
                      ·
                    </span>
                    <span className="hidden sm:inline">{activeTranslation.engine}</span>
                  </div>

                  <p
                    data-testid="hud-translated-text"
                    aria-live="polite"
                    className="mt-1 text-xl font-bold tracking-tight text-white sm:text-3xl"
                  >
                    “{activeTranslation.word}”
                  </p>

                  {activeTranslation.motionNote && (
                    <p className="mt-0.5 text-xs text-slate-400">
                      Catatan gerakan: {activeTranslation.motionNote}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onReplayAudio}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                      isSpeaking
                        ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
                        : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-cyan-500/50 hover:text-white'
                    }`}
                  >
                    <Volume2 className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                    <span>{isSpeaking ? 'Mengucapkan Audio...' : 'Putar Audio ID'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onReplayAudio}
                    aria-label="Ulangi pengucapan audio"
                    className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/90 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
