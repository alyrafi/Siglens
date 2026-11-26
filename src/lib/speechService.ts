export interface SpeechCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
}

let fallbackTimer: ReturnType<typeof globalThis.setTimeout> | null = null;

function playSubtleChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    // Ignore audio context autoplay restrictions cleanly
  }
}

export function stopSpeaking(): void {
  if (fallbackTimer !== null) {
    globalThis.clearTimeout(fallbackTimer);
    fallbackTimer = null;
  }
  if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
    window.speechSynthesis.cancel();
  }
}

export function speakIndonesian(
  text: string,
  options?: { rate?: number; playChime?: boolean; callbacks?: SpeechCallbacks }
): void {
  const cleaned = text.trim();
  if (!cleaned) return;

  stopSpeaking();

  if (options?.playChime !== false) {
    playSubtleChime();
  }

  const callbacks = options?.callbacks;
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
    callbacks?.onStart?.();
    fallbackTimer = globalThis.setTimeout(() => {
      callbacks?.onEnd?.();
      fallbackTimer = null;
    }, 1100);
    return;
  }

  try {
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'id-ID';
    utterance.rate = options?.rate ?? 1.0;
    utterance.pitch = 1.0;

    const voices = synth.getVoices();
    const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
    if (idVoice) {
      utterance.voice = idVoice;
    }

    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      if (fallbackTimer !== null) {
        globalThis.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      callbacks?.onEnd?.();
    };

    utterance.onstart = () => {
      callbacks?.onStart?.();
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    // Trigger speaking visual immediately & guarantee cleanup if headless speechSynthesis never fires onend
    callbacks?.onStart?.();
    const estimatedMs = Math.max(1100, Math.min(4500, cleaned.length * 85));
    fallbackTimer = globalThis.setTimeout(finish, estimatedMs);

    synth.speak(utterance);
  } catch {
    callbacks?.onEnd?.();
  }
}
