let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return null;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainVal = 0.05,
  delay = 0
): void {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // Never let Web Audio failures interrupt gameplay
  }
}

export function playKeyTap(enabled: boolean): void {
  if (!enabled) return;
  playTone(420, 0.045, 'triangle', 0.04);
}

export function playBackspace(enabled: boolean): void {
  if (!enabled) return;
  playTone(260, 0.045, 'sine', 0.035);
}

export function playDirectionToggle(enabled: boolean): void {
  if (!enabled) return;
  playTone(540, 0.05, 'sine', 0.03);
}

export function playWordComplete(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 0.12, 'triangle', 0.05, 0);
  playTone(659.25, 0.18, 'triangle', 0.055, 0.07);
}

export function playPuzzleComplete(enabled: boolean): void {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, 0.25, 'triangle', 0.06, idx * 0.085);
  });
}
