export type CameraFacingMode = 'user' | 'environment';

export interface OpenedCameraStream {
  stream: MediaStream;
  actualFacingMode: CameraFacingMode;
  fellBack: boolean;
}

export interface CoverDrawRect {
  offsetX: number;
  offsetY: number;
  drawWidth: number;
  drawHeight: number;
}

/**
 * Computes aspect-ratio-preserving "object-cover" draw coordinates for rendering
 * a video frame (videoWidth x videoHeight) onto a canvas (canvasWidth x canvasHeight)
 * without horizontal or vertical stretching.
 */
export function computeCoverDrawRect(
  videoWidth: number,
  videoHeight: number,
  canvasWidth: number,
  canvasHeight: number
): CoverDrawRect {
  if (videoWidth <= 0 || videoHeight <= 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    return { offsetX: 0, offsetY: 0, drawWidth: canvasWidth, drawHeight: canvasHeight };
  }

  const videoAspect = videoWidth / videoHeight;
  const canvasAspect = canvasWidth / canvasHeight;

  if (videoAspect > canvasAspect) {
    // Video is wider than canvas -> fit height, crop left/right equally
    const drawHeight = canvasHeight;
    const drawWidth = canvasHeight * videoAspect;
    return {
      offsetX: (canvasWidth - drawWidth) / 2,
      offsetY: 0,
      drawWidth,
      drawHeight,
    };
  }

  // Video is taller than canvas (e.g. portrait phone camera) -> fit width, crop top/bottom equally
  const drawWidth = canvasWidth;
  const drawHeight = canvasWidth / videoAspect;
  return {
    offsetX: 0,
    offsetY: (canvasHeight - drawHeight) / 2,
    drawWidth,
    drawHeight,
  };
}

/**
 * Projects a normalized MediaPipe landmark point (x, y in [0..1] of raw video frame)
 * into exact canvas pixel coordinates matching computeCoverDrawRect + optional horizontal mirror.
 */
export function projectVideoPointToCanvas(
  normX: number,
  normY: number,
  rect: CoverDrawRect,
  mirrored: boolean
): { x: number; y: number } {
  const ux = mirrored ? 1 - normX : normX;
  return {
    x: rect.offsetX + ux * rect.drawWidth,
    y: rect.offsetY + normY * rect.drawHeight,
  };
}

/**
 * Syncs a canvas backing buffer size to its CSS rendered size so pixels remain 1:1 square
 * (no browser CSS stretching on portrait phones, tablets, or desktops).
 */
export function syncCanvasBufferToDisplaySize(canvas: HTMLCanvasElement, maxDpr = 1.5): void {
  const displayW = canvas.clientWidth;
  const displayH = canvas.clientHeight;
  if (displayW <= 0 || displayH <= 0) return;

  const dpr = Math.min(maxDpr, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const targetW = Math.round(displayW * dpr);
  const targetH = Math.round(displayH * dpr);

  if (Math.abs(canvas.width - targetW) > 2 || Math.abs(canvas.height - targetH) > 2) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
}

/**
 * Opens front ('user') or rear ('environment') camera with exact facingMode preference first
 * (ensuring mobile/tablet browsers reliably switch to the rear lens), then gracefully falls
 * back to ideal/default constraints on single-camera devices like laptops.
 */
export async function openCameraStream(
  facingMode: CameraFacingMode,
  idealWidth = 1280
): Promise<OpenedCameraStream> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Browser ini tidak mendukung akses kamera langsung (getUserMedia).');
  }

  // Request only ideal width + facingMode (omit forced non-native height/aspectRatio)
  // so iOS Safari, Android Chrome, and desktop webcams deliver their true native sensor ratio.
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: idealWidth },
        facingMode: { exact: facingMode },
      },
      audio: false,
    });
    const settings = stream.getVideoTracks()[0]?.getSettings();
    const detected: CameraFacingMode =
      settings?.facingMode === 'user'
        ? 'user'
        : settings?.facingMode === 'environment'
          ? 'environment'
          : facingMode;
    return { stream, actualFacingMode: detected, fellBack: false };
  } catch (err) {
    const errName = err instanceof DOMException ? err.name : '';
    const isConstraintError =
      errName === 'OverconstrainedError' ||
      errName === 'NotFoundError' ||
      errName === 'ConstraintNotSatisfiedError';

    if (!isConstraintError) {
      throw err;
    }

    // Fallback for single-camera devices (e.g. desktop/laptop without a physical rear lens)
    const fallbackStream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: idealWidth },
        facingMode: { ideal: facingMode },
      },
      audio: false,
    });

    const settings = fallbackStream.getVideoTracks()[0]?.getSettings();
    const detected: CameraFacingMode =
      settings?.facingMode === 'environment' ? 'environment' : 'user';

    return {
      stream: fallbackStream,
      actualFacingMode: detected,
      fellBack: detected !== facingMode,
    };
  }
}
