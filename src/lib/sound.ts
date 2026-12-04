/**
 * VYBEX Signature Water-Drop / Plop Sound Synthesizer (Web Audio API).
 * Zero external audio assets, zero background music, strictly user-initiated.
 */

const SOUND_PREF_KEY = "vybex_sound_enabled";

let sharedAudioCtx: AudioContext | null = null;

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const stored = window.localStorage.getItem(SOUND_PREF_KEY);
  return stored !== "false";
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SOUND_PREF_KEY, enabled ? "true" : "false");
}

/**
 * Call synchronously inside user click handler before async animation steps
 * so browsers allow audio playback when the tee lands in the bag.
 */
export function primeBagAudio(): void {
  if (typeof window === "undefined" || !isSoundEnabled()) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
  } catch {
    // Ignore autoplay or environment restrictions silently
  }
}

/**
 * Plays a short, subtle, organic water-drop / water-plop sound
 * synchronized with the garment landing inside the VYBEX basket.
 */
export function playWaterDropSound(): void {
  if (typeof window === "undefined" || !isSoundEnabled()) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      primeBagAudio();
    }
    const ctx = sharedAudioCtx;
    if (!ctx) return;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    // 1. Subtle micro-impact contact pulse (~18ms)
    const contactOsc = ctx.createOscillator();
    const contactGain = ctx.createGain();
    contactOsc.type = "sine";
    contactOsc.frequency.setValueAtTime(240, now);
    contactOsc.frequency.exponentialRampToValueAtTime(140, now + 0.025);
    contactGain.gain.setValueAtTime(0.06, now);
    contactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    contactOsc.connect(contactGain);
    contactGain.connect(ctx.destination);
    contactOsc.start(now);
    contactOsc.stop(now + 0.032);

    // 2. Signature upward-sweeping liquid droplet bubble resonance ("plop")
    const dropOsc = ctx.createOscillator();
    const dropGain = ctx.createGain();
    dropOsc.type = "sine";
    dropOsc.frequency.setValueAtTime(430, now + 0.012);
    dropOsc.frequency.exponentialRampToValueAtTime(1180, now + 0.095);

    dropGain.gain.setValueAtTime(0.001, now);
    dropGain.gain.linearRampToValueAtTime(0.13, now + 0.022);
    dropGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);

    dropOsc.connect(dropGain);
    dropGain.connect(ctx.destination);
    dropOsc.start(now + 0.01);
    dropOsc.stop(now + 0.145);
  } catch {
    // Silent fallback if browser blocks Web Audio
  }
}

export const playBagDropSound = playWaterDropSound;
