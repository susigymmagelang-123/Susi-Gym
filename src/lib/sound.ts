import type { ScanResultStatus } from '../types';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.22
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const startTime = ctx.currentTime + startOffset;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playScanSound(status: ScanResultStatus, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (status) {
    case 'AKTIF':
      // Suara berhasil: dua nada naik cerah
      playTone(ctx, 587.33, 0, 0.13, 'triangle', 0.25); // D5
      playTone(ctx, 880.0, 0.12, 0.24, 'triangle', 0.28); // A5
      break;
    case 'AKAN_HABIS':
      // Suara peringatan: dua nada sedang berulang
      playTone(ctx, 523.25, 0, 0.14, 'sine', 0.24);
      playTone(ctx, 493.88, 0.18, 0.22, 'sine', 0.24);
      break;
    case 'KEDALUWARSA':
      // Suara gagal: dua nada turun tegas
      playTone(ctx, 392.0, 0, 0.16, 'sawtooth', 0.14);
      playTone(ctx, 261.63, 0.17, 0.3, 'sawtooth', 0.16);
      break;
    case 'TIDAK_DITEMUKAN':
      // Suara error: bunyi pendek rendah ganda
      playTone(ctx, 220.0, 0, 0.12, 'square', 0.12);
      playTone(ctx, 185.0, 0.15, 0.22, 'square', 0.14);
      break;
  }
}
