import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  HeartPulse,
  Activity,
  Brain,
  Wind,
  Sliders,
  Code2,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  AlertTriangle,
  Zap,
  ShieldCheck,
  Layers,
  Sparkles,
} from 'lucide-react';

/**
 * ============================================================================
 * PULSEWAVE BIOLAB — MULTI-LEAD ECG/EEG MONITOR & HRV BIO-TELEMETRY ENGINE
 * ============================================================================
 * Self-contained clinical & wearable physiological telemetry studio.
 * Features:
 *  - High-DPI 60fps sweeping 3-channel monitor (Lead-II ECG, PPG Optical, Dual-Band EEG)
 *  - Mathematical Gaussian P-QRS-T complexes with Respiratory Sinus Arrhythmia (RSA)
 *  - Coupled PPG arterial pulse wave with Pulse Transit Time (PTT) & dicrotic notch
 *  - Real-time ectopic PVC (Premature Ventricular Contraction) + compensatory pause injection
 *  - Live Beat-to-Beat HRV Poincaré Scatter Analyzer with SD1/SD2 recovery ellipse
 *  - Native Web Audio API systolic pulse & clinical arrhythmia chime synthesizer
 *  - 3 Authentic Display Themes (Clinical Phosphor Obsidian, Whoop Slate, ECG Paper)
 *  - Interactive Export Modal for <BioMonitor /> JSX & Telemetry R-R JSON
 */

const STORAGE_KEY = 'pulsewave_biolab_prefs_v1';
const MAX_BUFFER_COLS = 2600;
const ERASE_BAR_COLS = 26;
const MAX_POINCARE_BEATS = 40;

/**
 * Physiological Simulation Profiles
 * Defines autonomic tone, target heart rate, respiratory cadence, vascular transit,
 * and cortical Alpha (8-12Hz) vs. Beta (13-30Hz) spectral power balance.
 */
const PHYSIOLOGICAL_STATES = {
  resting: {
    id: 'resting',
    label: 'Resting Baseline',
    bpmLabel: '68 BPM',
    subtitle: 'Balanced sinus rhythm & high HRV recovery',
    badge: 'PARASYMPATHETIC',
    targetBpm: 68,
    respRate: 13.5, // breaths/min
    rsaAmplitudeMs: 36, // respiratory sinus arrhythmia modulation
    jitterMs: 24, // stochastic vagal beat-to-beat variability
    spo2: 99,
    perfusionIndex: 4.2,
    readiness: 88,
    alphaWeight: 0.64,
    betaWeight: 0.36,
    pttSec: 0.195,
    mode: 'normal',
  },
  hiit: {
    id: 'hiit',
    label: 'HIIT Cardio Sprint',
    bpmLabel: '165 BPM',
    subtitle: 'Rapid sympathetic ramp-up, compressed R-R & tachypnea',
    badge: 'HIGH STRAIN',
    targetBpm: 165,
    respRate: 34.0,
    rsaAmplitudeMs: 6,
    jitterMs: 4.5,
    spo2: 96,
    perfusionIndex: 6.8,
    readiness: 62,
    alphaWeight: 0.22,
    betaWeight: 0.78,
    pttSec: 0.142,
    mode: 'normal',
  },
  vagal: {
    id: 'vagal',
    label: '4-7-8 Vagal Breathing',
    bpmLabel: '58 BPM',
    subtitle: 'Deep RSA coherence & elevated Alpha EEG synchrony',
    badge: 'COHERENCE',
    targetBpm: 58,
    respRate: 3.16, // 19-second 4-7-8 cycle (~3.16 br/min)
    rsaAmplitudeMs: 88, // deep coherent vagal wave
    jitterMs: 18,
    spo2: 100,
    perfusionIndex: 5.1,
    readiness: 95,
    alphaWeight: 0.81,
    betaWeight: 0.19,
    pttSec: 0.215,
    mode: 'vagal478',
  },
  stress: {
    id: 'stress',
    label: 'Acute Stress / Caffeine Surge',
    bpmLabel: '112 BPM',
    subtitle: 'Tightened HRV scatter cluster & elevated Beta EEG activity',
    badge: 'SYMPATHETIC',
    targetBpm: 112,
    respRate: 21.5,
    rsaAmplitudeMs: 11,
    jitterMs: 7.5,
    spo2: 98,
    perfusionIndex: 2.4,
    readiness: 54,
    alphaWeight: 0.26,
    betaWeight: 0.74,
    pttSec: 0.162,
    mode: 'normal',
  },
};

/**
 * Monitor Display Themes
 * Carefully tuned color tokens for clinical legibility, phosphor glow, and thermal paper accuracy.
 */
const DISPLAY_THEMES = {
  obsidian: {
    id: 'obsidian',
    name: 'Clinical Phosphor Obsidian',
    shortName: 'Phosphor Obsidian',
    isLight: false,
    appBg: 'bg-[#05080D] text-slate-100',
    headerBg: 'bg-[#090E16]/95 border-slate-800/90',
    cardBg: 'bg-[#0A1019] border-slate-800/80',
    subCardBg: 'bg-[#0F1724]/90 border-slate-800/80',
    mutedText: 'text-slate-400',
    canvasBg: '#060A10',
    gridMinor: 'rgba(16, 185, 129, 0.055)',
    gridMajor: 'rgba(16, 185, 129, 0.14)',
    dividerColor: 'rgba(148, 163, 184, 0.14)',
    ecgColor: '#10B981',
    ecgGlow: 'rgba(16, 185, 129, 0.55)',
    pvcColor: '#F59E0B',
    ppgColor: '#06B6D4',
    ppgGlow: 'rgba(6, 182, 212, 0.45)',
    eegColor: '#A78BFA',
    eegGlow: 'rgba(167, 139, 250, 0.42)',
    poincareAxis: 'rgba(148, 163, 184, 0.22)',
    poincareText: '#64748B',
    poincareDot: '#10B981',
    poincareEllipseStroke: 'rgba(6, 182, 212, 0.65)',
    poincareEllipseFill: 'rgba(6, 182, 212, 0.11)',
    hudText: '#E2E8F0',
    hudSubtext: '#94A3B8',
    accentPill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  whoop: {
    id: 'whoop',
    name: 'Whoop Performance Slate',
    shortName: 'Whoop Slate',
    isLight: false,
    appBg: 'bg-[#0B0E14] text-zinc-100',
    headerBg: 'bg-[#10141D]/95 border-zinc-800/90',
    cardBg: 'bg-[#121722] border-zinc-800/85',
    subCardBg: 'bg-[#181F2E]/90 border-zinc-800/85',
    mutedText: 'text-zinc-400',
    canvasBg: '#0C1018',
    gridMinor: 'rgba(0, 229, 255, 0.045)',
    gridMajor: 'rgba(0, 229, 255, 0.11)',
    dividerColor: 'rgba(161, 161, 170, 0.14)',
    ecgColor: '#00F59B',
    ecgGlow: 'rgba(0, 245, 155, 0.5)',
    pvcColor: '#FF6B4A',
    ppgColor: '#00E5FF',
    ppgGlow: 'rgba(0, 229, 255, 0.45)',
    eegColor: '#C084FC',
    eegGlow: 'rgba(192, 132, 252, 0.4)',
    poincareAxis: 'rgba(161, 161, 170, 0.22)',
    poincareText: '#71717A',
    poincareDot: '#00F59B',
    poincareEllipseStroke: 'rgba(0, 229, 255, 0.65)',
    poincareEllipseFill: 'rgba(0, 229, 255, 0.12)',
    hudText: '#F4F4F5',
    hudSubtext: '#A1A1AA',
    accentPill: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  },
  paper: {
    id: 'paper',
    name: 'Medical ECG Chart Paper',
    shortName: 'ECG Chart Paper',
    isLight: true,
    appBg: 'bg-[#F3ECE7] text-stone-900',
    headerBg: 'bg-[#FAF5F2]/95 border-rose-200/80',
    cardBg: 'bg-[#FCF8F6] border-rose-200/80 shadow-sm',
    subCardBg: 'bg-[#F5ECE7]/90 border-rose-200/75',
    mutedText: 'text-stone-500',
    canvasBg: '#FDF6F3',
    gridMinor: 'rgba(225, 95, 95, 0.16)',
    gridMajor: 'rgba(215, 70, 70, 0.34)',
    dividerColor: 'rgba(185, 28, 28, 0.20)',
    ecgColor: '#111827',
    ecgGlow: 'rgba(17, 24, 39, 0.14)',
    pvcColor: '#DC2626',
    ppgColor: '#0284C7',
    ppgGlow: 'rgba(2, 132, 199, 0.16)',
    eegColor: '#6D28D9',
    eegGlow: 'rgba(109, 40, 217, 0.16)',
    poincareAxis: 'rgba(185, 28, 28, 0.22)',
    poincareText: '#78716C',
    poincareDot: '#DC2626',
    poincareEllipseStroke: 'rgba(2, 132, 199, 0.72)',
    poincareEllipseFill: 'rgba(2, 132, 199, 0.12)',
    hudText: '#1C1917',
    hudSubtext: '#57534E',
    accentPill: 'bg-rose-600/10 text-rose-800 border-rose-600/25',
  },
};

/**
 * Mathematical Gaussian kernel for clinical P-QRS-T morphology
 */
function gaussian(x, mu, sigma, amp) {
  const z = (x - mu) / sigma;
  return amp * Math.exp(-0.5 * z * z);
}

/**
 * Evaluates Lead-II ECG potential (in mV) for normalized cardiac phase phi in [0, 1).
 * Models both Normal Sinus Rhythm and Premature Ventricular Contraction (PVC).
 */
function evaluateEcgWaveform(phi, beatType) {
  if (beatType === 'premature') {
    // Premature Ventricular Contraction (PVC):
    // Absent P-wave, wide bizarre notched QRS complex, discordant T-wave
    const earlyNotch = gaussian(phi, 0.245, 0.021, 0.44);
    const deepWideQrs = gaussian(phi, 0.325, 0.029, -1.26);
    const lateNotch = gaussian(phi, 0.405, 0.023, 0.36);
    const discordantT = gaussian(phi, 0.62, 0.054, 0.46);
    return earlyNotch + deepWideQrs + lateNotch + discordantT;
  }

  // Normal Sinus Complex (P -> Q -> R -> S -> ST -> T)
  const pWave = gaussian(phi, 0.16, 0.024, 0.14);
  const qWave = gaussian(phi, 0.286, 0.0085, -0.14);
  const rWave = gaussian(phi, 0.32, 0.0105, 1.16);
  const sWave = gaussian(phi, 0.354, 0.0095, -0.26);
  const tWave = gaussian(phi, 0.56, 0.042, 0.31);
  return pWave + qWave + rWave + sWave + tWave;
}

/**
 * Evaluates PPG optical arterial pulse wave from active pulse events.
 * Includes systolic upstroke, dicrotic notch (aortic valve closure), and diastolic wave.
 */
function evaluatePpgWaveform(simTime, activePulses) {
  let sum = -0.28; // baseline offset for visual centering
  for (let i = 0; i < activePulses.length; i++) {
    const p = activePulses[i];
    const tau = simTime - p.onset;
    if (tau >= 0 && tau <= p.duration) {
      const u = tau / p.duration;
      // Gamma-variate systolic peak centered around u = 0.21
      const ratio = u / 0.21;
      const systolic = 1.08 * (ratio * ratio) * Math.exp(2.0 * (1.0 - ratio));
      // Dicrotic notch indentation at u = 0.42 + diastolic reflection wave at u = 0.54
      const notch = -0.15 * Math.exp(-0.5 * Math.pow((u - 0.42) / 0.032, 2));
      const diastolic = 0.29 * Math.exp(-0.5 * Math.pow((u - 0.54) / 0.085, 2));
      sum += p.amp * (systolic + notch + diastolic);
    }
  }
  return sum;
}

/**
 * Evaluates Dual-Band EEG neural oscillation (Alpha 8-12Hz vs. Beta 13-30Hz)
 */
function evaluateEegWaveform(simTime, alphaWeight, betaWeight) {
  // Alpha spindles (~10.2 Hz modulated by slow 0.35 Hz envelope)
  const spindleEnv = 0.72 + 0.28 * Math.sin(2 * Math.PI * 0.35 * simTime);
  const alpha =
    spindleEnv *
    (0.68 * Math.sin(2 * Math.PI * 10.1 * simTime) +
      0.32 * Math.sin(2 * Math.PI * 11.4 * simTime + 0.9));

  // Beta desynchronized fast activity (16-24 Hz)
  const beta =
    0.58 * Math.sin(2 * Math.PI * 17.8 * simTime + 0.4) +
    0.42 * Math.sin(2 * Math.PI * 23.4 * simTime + 1.7);

  // Subtle underlying Theta rhythm (~6 Hz)
  const theta = 0.16 * Math.sin(2 * Math.PI * 6.1 * simTime);

  return alphaWeight * alpha * 0.85 + betaWeight * beta * 0.72 + theta;
}

/**
 * Respiratory waveform & phase helper (supports standard sinusoidal & 4-7-8 Vagal pattern)
 */
function evaluateRespiration(simTime, respRate, mode) {
  if (mode === 'vagal478') {
    // 19-second cycle: 4s inhale (0..4), 7s hold (4..11), 8s exhale (11..19)
    const cycle = 19.0;
    const t = ((simTime % cycle) + cycle) % cycle;
    if (t < 4.0) {
      const p = t / 4.0;
      return {
        phaseLabel: 'INHALE (4s)',
        progress: p,
        rsaWave: Math.sin((Math.PI / 2) * p), // rises 0 -> 1
      };
    }
    if (t < 11.0) {
      const p = (t - 4.0) / 7.0;
      return {
        phaseLabel: 'HOLD (7s)',
        progress: p,
        rsaWave: 1.0 - 0.15 * p, // sustained high vagal tone
      };
    }
    const p = (t - 11.0) / 8.0;
    return {
      phaseLabel: 'EXHALE (8s)',
      progress: p,
      rsaWave: Math.cos(Math.PI * p) * 0.92, // smooth deep decline +1 -> -0.92
    };
  }

  const freqHz = respRate / 60.0;
  const phase = (simTime * freqHz) % 1.0;
  const isInhale = phase < 0.44;
  return {
    phaseLabel: isInhale ? 'INHALE' : 'EXHALE',
    progress: isInhale ? phase / 0.44 : (phase - 0.44) / 0.56,
    rsaWave: Math.sin(2 * Math.PI * phase),
  };
}

/**
 * Computes clinical HRV metrics (RMSSD, SDNN, SD1, SD2) from R-R intervals in ms
 */
function computeHrvMetrics(rrList) {
  if (!rrList || rrList.length < 2) {
    return { rmssd: 74, sdnn: 68, sd1: 52, sd2: 81, meanRr: 882 };
  }
  const n = rrList.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += rrList[i];
  const meanRr = sum / n;

  let sqDiffSum = 0;
  for (let i = 0; i < n - 1; i++) {
    const diff = rrList[i + 1] - rrList[i];
    sqDiffSum += diff * diff;
  }
  const rmssd = Math.sqrt(sqDiffSum / (n - 1));

  let varSum = 0;
  for (let i = 0; i < n; i++) {
    const d = rrList[i] - meanRr;
    varSum += d * d;
  }
  const sdnn = Math.sqrt(varSum / n);

  const sd1 = rmssd / Math.SQRT2;
  const sd2Squared = Math.max(25, 2 * sdnn * sdnn - 0.5 * rmssd * rmssd);
  const sd2 = Math.sqrt(sd2Squared);

  return {
    rmssd: Math.round(rmssd),
    sdnn: Math.round(sdnn),
    sd1: Math.round(sd1),
    sd2: Math.round(sd2),
    meanRr: Math.round(meanRr),
  };
}

/**
 * Formats timestamp as HH:MM:SS
 */
function formatClockTime(date = new Date()) {
  return date.toTimeString().split(' ')[0];
}

/**
 * Load persisted user settings from localStorage safely
 */
function loadSavedPrefs() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default function App() {
  const saved = useMemo(() => loadSavedPrefs(), []);

  // Core UI & Telemetry Preferences (persisted in localStorage)
  const [activeStateId, setActiveStateId] = useState(
    saved?.stateId && PHYSIOLOGICAL_STATES[saved.stateId] ? saved.stateId : 'resting'
  );
  const [themeId, setThemeId] = useState(
    saved?.themeId && DISPLAY_THEMES[saved.themeId] ? saved.themeId : 'obsidian'
  );
  const [isPlaying, setIsPlaying] = useState(true);
  const [sweepSpeed, setSweepSpeed] = useState(saved?.sweepSpeed === 50 ? 50 : 25);
  const [signalGain, setSignalGain] = useState(
    [0.75, 1.0, 1.5].includes(saved?.signalGain) ? saved.signalGain : 1.0
  );
  const [filterMode, setFilterMode] = useState(
    saved?.filterMode === 'raw' ? 'raw' : 'clinical'
  );
  const [channels, setChannels] = useState(
    saved?.channels && typeof saved.channels === 'object'
      ? {
          ecg: saved.channels.ecg !== false,
          ppg: saved.channels.ppg !== false,
          eeg: saved.channels.eeg !== false,
        }
      : { ecg: true, ppg: true, eeg: true }
  );
  const [soundEnabled, setSoundEnabled] = useState(
    typeof saved?.soundEnabled === 'boolean' ? saved.soundEnabled : true
  );

  // Live Telemetry Vitals State (updated smoothly on R-wave peaks & periodic ticks)
  const initialProfile = PHYSIOLOGICAL_STATES[activeStateId];
  const [vitals, setVitals] = useState({
    bpm: initialProfile.targetBpm,
    rmssd: 74,
    spo2: initialProfile.spo2,
    perfusionIndex: initialProfile.perfusionIndex,
    respRate: initialProfile.respRate,
    respPhaseLabel: 'INHALE',
    respProgress: 0.35,
    readiness: initialProfile.readiness,
    alphaPct: Math.round(initialProfile.alphaWeight * 100),
    betaPct: Math.round(initialProfile.betaWeight * 100),
    pttMs: Math.round(initialProfile.pttSec * 1000),
    sd1: 52,
    sd2: 81,
    beatCount: 38,
  });

  // Pulsing heart icon state synchronized with R-wave peak detection
  const [heartPulseActive, setHeartPulseActive] = useState(false);

  // PVC Ectopic Beat Clinical Alert Banner & Counter
  const [pvcBanner, setPvcBanner] = useState(null);
  const [pvcCount, setPvcCount] = useState(0);

  // Export Modal State
  const [exportOpen, setExportOpen] = useState(false);
  const [exportTab, setExportTab] = useState('jsx');
  const [copied, setCopied] = useState(false);

  // Clinical & Wearable Telemetry Event Log
  const [eventLog, setEventLog] = useState(() => [
    {
      id: 'init-1',
      time: formatClockTime(),
      severity: 'NOMINAL',
      title: 'Multi-Lead Bio-Telemetry Stream Synchronized',
      detail: 'Lead-II ECG (500Hz), Optical PPG & Dual-Band EEG locked',
    },
    {
      id: 'init-2',
      time: formatClockTime(),
      severity: 'AUTONOMIC',
      title: `${initialProfile.label} Profile Active`,
      detail: `Target HR ${initialProfile.targetBpm} BPM · Vagal RSA coherence verified`,
    },
  ]);

  // Refs for Canvas elements & 60fps simulation engine
  const mainCanvasRef = useRef(null);
  const poincareCanvasRef = useRef(null);
  const audioCtxRef = useRef(null);
  const pulseTimeoutRef = useRef(null);
  const bannerTimeoutRef = useRef(null);

  // Keep latest reactive settings in refs for lock-free 60fps animation access
  const settingsRef = useRef({
    activeStateId,
    themeId,
    isPlaying,
    sweepSpeed,
    signalGain,
    filterMode,
    channels,
    soundEnabled,
  });

  useEffect(() => {
    settingsRef.current = {
      activeStateId,
      themeId,
      isPlaying,
      sweepSpeed,
      signalGain,
      filterMode,
      channels,
      soundEnabled,
    };
  }, [
    activeStateId,
    themeId,
    isPlaying,
    sweepSpeed,
    signalGain,
    filterMode,
    channels,
    soundEnabled,
  ]);

  // Persist user preferences to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          stateId: activeStateId,
          themeId,
          sweepSpeed,
          signalGain,
          filterMode,
          channels,
          soundEnabled,
        })
      );
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [activeStateId, themeId, sweepSpeed, signalGain, filterMode, channels, soundEnabled]);

  /**
   * Append entry to Clinical Event Log (keeps latest 35 entries)
   */
  const pushEventLog = useCallback((severity, title, detail) => {
    setEventLog((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        time: formatClockTime(),
        severity,
        title,
        detail,
      },
      ...prev.slice(0, 34),
    ]);
  }, []);

  /**
   * Native Web Audio API Synthesizer for Systolic R-Wave Pulse & PVC Alert Chime
   */
  const playClinicalAudio = useCallback((type = 'systolic') => {
    if (!settingsRef.current.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (ctx.state !== 'running') return;

      const now = ctx.currentTime;

      if (type === 'pvc_alert') {
        // Crisp two-tone clinical telemetry advisory chime
        const freqs = [987.77, 1318.51]; // B5 -> E6
        freqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.09);

          gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.09 + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.22);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.09);
          osc.stop(now + idx * 0.09 + 0.24);
        });
        return;
      }

      // Subtle, soft ICU monitor R-wave systolic pulse tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(type === 'pvc_beat' ? 520 : 784, now); // G5 normal, lower pitch for PVC

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(type === 'pvc_beat' ? 0.038 : 0.022, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    } catch {
      // Fail silently if audio hardware unavailable
    }
  }, []);

  // Unlock AudioContext automatically on first user click/keydown
  useEffect(() => {
    const unlockAudio = () => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        if (audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current.resume().catch(() => {});
        }
      } catch {
        // Ignore
      }
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  /**
   * Core Real-Time Physiological Simulation Engine State (held in ref for 60fps lock-free rendering)
   */
  const simRef = useRef(null);

  // Initialize simulation engine once & pre-seed Frame 1 data so monitor is rich & alive immediately
  if (!simRef.current) {
    const startProfile = PHYSIOLOGICAL_STATES[activeStateId];
    const buffer = new Array(MAX_BUFFER_COLS);
    for (let i = 0; i < MAX_BUFFER_COLS; i++) {
      buffer[i] = { ecg: 0, ppg: -0.28, eeg: 0, isPvc: false, valid: false };
    }

    const sim = {
      simTime: 0,
      sweepPx: 0,
      lastFrameTs: null,
      uiSyncAccum: 0,
      // Smoothly interpolated physiological parameters
      currBpm: startProfile.targetBpm,
      currRespRate: startProfile.respRate,
      currRsaAmp: startProfile.rsaAmplitudeMs,
      currJitter: startProfile.jitterMs,
      currSpo2: startProfile.spo2,
      currPi: startProfile.perfusionIndex,
      currReadiness: startProfile.readiness,
      currAlpha: startProfile.alphaWeight,
      currBeta: startProfile.betaWeight,
      currPtt: startProfile.pttSec,
      // Cardiac cycle oscillator state
      beatPhase: 0.12,
      currentRrSec: 60 / startProfile.targetBpm,
      beatType: 'normal', // 'normal' | 'premature' | 'compensatory'
      rWaveTriggeredThisBeat: false,
      pvcQueued: false,
      // PPG pulse queue & Poincaré R-R history
      activePulses: [],
      rrHistory: [], // items: { rrMs: number, isPvc: boolean }
      buffer,
    };

    // Helper to step simulation by dt seconds (used both for Frame 1 pre-fill and 60fps loop)
    sim.step = (dt, emitLiveEffects) => {
      const profile = PHYSIOLOGICAL_STATES[settingsRef.current.activeStateId];
      // Exponential smoothing toward target state parameters (realistic autonomic ramp)
      const alphaSmooth = 1 - Math.exp(-dt * 1.45);
      sim.currBpm += (profile.targetBpm - sim.currBpm) * alphaSmooth;
      sim.currRespRate += (profile.respRate - sim.currRespRate) * alphaSmooth;
      sim.currRsaAmp += (profile.rsaAmplitudeMs - sim.currRsaAmp) * alphaSmooth;
      sim.currJitter += (profile.jitterMs - sim.currJitter) * alphaSmooth;
      sim.currSpo2 += (profile.spo2 - sim.currSpo2) * alphaSmooth;
      sim.currPi += (profile.perfusionIndex - sim.currPi) * alphaSmooth;
      sim.currReadiness += (profile.readiness - sim.currReadiness) * alphaSmooth;
      sim.currAlpha += (profile.alphaWeight - sim.currAlpha) * alphaSmooth;
      sim.currBeta += (profile.betaWeight - sim.currBeta) * alphaSmooth;
      sim.currPtt += (profile.pttSec - sim.currPtt) * alphaSmooth;

      sim.simTime += dt;
      sim.beatPhase += dt / sim.currentRrSec;

      // Check for R-wave peak crossing at phi = 0.32
      if (!sim.rWaveTriggeredThisBeat && sim.beatPhase >= 0.32) {
        sim.rWaveTriggeredThisBeat = true;
        const rrMs = Math.round(sim.currentRrSec * 1000);
        const isPvcBeat = sim.beatType === 'premature';
        const isCompBeat = sim.beatType === 'compensatory';

        sim.rrHistory.push({ rrMs, isPvc: isPvcBeat || isCompBeat });
        if (sim.rrHistory.length > MAX_POINCARE_BEATS) {
          sim.rrHistory.shift();
        }

        // Schedule coupled PPG optical pulse delayed by Pulse Transit Time (PTT)
        const strokeAmp = isPvcBeat ? 0.46 : isCompBeat ? 1.18 : 1.0;
        const pulseDur = Math.min(0.75, Math.max(0.32, sim.currentRrSec * 0.85));
        sim.activePulses.push({
          onset: sim.simTime + sim.currPtt,
          amp: strokeAmp,
          duration: pulseDur,
        });
        // Prune expired PPG pulses
        while (
          sim.activePulses.length > 0 &&
          sim.simTime - sim.activePulses[0].onset > sim.activePulses[0].duration + 0.2
        ) {
          sim.activePulses.shift();
        }

        if (emitLiveEffects) {
          playClinicalAudio(isPvcBeat ? 'pvc_beat' : 'systolic');
          setHeartPulseActive(true);
          if (pulseTimeoutRef.current) clearTimeout(pulseTimeoutRef.current);
          pulseTimeoutRef.current = setTimeout(() => setHeartPulseActive(false), 160);

          const hrvStats = computeHrvMetrics(sim.rrHistory.map((d) => d.rrMs));
          const instantBpm = Math.round(60000 / Math.max(280, rrMs));
          // Blend instantaneous beat BPM with smooth physiological trend for realistic telemetry
          const displayBpm = Math.round(instantBpm * 0.45 + sim.currBpm * 0.55);

          setVitals((prev) => ({
            ...prev,
            bpm: displayBpm,
            rmssd: hrvStats.rmssd,
            sd1: hrvStats.sd1,
            sd2: hrvStats.sd2,
            spo2: Math.round(sim.currSpo2),
            perfusionIndex: Number(sim.currPi.toFixed(1)),
            respRate: Number(sim.currRespRate.toFixed(1)),
            readiness: Math.round(sim.currReadiness),
            alphaPct: Math.round(sim.currAlpha * 100),
            betaPct: Math.round(sim.currBeta * 100),
            pttMs: Math.round(sim.currPtt * 1000),
            beatCount: prev.beatCount + 1,
          }));
        }
      }

      // Wrap cardiac phase to next beat & compute next R-R interval
      if (sim.beatPhase >= 1.0) {
        sim.beatPhase -= 1.0;
        sim.rWaveTriggeredThisBeat = false;

        const baseRrMs = 60000 / sim.currBpm;

        if (sim.pvcQueued && sim.beatType === 'normal') {
          // Inject Premature Ventricular Contraction (short coupling interval)
          sim.pvcQueued = false;
          sim.beatType = 'premature';
          const pvcRrMs = Math.max(300, Math.min(540, baseRrMs * 0.58));
          sim.currentRrSec = pvcRrMs / 1000;
        } else if (sim.beatType === 'premature') {
          // Full compensatory pause following PVC
          sim.beatType = 'compensatory';
          const compRrMs = Math.min(1480, baseRrMs * 1.42);
          sim.currentRrSec = compRrMs / 1000;
        } else {
          // Normal sinus beat with Respiratory Sinus Arrhythmia + vagal jitter
          sim.beatType = 'normal';
          const resp = evaluateRespiration(sim.simTime, sim.currRespRate, profile.mode);
          // Inspiration shortens R-R interval; expiration lengthens R-R interval
          const rsaShiftMs = -sim.currRsaAmp * resp.rsaWave;
          // Pseudo-Gaussian stochastic autonomic jitter
          const u1 = Math.random() || 0.5;
          const u2 = Math.random() || 0.5;
          const randNorm = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
          const jitterShiftMs = randNorm * sim.currJitter;

          const nextRrMs = Math.max(310, Math.min(1420, baseRrMs + rsaShiftMs + jitterShiftMs));
          sim.currentRrSec = nextRrMs / 1000;
        }
      }

      // Compute raw/filtered channel values at current instant
      let ecgVal = evaluateEcgWaveform(sim.beatPhase, sim.beatType);
      let ppgVal = evaluatePpgWaveform(sim.simTime, sim.activePulses);
      let eegVal = evaluateEegWaveform(sim.simTime, sim.currAlpha, sim.currBeta);

      // Apply unfiltered wearable sensor noise if in 'raw' mode
      if (settingsRef.current.filterMode === 'raw') {
        const wander = 0.14 * Math.sin(2 * Math.PI * 0.24 * sim.simTime);
        const hum60Hz = 0.045 * Math.sin(2 * Math.PI * 60.0 * sim.simTime);
        const microNoise = (Math.random() - 0.5) * 0.06;
        ecgVal += wander + hum60Hz + microNoise;
        ppgVal += 0.07 * Math.sin(2 * Math.PI * 0.31 * sim.simTime) + (Math.random() - 0.5) * 0.035;
        eegVal += 0.15 * Math.sin(2 * Math.PI * 50.0 * sim.simTime) + (Math.random() - 0.5) * 0.12;
      }

      return {
        ecg: ecgVal,
        ppg: ppgVal,
        eeg: eegVal,
        isPvc: sim.beatType === 'premature',
      };
    };

    // Pre-populate 38 beats & 680 columns of sweeping trace so Frame 1 is dense & alive!
    const prefillCols = 680;
    const pxPerSecInit = 135;
    const dtPerCol = 1 / pxPerSecInit;
    for (let c = 0; c < prefillCols; c++) {
      const sample = sim.step(dtPerCol, false);
      sim.buffer[c] = { ...sample, valid: true };
    }
    sim.sweepPx = prefillCols;

    simRef.current = sim;
  }

  /**
   * Handle Physiological State Change
   */
  const handleSelectState = useCallback(
    (stateId) => {
      const target = PHYSIOLOGICAL_STATES[stateId];
      if (!target) return;
      setActiveStateId(stateId);
      pushEventLog(
        'AUTONOMIC',
        `Transitioning to ${target.label}`,
        `${target.subtitle} (Target ${target.targetBpm} BPM)`
      );
    },
    [pushEventLog]
  );

  /**
   * Inject Ectopic PVC Beat onto live ECG trace
   */
  const handleInjectPvc = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    sim.pvcQueued = true;
    if (!isPlaying) setIsPlaying(true);

    const nextCount = pvcCount + 1;
    setPvcCount(nextCount);
    playClinicalAudio('pvc_alert');

    const alertInfo = {
      id: Date.now(),
      time: formatClockTime(),
      count: nextCount,
      couplingPct: '58%',
    };
    setPvcBanner(alertInfo);
    if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
    bannerTimeoutRef.current = setTimeout(() => {
      setPvcBanner(null);
    }, 5200);

    pushEventLog(
      'ECTOPIC PVC',
      'PVC Ectopic Beat Detected (Lead-II)',
      `Premature ventricular depolarization (58% R-R coupling) + full compensatory pause`
    );
  }, [isPlaying, pvcCount, playClinicalAudio, pushEventLog]);

  /**
   * Clear / Reset Sweep Strip
   */
  const handleResetStrip = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    for (let i = 0; i < MAX_BUFFER_COLS; i++) {
      sim.buffer[i].valid = false;
    }
    sim.sweepPx = 0;
    pushEventLog('NOMINAL', 'Monitor Sweep Buffer Cleared', 'Zero-baseline recalibration complete');
  }, [pushEventLog]);

  /**
   * Toggle Individual Waveform Channel Visibility (keeps at least 1 active)
   */
  const toggleChannel = useCallback((key) => {
    setChannels((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.ecg && !next.ppg && !next.eeg) {
        return prev; // Prevent disabling all channels
      }
      return next;
    });
  }, []);

  /**
   * Keyboard shortcuts: Escape to close Export Modal
   */
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && exportOpen) {
        setExportOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exportOpen]);

  /**
   * ============================================================================
   * 60FPS HIGH-DPI MULTI-CHANNEL SWEEPING CANVAS + POINCARÉ SCATTER RENDER LOOP
   * ============================================================================
   */
  useEffect(() => {
    let rafId = null;

    const renderPoincare = (theme) => {
      const canvas = poincareCanvasRef.current;
      const sim = simRef.current;
      if (!canvas || !sim) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(dpr, dpr);

      const W = rect.width;
      const H = rect.height;

      // Clear background
      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, W, H);

      const padLeft = 38;
      const padRight = 14;
      const padTop = 14;
      const padBottom = 26;
      const plotW = W - padLeft - padRight;
      const plotH = H - padTop - padBottom;

      const minMs = 280;
      const maxMs = 1320;
      const spanMs = maxMs - minMs;

      const toX = (ms) => padLeft + ((ms - minMs) / spanMs) * plotW;
      const toY = (ms) => padTop + plotH - ((ms - minMs) / spanMs) * plotH;

      // Grid lines every 200ms
      ctx.strokeStyle = theme.gridMinor;
      ctx.lineWidth = 1;
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = theme.poincareText;

      for (let ms = 400; ms <= 1200; ms += 200) {
        const gx = toX(ms);
        const gy = toY(ms);

        ctx.beginPath();
        ctx.moveTo(gx, padTop);
        ctx.lineTo(gx, padTop + plotH);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(padLeft, gy);
        ctx.lineTo(padLeft + plotW, gy);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillText(`${ms}`, gx, H - 8);

        ctx.textAlign = 'right';
        ctx.fillText(`${ms}`, padLeft - 6, gy + 3);
      }

      // Plot border
      ctx.strokeStyle = theme.poincareAxis;
      ctx.strokeRect(padLeft, padTop, plotW, plotH);

      // Identity line (RR_n = RR_{n+1})
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = theme.poincareAxis;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(toX(minMs), toY(minMs));
      ctx.lineTo(toX(maxMs), toY(maxMs));
      ctx.stroke();
      ctx.restore();

      const rrData = sim.rrHistory;
      if (rrData.length >= 2) {
        const rrValues = rrData.map((d) => d.rrMs);
        const stats = computeHrvMetrics(rrValues);

        // Draw SD1 / SD2 Recovery Ellipse centered at (meanRr, meanRr)
        const cx = toX(stats.meanRr);
        const cy = toY(stats.meanRr);
        const pxPerMsX = plotW / spanMs;
        const pxPerMsY = plotH / spanMs;
        const avgPxPerMs = (pxPerMsX + pxPerMsY) * 0.5;

        const rx = Math.max(8, stats.sd2 * 1.65 * avgPxPerMs); // along diagonal
        const ry = Math.max(5, stats.sd1 * 1.65 * avgPxPerMs); // perpendicular to diagonal

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-Math.PI / 4); // Line of identity is +45 deg in math coords -> -45 deg in canvas coords

        ctx.fillStyle = theme.poincareEllipseFill;
        ctx.strokeStyle = theme.poincareEllipseStroke;
        ctx.lineWidth = 1.35;

        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // SD1 & SD2 crosshairs inside ellipse
        ctx.strokeStyle = theme.poincareEllipseStroke;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(-rx, 0);
        ctx.lineTo(rx, 0);
        ctx.moveTo(0, -ry);
        ctx.lineTo(0, ry);
        ctx.stroke();
        ctx.restore();

        // Draw fading trajectory line connecting recent beats
        const pairCount = rrData.length - 1;
        for (let i = 0; i < pairCount; i++) {
          const ageNorm = (i + 1) / pairCount; // 0 -> 1 (newest)
          const x1 = toX(rrData[i].rrMs);
          const y1 = toY(rrData[i + 1].rrMs);

          if (i > 0) {
            const x0 = toX(rrData[i - 1].rrMs);
            const y0 = toY(rrData[i].rrMs);
            ctx.strokeStyle = theme.poincareDot;
            ctx.globalAlpha = 0.08 + ageNorm * 0.22;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }

          // Scatter dot
          const isOutlier = rrData[i].isPvc || rrData[i + 1].isPvc;
          const isLatest = i === pairCount - 1;
          ctx.globalAlpha = 0.22 + ageNorm * 0.78;
          ctx.fillStyle = isOutlier ? theme.pvcColor : theme.poincareDot;

          ctx.beginPath();
          ctx.arc(x1, y1, isLatest ? 4.4 : isOutlier ? 3.8 : 2.7, 0, Math.PI * 2);
          ctx.fill();

          if (isLatest) {
            ctx.globalAlpha = 0.35;
            ctx.beginPath();
            ctx.arc(x1, y1, 8.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1.0;
      }

      // Axis labels
      ctx.fillStyle = theme.hudSubtext;
      ctx.font = '600 9.5px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('RRₙ (ms) →', W - 12, H - 8);

      ctx.save();
      ctx.translate(11, padTop + 42);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText('RRₙ₊₁ (ms)', 0, 0);
      ctx.restore();

      ctx.restore();
    };

    const renderLoop = (timestamp) => {
      const sim = simRef.current;
      const cfg = settingsRef.current;
      const theme = DISPLAY_THEMES[cfg.themeId];
      const canvas = mainCanvasRef.current;

      if (sim && canvas) {
        if (sim.lastFrameTs === null) {
          sim.lastFrameTs = timestamp;
        }
        const rawDt = (timestamp - sim.lastFrameTs) / 1000;
        sim.lastFrameTs = timestamp;
        const dt = Math.min(0.05, Math.max(0.001, rawDt));

        // Update respiration phase bar smoothly in header (~15fps throttled)
        sim.uiSyncAccum += dt;
        if (sim.uiSyncAccum >= 0.07) {
          sim.uiSyncAccum = 0;
          const profile = PHYSIOLOGICAL_STATES[cfg.activeStateId];
          const resp = evaluateRespiration(sim.simTime, sim.currRespRate, profile.mode);
          setVitals((prev) => {
            if (
              prev.respPhaseLabel === resp.phaseLabel &&
              Math.abs(prev.respProgress - resp.progress) < 0.02
            ) {
              return prev;
            }
            return {
              ...prev,
              respPhaseLabel: resp.phaseLabel,
              respProgress: resp.progress,
            };
          });
        }

        // Resize canvas sharply for devicePixelRatio
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const targetW = Math.round(rect.width * dpr);
          const targetH = Math.round(rect.height * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const W = rect.width;
          const H = rect.height;
          const totalCols = Math.min(MAX_BUFFER_COLS - 1, Math.max(100, Math.floor(W)));

          // Advance sweeping waveform simulation if playing
          if (cfg.isPlaying) {
            const pxPerSec = cfg.sweepSpeed === 50 ? 270 : 135;
            const prevPx = sim.sweepPx;
            const nextPx = prevPx + pxPerSec * dt;
            const steps = Math.max(1, Math.ceil(nextPx - prevPx));
            const subDt = dt / steps;

            for (let s = 0; s < steps; s++) {
              const sample = sim.step(subDt, true);
              const curPx = prevPx + ((s + 1) / steps) * (nextPx - prevPx);
              const colIdx = Math.floor(curPx) % totalCols;
              sim.buffer[colIdx] = { ...sample, valid: true };

              // Clear erase bar ahead of leading sweep cursor
              for (let e = 1; e <= ERASE_BAR_COLS; e++) {
                const eraseIdx = (colIdx + e) % totalCols;
                sim.buffer[eraseIdx].valid = false;
              }
            }
            sim.sweepPx = nextPx % totalCols;
          }

          const ctx = canvas.getContext('2d');
          ctx.save();
          ctx.scale(dpr, dpr);

          // 1. Background Fill
          ctx.fillStyle = theme.canvasBg;
          ctx.fillRect(0, 0, W, H);

          // 2. Medical Millimeter Graticule Grid (Minor 1mm & Major 5mm squares)
          const minorStep = cfg.sweepSpeed === 50 ? 10 : 8;
          const majorStep = minorStep * 5;

          ctx.lineWidth = 1;
          ctx.strokeStyle = theme.gridMinor;
          ctx.beginPath();
          for (let x = 0; x <= W; x += minorStep) {
            ctx.moveTo(x + 0.5, 0);
            ctx.lineTo(x + 0.5, H);
          }
          for (let y = 0; y <= H; y += minorStep) {
            ctx.moveTo(0, y + 0.5);
            ctx.lineTo(W, y + 0.5);
          }
          ctx.stroke();

          ctx.strokeStyle = theme.gridMajor;
          ctx.beginPath();
          for (let x = 0; x <= W; x += majorStep) {
            ctx.moveTo(x + 0.5, 0);
            ctx.lineTo(x + 0.5, H);
          }
          for (let y = 0; y <= H; y += majorStep) {
            ctx.moveTo(0, y + 0.5);
            ctx.lineTo(W, y + 0.5);
          }
          ctx.stroke();

          // 3. Determine active visible channels & allocate vertical bands
          const activeList = [];
          if (cfg.channels.ecg) {
            activeList.push({
              key: 'ecg',
              code: 'II',
              name: 'LEAD-II ECG',
              unit: `${cfg.signalGain.toFixed(2)}x · 25mm/mV`,
              color: theme.ecgColor,
              glow: theme.ecgGlow,
              scale: 0.34,
              offsetY: 0.14,
            });
          }
          if (cfg.channels.ppg) {
            activeList.push({
              key: 'ppg',
              code: 'PLETH',
              name: 'PPG OPTICAL PULSE',
              unit: `SpO₂ ${Math.round(sim.currSpo2)}% · PTT ${Math.round(sim.currPtt * 1000)}ms`,
              color: theme.ppgColor,
              glow: theme.ppgGlow,
              scale: 0.31,
              offsetY: 0.04,
            });
          }
          if (cfg.channels.eeg) {
            activeList.push({
              key: 'eeg',
              code: 'EEG',
              name: 'DUAL-BAND EEG (α/β)',
              unit: `α ${Math.round(sim.currAlpha * 100)}% / β ${Math.round(sim.currBeta * 100)}%`,
              color: theme.eegColor,
              glow: theme.eegGlow,
              scale: 0.25,
              offsetY: 0.0,
            });
          }

          const numBands = Math.max(1, activeList.length);
          const bandH = H / numBands;
          const headCol = Math.floor(sim.sweepPx) % totalCols;

          activeList.forEach((ch, idx) => {
            const topY = idx * bandH;
            const centerY = topY + bandH * (0.5 + ch.offsetY);
            const ampPx = bandH * ch.scale * cfg.signalGain;

            // Channel horizontal separator
            if (idx > 0) {
              ctx.strokeStyle = theme.dividerColor;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(0, topY + 0.5);
              ctx.lineTo(W, topY + 0.5);
              ctx.stroke();
            }

            // Draw sweeping waveform trace
            ctx.save();
            ctx.lineWidth = ch.key === 'ecg' ? 2.1 : 1.85;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.shadowColor = ch.glow;
            ctx.shadowBlur = theme.isLight ? 0 : 7;

            let segmentOpen = false;
            let currentStroke = ch.color;
            ctx.strokeStyle = currentStroke;
            ctx.beginPath();

            for (let col = 0; col < totalCols; col++) {
              const slot = sim.buffer[col];
              if (!slot || !slot.valid) {
                if (segmentOpen) {
                  ctx.stroke();
                  segmentOpen = false;
                }
                continue;
              }

              const desiredStroke =
                ch.key === 'ecg' && slot.isPvc ? theme.pvcColor : ch.color;

              const val = slot[ch.key];
              const y = centerY - val * ampPx;

              if (!segmentOpen) {
                currentStroke = desiredStroke;
                ctx.strokeStyle = currentStroke;
                ctx.beginPath();
                ctx.moveTo(col, y);
                segmentOpen = true;
              } else if (desiredStroke !== currentStroke) {
                ctx.lineTo(col, y);
                ctx.stroke();
                currentStroke = desiredStroke;
                ctx.strokeStyle = currentStroke;
                ctx.beginPath();
                ctx.moveTo(col, y);
              } else {
                ctx.lineTo(col, y);
              }
            }
            if (segmentOpen) {
              ctx.stroke();
            }
            ctx.restore();

            // Glowing Leading Phosphor Cursor Dot at sweep head
            const headSlot = sim.buffer[headCol];
            if (headSlot && headSlot.valid) {
              const headY = centerY - headSlot[ch.key] * ampPx;
              const dotColor =
                ch.key === 'ecg' && headSlot.isPvc ? theme.pvcColor : ch.color;

              ctx.save();
              ctx.fillStyle = dotColor;
              ctx.shadowColor = dotColor;
              ctx.shadowBlur = theme.isLight ? 4 : 14;
              ctx.beginPath();
              ctx.arc(headCol, headY, 3.6, 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath();
              ctx.arc(headCol, headY, 1.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            // Left-side Clinical Channel Badge HUD
            ctx.save();
            const pillX = 12;
            const pillY = topY + 10;
            ctx.fillStyle = theme.isLight
              ? 'rgba(253, 246, 243, 0.88)'
              : 'rgba(6, 10, 16, 0.78)';
            ctx.fillRect(pillX - 4, pillY - 2, 224, 22);

            ctx.fillStyle = ch.color;
            ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.fillText(ch.code, pillX + 2, pillY + 12);

            ctx.fillStyle = theme.hudText;
            ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
            ctx.fillText(ch.name, pillX + 44, pillY + 12);

            // Right-side Channel Calibration Readout
            ctx.textAlign = 'right';
            ctx.fillStyle = theme.hudSubtext;
            ctx.font = '500 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.fillText(ch.unit, W - 14, pillY + 12);
            ctx.restore();
          });

          // Subtle vertical sweep cursor guide line
          ctx.save();
          ctx.strokeStyle = theme.isLight
            ? 'rgba(17, 24, 39, 0.14)'
            : 'rgba(255, 255, 255, 0.12)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(headCol + 0.5, 0);
          ctx.lineTo(headCol + 0.5, H);
          ctx.stroke();
          ctx.restore();

          ctx.restore();
        }

        // Render HRV Poincaré Scatter Sub-Canvas
        renderPoincare(theme);
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (pulseTimeoutRef.current) clearTimeout(pulseTimeoutRef.current);
      if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
    };
  }, []);

  const theme = DISPLAY_THEMES[themeId];
  const activeProfile = PHYSIOLOGICAL_STATES[activeStateId];

  // Autonomic HRV badge classification
  const hrvClassification =
    vitals.rmssd >= 65
      ? { label: 'Optimal Recovery', color: 'text-emerald-400' }
      : vitals.rmssd >= 35
      ? { label: 'Balanced Tone', color: 'text-cyan-400' }
      : { label: 'Sympathetic Load', color: 'text-amber-400' };

  /**
   * Generate Copy-Ready Code/JSON for Export Modal
   */
  const exportedContent = useMemo(() => {
    if (exportTab === 'json') {
      const rrList = simRef.current
        ? simRef.current.rrHistory.map((d) => d.rrMs)
        : [880, 892, 865, 904];
      const payload = {
        device: 'PulseWave BioLab Telemetry Engine v2.4',
        timestamp: new Date().toISOString(),
        physiologicalState: {
          id: activeProfile.id,
          label: activeProfile.label,
          autonomicClassification: activeProfile.badge,
        },
        vitals: {
          heartRateBpm: vitals.bpm,
          hrvRmssdMs: vitals.rmssd,
          poincareSd1Ms: vitals.sd1,
          poincareSd2Ms: vitals.sd2,
          spo2Pct: vitals.spo2,
          perfusionIndexPct: vitals.perfusionIndex,
          respirationBrpm: vitals.respRate,
          readinessScore: vitals.readiness,
          pulseTransitTimeMs: vitals.pttMs,
          eegSpectralBalance: {
            alphaPct: vitals.alphaPct,
            betaPct: vitals.betaPct,
          },
        },
        monitorCalibration: {
          theme: theme.id,
          sweepSpeedMmPerSec: sweepSpeed,
          signalGain: signalGain,
          filterMode: filterMode,
          activeChannels: channels,
        },
        rrIntervalsMs: rrList,
        recentEvents: eventLog.slice(0, 8),
      };
      return JSON.stringify(payload, null, 2);
    }

    // React <BioMonitor /> Standalone Canvas Component JSX
    return `import React, { useEffect, useRef } from 'react';

/**
 * <BioMonitor /> — Self-Contained High-DPI Physiological Waveform Monitor
 * Generated by PulseWave BioLab (${theme.name})
 */
export function BioMonitor({
  bpm = ${vitals.bpm},
  sweepSpeed = ${sweepSpeed}, // 25 or 50 mm/s
  gain = ${signalGain},
  showEcg = ${channels.ecg},
  showPpg = ${channels.ppg},
  showEeg = ${channels.eeg},
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId;
    let t = 0;
    let sweepX = 0;
    let lastTs = performance.now();
    const buffer = new Array(2000).fill(null);

    const gaussian = (x, mu, sigma, amp) => {
      const z = (x - mu) / sigma;
      return amp * Math.exp(-0.5 * z * z);
    };

    const evalEcg = (phi) =>
      gaussian(phi, 0.16, 0.024, 0.14) +
      gaussian(phi, 0.286, 0.0085, -0.14) +
      gaussian(phi, 0.32, 0.0105, 1.16) +
      gaussian(phi, 0.354, 0.0095, -0.26) +
      gaussian(phi, 0.56, 0.042, 0.31);

    const evalPpg = (phi) => {
      const u = (phi + 0.82) % 1;
      const r = u / 0.21;
      return (
        1.05 * r * r * Math.exp(2 * (1 - r)) -
        0.15 * Math.exp(-0.5 * Math.pow((u - 0.42) / 0.032, 2)) +
        0.28 * Math.exp(-0.5 * Math.pow((u - 0.54) / 0.085, 2)) -
        0.28
      );
    };

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.round(rect.width * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      const W = rect.width;
      const H = rect.height;
      const cols = Math.max(100, Math.floor(W));
      const pxPerSec = sweepSpeed === 50 ? 270 : 135;
      const nextX = sweepX + pxPerSec * dt;
      const steps = Math.max(1, Math.ceil(nextX - sweepX));

      for (let s = 0; s < steps; s++) {
        t += dt / steps;
        const phi = (t * (bpm / 60)) % 1;
        const col = Math.floor(sweepX + ((s + 1) / steps) * (nextX - sweepX)) % cols;
        buffer[col] = {
          ecg: evalEcg(phi),
          ppg: evalPpg(phi),
          eeg: 0.65 * Math.sin(2 * Math.PI * 10.2 * t) + 0.35 * Math.sin(2 * Math.PI * 19.5 * t),
        };
        for (let e = 1; e <= 24; e++) buffer[(col + e) % cols] = null;
      }
      sweepX = nextX % cols;

      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '${theme.canvasBg}';
      ctx.fillRect(0, 0, W, H);

      const tracks = [
        showEcg && { key: 'ecg', color: '${theme.ecgColor}', scale: 0.34 },
        showPpg && { key: 'ppg', color: '${theme.ppgColor}', scale: 0.30 },
        showEeg && { key: 'eeg', color: '${theme.eegColor}', scale: 0.24 },
      ].filter(Boolean);

      const bandH = H / Math.max(1, tracks.length);
      tracks.forEach((tr, idx) => {
        const cy = idx * bandH + bandH * 0.54;
        ctx.strokeStyle = tr.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        let open = false;
        for (let c = 0; c < cols; c++) {
          if (!buffer[c]) {
            if (open) { ctx.stroke(); open = false; }
            continue;
          }
          const y = cy - buffer[c][tr.key] * bandH * tr.scale * gain;
          if (!open) { ctx.moveTo(c, y); open = true; }
          else { ctx.lineTo(c, y); }
        }
        if (open) ctx.stroke();
      });

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [bpm, sweepSpeed, gain, showEcg, showPpg, showEeg]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-80 rounded-xl border border-slate-800 block"
    />
  );
}`;
  }, [
    exportTab,
    activeProfile,
    vitals,
    theme,
    sweepSpeed,
    signalGain,
    filterMode,
    channels,
    eventLog,
  ]);

  const handleCopyExport = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(exportedContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = exportedContent;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [exportedContent]);

  // SVG Readiness circular progress calculation
  const readinessRadius = 15;
  const readinessCircumference = 2 * Math.PI * readinessRadius;
  const readinessOffset =
    readinessCircumference - (vitals.readiness / 100) * readinessCircumference;

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-300 ${theme.appBg}`}>
      {/* =====================================================================
          1. TOP CLINICAL VITALS & TELEMETRY HEADER
         ===================================================================== */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-300 ${theme.headerBg}`}
      >
        <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Brand Identity & Custom SVG ECG Pulse Logo */}
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
                theme.isLight
                  ? 'bg-rose-600/10 border-rose-600/25 text-rose-700'
                  : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400 shadow-[0_0_18px_rgba(16,185,129,0.22)]'
              }`}
            >
              <svg
                viewBox="0 0 36 24"
                className="w-6 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M1 13h6l2.5-5 3 11 4-16 3.5 14 2.5-4H35" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                  PulseWave BioLab
                </h1>
                <span
                  className={`hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${theme.accentPill}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                  Live 60fps
                </span>
              </div>
              <p className={`text-[11px] truncate ${theme.mutedText}`}>
                Wearable &amp; Clinical Bio-Telemetry Engine
              </p>
            </div>
          </div>

          {/* 5 Live Clinical & Wearable Vitals KPI Pills */}
          <div className="flex flex-wrap items-center gap-2 order-3 xl:order-2 w-full xl:w-auto justify-between sm:justify-start">
            {/* KPI 1: Heart Rate */}
            <div
              className={`px-3 py-1.5 rounded-xl border flex items-center gap-2.5 min-w-[118px] ${theme.subCardBg}`}
            >
              <div
                className={`p-1.5 rounded-lg transition-transform duration-150 ${
                  heartPulseActive ? 'scale-125' : 'scale-100'
                } ${
                  theme.isLight
                    ? 'bg-rose-500/15 text-rose-600'
                    : 'bg-emerald-500/15 text-emerald-400'
                }`}
              >
                <HeartPulse className="w-4 h-4" />
              </div>
              <div>
                <div className={`text-[10px] font-medium uppercase tracking-wider ${theme.mutedText}`}>
                  Heart Rate
                </div>
                <div className="text-sm font-bold tabular-nums leading-tight">
                  {vitals.bpm}{' '}
                  <span className={`text-[11px] font-normal ${theme.mutedText}`}>BPM</span>
                </div>
              </div>
            </div>

            {/* KPI 2: HRV (RMSSD) */}
            <div
              className={`px-3 py-1.5 rounded-xl border flex items-center gap-2.5 min-w-[138px] ${theme.subCardBg}`}
            >
              <div
                className={`p-1.5 rounded-lg ${
                  theme.isLight ? 'bg-sky-500/15 text-sky-700' : 'bg-cyan-500/15 text-cyan-400'
                }`}
              >
                <Activity className="w-4 h-4" />
              </div>
              <div>
                <div className={`text-[10px] font-medium uppercase tracking-wider ${theme.mutedText}`}>
                  HRV (RMSSD)
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-sm font-bold tabular-nums leading-tight">
                    {vitals.rmssd}{' '}
                    <span className={`text-[11px] font-normal ${theme.mutedText}`}>ms</span>
                  </span>
                  <span
                    className={`hidden sm:inline text-[9.5px] font-semibold ${
                      theme.isLight ? 'text-sky-700' : hrvClassification.color
                    }`}
                  >
                    • {hrvClassification.label.split(' ')[0]}
                  </span>
                </div>
              </div>
            </div>

            {/* KPI 3: SpO2 Oxygen + Perfusion Index */}
            <div
              className={`px-3 py-1.5 rounded-xl border flex items-center gap-2.5 min-w-[126px] ${theme.subCardBg}`}
            >
              <div
                className={`p-1.5 rounded-lg ${
                  theme.isLight ? 'bg-blue-500/15 text-blue-700' : 'bg-sky-500/15 text-sky-400'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <div className={`text-[10px] font-medium uppercase tracking-wider ${theme.mutedText}`}>
                  SpO₂ Oxygen
                </div>
                <div className="flex items-baseline gap-1.5 text-sm font-bold tabular-nums leading-tight">
                  <span>{vitals.spo2}%</span>
                  <span className={`text-[10.5px] font-normal ${theme.mutedText}`}>
                    PI {vitals.perfusionIndex}%
                  </span>
                </div>
              </div>
            </div>

            {/* KPI 4: Respiration + Live Breathing Phase Bar */}
            <div
              className={`px-3 py-1.5 rounded-xl border flex items-center gap-2.5 min-w-[138px] ${theme.subCardBg}`}
            >
              <div
                className={`p-1.5 rounded-lg ${
                  theme.isLight
                    ? 'bg-violet-500/15 text-violet-700'
                    : 'bg-violet-500/15 text-violet-400'
                }`}
              >
                <Wind className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-[74px]">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[10px] font-medium uppercase tracking-wider ${theme.mutedText}`}
                  >
                    Resp
                  </span>
                  <span
                    className={`text-[9px] font-mono uppercase ${
                      theme.isLight ? 'text-violet-700' : 'text-violet-300'
                    }`}
                  >
                    {vitals.respPhaseLabel}
                  </span>
                </div>
                <div className="text-sm font-bold tabular-nums leading-tight">
                  {vitals.respRate}{' '}
                  <span className={`text-[10.5px] font-normal ${theme.mutedText}`}>br/m</span>
                </div>
                <div
                  className={`mt-1 h-1 w-full rounded-full overflow-hidden ${
                    theme.isLight ? 'bg-stone-200' : 'bg-slate-800'
                  }`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${
                      theme.isLight ? 'bg-violet-600' : 'bg-violet-400'
                    }`}
                    style={{ width: `${Math.round(vitals.respProgress * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* KPI 5: Readiness Score Circular Ring */}
            <div
              className={`px-3 py-1.5 rounded-xl border flex items-center gap-2.5 min-w-[132px] ${theme.subCardBg}`}
            >
              <div className="relative w-9 h-9 flex items-center justify-center shrink-0">
                <svg className="w-9 h-9 -rotate-90" viewBox="0 0 38 38">
                  <circle
                    cx="19"
                    cy="19"
                    r={readinessRadius}
                    fill="none"
                    stroke={theme.isLight ? '#E7E5E4' : '#1E293B'}
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="19"
                    cy="19"
                    r={readinessRadius}
                    fill="none"
                    stroke={
                      vitals.readiness >= 80
                        ? '#10B981'
                        : vitals.readiness >= 60
                        ? '#06B6D4'
                        : '#F59E0B'
                    }
                    strokeWidth="3.2"
                    strokeDasharray={readinessCircumference}
                    strokeDashoffset={readinessOffset}
                    strokeLinecap="round"
                    className="transition-all duration-300"
                  />
                </svg>
                <Sparkles
                  className={`w-3.5 h-3.5 absolute ${
                    theme.isLight ? 'text-emerald-700' : 'text-emerald-400'
                  }`}
                />
              </div>
              <div>
                <div className={`text-[10px] font-medium uppercase tracking-wider ${theme.mutedText}`}>
                  Readiness
                </div>
                <div className="text-sm font-bold tabular-nums leading-tight">
                  {vitals.readiness}{' '}
                  <span className={`text-[11px] font-normal ${theme.mutedText}`}>/ 100</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Header Controls: Theme Selector, Sound Toggle, Export JSX */}
          <div className="flex items-center gap-2 order-2 xl:order-3">
            {/* 3 Monitor Display Themes */}
            <div
              className={`hidden sm:flex items-center p-1 rounded-xl border ${theme.subCardBg}`}
              role="group"
              aria-label="Monitor Display Theme"
            >
              {Object.values(DISPLAY_THEMES).map((t) => {
                const active = t.id === themeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? theme.isLight
                          ? 'bg-stone-900 text-white shadow-sm'
                          : 'bg-slate-700/90 text-white shadow-sm'
                        : `${theme.mutedText} hover:opacity-90`
                    }`}
                  >
                    {t.shortName}
                  </button>
                );
              })}
            </div>

            {/* Mobile Theme Cycle Button */}
            <button
              type="button"
              onClick={() => {
                const ids = Object.keys(DISPLAY_THEMES);
                const next = ids[(ids.indexOf(themeId) + 1) % ids.length];
                setThemeId(next);
              }}
              className={`sm:hidden px-2.5 py-2 rounded-xl border text-xs font-medium ${theme.subCardBg}`}
            >
              {theme.shortName.split(' ')[0]}
            </button>

            {/* Web Audio R-Wave Systolic Sound Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) {
                  setTimeout(() => playClinicalAudio('systolic'), 30);
                }
              }}
              title={soundEnabled ? 'Mute R-Wave Pulse Audio' : 'Enable R-Wave Pulse Audio'}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                soundEnabled
                  ? theme.isLight
                    ? 'bg-rose-600/10 border-rose-600/30 text-rose-700'
                    : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                  : `${theme.subCardBg} ${theme.mutedText}`
              }`}
              aria-label="Toggle R-Wave Audio"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Primary Export <BioMonitor /> JSX Button */}
            <button
              type="button"
              onClick={() => {
                setCopied(false);
                setExportOpen(true);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${
                theme.isLight
                  ? 'bg-stone-900 hover:bg-stone-800 text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
              }`}
            >
              <Code2 className="w-4 h-4" />
              <span>Export &lt;BioMonitor /&gt; JSX</span>
            </button>
          </div>
        </div>
      </header>

      {/* =====================================================================
          CLINICAL PVC ARRHYTHMIA DETECTION ALERT BANNER
         ===================================================================== */}
      {pvcBanner && (
        <div className="max-w-[1600px] w-full mx-auto px-3 sm:px-5 pt-3">
          <div
            className={`rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 transition-all ${
              theme.isLight
                ? 'bg-amber-50 border-amber-400 text-amber-950 shadow-sm'
                : 'bg-amber-500/15 border-amber-500/50 text-amber-200 shadow-[0_0_24px_rgba(245,158,11,0.18)]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-500 animate-pulse">
                <AlertTriangle className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs sm:text-sm font-bold flex items-center gap-2">
                  <span>PVC Ectopic Beat Detected</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-amber-500/20 border border-amber-500/30">
                    Lead-II · Event #{pvcBanner.count}
                  </span>
                </div>
                <p className="text-[11px] opacity-85">
                  Premature wide-QRS ventricular depolarization ({pvcBanner.couplingPct} R-R coupling)
                  with reduced PPG stroke volume &amp; full compensatory pause at {pvcBanner.time}.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPvcBanner(null)}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 transition-colors cursor-pointer"
            >
              Acknowledge
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          MAIN TELEMETRY WORKSPACE (CENTER MONITOR + DOCKED RIGHT SIMULATOR)
         ===================================================================== */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-5 py-3.5 grid grid-cols-1 xl:grid-cols-12 gap-3.5">
        {/* LEFT / CENTER COLUMN (9 COLS): MULTI-CHANNEL CANVAS + ANALYTICS STRIP */}
        <div className="xl:col-span-9 flex flex-col gap-3.5 min-w-0">
          {/* 2. CENTER MULTI-CHANNEL SWEEPING WAVEFORM MONITOR CARD */}
          <section className={`rounded-2xl border overflow-hidden flex flex-col ${theme.cardBg}`}>
            {/* Top Chart Calibration Strip */}
            <div
              className={`px-3.5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2.5 ${
                theme.isLight ? 'border-rose-200/75 bg-rose-50/40' : 'border-slate-800/80 bg-black/20'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                {/* Play / Pause Freeze Strip Button */}
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
                    isPlaying
                      ? theme.isLight
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/25'
                      : 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                  }`}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Freeze Strip' : 'Resume Sweep'}</span>
                </button>

                {/* Paper Sweep Speed Toggle (25 mm/s vs 50 mm/s) */}
                <div
                  className={`flex items-center p-0.5 rounded-xl border text-xs ${theme.subCardBg}`}
                >
                  {[
                    { val: 25, label: '25 mm/s Standard' },
                    { val: 50, label: '50 mm/s High-Detail' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setSweepSpeed(opt.val)}
                      className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer tabular-nums ${
                        sweepSpeed === opt.val
                          ? theme.isLight
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-700 text-white'
                          : theme.mutedText
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Signal Gain Selector (0.75x, 1.0x, 1.5x) */}
                <div
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-xl border text-xs ${theme.subCardBg}`}
                >
                  <Sliders className={`w-3.5 h-3.5 mr-1 ${theme.mutedText}`} />
                  <span className={`text-[11px] mr-1 ${theme.mutedText}`}>Gain:</span>
                  {[0.75, 1.0, 1.5].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSignalGain(g)}
                      className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold transition-all cursor-pointer tabular-nums ${
                        signalGain === g
                          ? theme.isLight
                            ? 'bg-stone-900 text-white'
                            : 'bg-cyan-500/25 text-cyan-300'
                          : theme.mutedText
                      }`}
                    >
                      {g.toFixed(2).replace('.00', '.0')}x
                    </button>
                  ))}
                </div>

                {/* Sensor Filter Toggle (Filtered Clinical vs Raw Wearable Sensor) */}
                <div
                  className={`flex items-center p-0.5 rounded-xl border text-xs ${theme.subCardBg}`}
                >
                  {[
                    { id: 'clinical', label: 'Filtered Clinical' },
                    { id: 'raw', label: 'Raw Wearable Sensor' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterMode(f.id)}
                      className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                        filterMode === f.id
                          ? f.id === 'raw'
                            ? 'bg-amber-500/25 text-amber-400'
                            : theme.isLight
                            ? 'bg-stone-900 text-white'
                            : 'bg-slate-700 text-white'
                          : theme.mutedText
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Clear / Reset Strip Button */}
                <button
                  type="button"
                  onClick={handleResetStrip}
                  title="Clear & Recalibrate Sweep Buffer"
                  className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${theme.subCardBg} ${theme.mutedText} hover:opacity-100`}
                  aria-label="Reset Sweep Strip"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* High-DPI Multi-Channel Sweeping Waveform Canvas */}
            <div className="relative w-full h-[360px] sm:h-[420px]">
              <canvas
                ref={mainCanvasRef}
                className="w-full h-full block"
                aria-label="Multi-Channel Physiological Waveform Monitor"
              />
            </div>
          </section>

          {/* 3. BOTTOM ANALYTICS STRIP: LIVE HRV POINCARÉ PLOT + CLINICAL EVENT LOG */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Beat-to-Beat HRV Poincaré Scatter Plot (5 Cols) */}
            <div className={`lg:col-span-5 rounded-2xl border p-3.5 flex flex-col ${theme.cardBg}`}>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div>
                  <h2 className="text-xs sm:text-sm font-bold tracking-tight flex items-center gap-1.5">
                    <Activity
                      className={`w-4 h-4 ${
                        theme.isLight ? 'text-rose-600' : 'text-cyan-400'
                      }`}
                    />
                    <span>HRV Poincaré Scatter Plot</span>
                  </h2>
                  <p className={`text-[11px] ${theme.mutedText}`}>
                    RRₙ vs. RRₙ₊₁ beat-to-beat autonomic cloud (last 40 beats)
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold border tabular-nums ${theme.subCardBg}`}
                >
                  SD1 {vitals.sd1}ms · SD2 {vitals.sd2}ms
                </span>
              </div>

              <div className="relative w-full h-[215px] rounded-xl overflow-hidden border border-slate-800/40">
                <canvas
                  ref={poincareCanvasRef}
                  className="w-full h-full block"
                  aria-label="HRV Poincaré Scatter Plot"
                />
              </div>

              <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums">
                <span className={theme.mutedText}>
                  Vagal SD1: <strong className="font-semibold">{vitals.sd1} ms</strong>
                </span>
                <span className={theme.mutedText}>
                  Sympathetic/Total SD2: <strong className="font-semibold">{vitals.sd2} ms</strong>
                </span>
                <span className={theme.mutedText}>
                  Ratio:{' '}
                  <strong className="font-semibold">
                    {(vitals.sd2 / Math.max(1, vitals.sd1)).toFixed(2)}
                  </strong>
                </span>
              </div>
            </div>

            {/* Real-Time Clinical & Wearable Event Log (7 Cols) */}
            <div className={`lg:col-span-7 rounded-2xl border p-3.5 flex flex-col ${theme.cardBg}`}>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div>
                  <h2 className="text-xs sm:text-sm font-bold tracking-tight flex items-center gap-1.5">
                    <Layers
                      className={`w-4 h-4 ${
                        theme.isLight ? 'text-rose-600' : 'text-emerald-400'
                      }`}
                    />
                    <span>Real-Time Clinical &amp; Wearable Telemetry Log</span>
                  </h2>
                  <p className={`text-[11px] ${theme.mutedText}`}>
                    Automated beat-morphology audit, autonomic transitions &amp; ectopic event stream
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-mono tabular-nums border ${theme.subCardBg}`}
                >
                  {vitals.beatCount} Beats Audited
                </span>
              </div>

              <div className="flex-1 max-h-[245px] overflow-y-auto space-y-1.5 pr-1">
                {eventLog.map((entry) => {
                  const badgeStyle =
                    entry.severity === 'ECTOPIC PVC'
                      ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                      : entry.severity === 'AUTONOMIC'
                      ? theme.isLight
                        ? 'bg-sky-500/15 text-sky-800 border-sky-500/30'
                        : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                      : theme.isLight
                      ? 'bg-emerald-600/10 text-emerald-800 border-emerald-600/25'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

                  return (
                    <div
                      key={entry.id}
                      className={`px-3 py-2 rounded-xl border flex items-start justify-between gap-2.5 text-xs ${theme.subCardBg}`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold border ${badgeStyle}`}
                          >
                            {entry.severity}
                          </span>
                          <span className="font-semibold truncate">{entry.title}</span>
                        </div>
                        <p className={`text-[11px] mt-0.5 truncate ${theme.mutedText}`}>
                          {entry.detail}
                        </p>
                      </div>
                      <span
                        className={`text-[10.5px] font-mono shrink-0 tabular-nums ${theme.mutedText}`}
                      >
                        {entry.time}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* =====================================================================
            4. CLEAN DOCKED RIGHT PHYSIOLOGICAL STATE & EVENT SIMULATOR SIDEBAR
           ===================================================================== */}
        <aside className="xl:col-span-3 flex flex-col gap-3.5">
          {/* 4 Physiological States (1-Click Cards) */}
          <section className={`rounded-2xl border p-3.5 ${theme.cardBg}`}>
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="text-xs sm:text-sm font-bold tracking-tight flex items-center gap-1.5">
                <HeartPulse
                  className={`w-4 h-4 ${
                    theme.isLight ? 'text-rose-600' : 'text-emerald-400'
                  }`}
                />
                <span>Physiological States</span>
              </h2>
              <span className={`text-[10px] font-mono uppercase ${theme.mutedText}`}>
                1-Click Sim
              </span>
            </div>

            <div className="space-y-2">
              {Object.values(PHYSIOLOGICAL_STATES).map((st) => {
                const selected = st.id === activeStateId;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleSelectState(st.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      selected
                        ? theme.isLight
                          ? 'bg-rose-600/10 border-rose-600/50 shadow-sm'
                          : 'bg-emerald-500/12 border-emerald-500/50 shadow-[0_0_16px_rgba(16,185,129,0.12)]'
                        : `${theme.subCardBg} hover:border-slate-600`
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold leading-snug">
                        {st.label} ({st.bpmLabel})
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          selected
                            ? theme.isLight
                              ? 'bg-rose-600 animate-pulse'
                              : 'bg-emerald-400 animate-pulse'
                            : 'bg-slate-600/40'
                        }`}
                      />
                    </div>
                    <p className={`text-[11px] mt-1 leading-relaxed ${theme.mutedText}`}>
                      {st.subtitle}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[10px] font-mono">
                      <span
                        className={`px-1.5 py-0.5 rounded ${
                          selected
                            ? theme.isLight
                              ? 'bg-rose-600/15 text-rose-800'
                              : 'bg-emerald-500/20 text-emerald-300'
                            : theme.mutedText
                        }`}
                      >
                        {st.badge}
                      </span>
                      <span className={theme.mutedText}>
                        α {Math.round(st.alphaWeight * 100)}% / β {Math.round(st.betaWeight * 100)}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* One-Click Clinical Anomaly Trigger */}
          <section className={`rounded-2xl border p-3.5 ${theme.cardBg}`}>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs sm:text-sm font-bold tracking-tight flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Clinical Anomaly Trigger</span>
              </h2>
              {pvcCount > 0 && (
                <span className="text-[10.5px] font-mono text-amber-400 tabular-nums">
                  {pvcCount} injected
                </span>
              )}
            </div>
            <p className={`text-[11px] mb-3 leading-relaxed ${theme.mutedText}`}>
              Inserts an ectopic premature ventricular contraction with discordant T-wave and full
              compensatory pause onto Lead-II.
            </p>
            <button
              type="button"
              onClick={handleInjectPvc}
              className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer active:scale-[0.99] ${
                theme.isLight
                  ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 border-amber-600 shadow-sm'
                  : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/50 shadow-[0_0_20px_rgba(245,158,11,0.16)]'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>Inject Arrhythmia / PVC Beat</span>
            </button>
          </section>

          {/* Channel Visibility Toggles */}
          <section className={`rounded-2xl border p-3.5 ${theme.cardBg}`}>
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="text-xs sm:text-sm font-bold tracking-tight flex items-center gap-1.5">
                <Brain
                  className={`w-4 h-4 ${
                    theme.isLight ? 'text-violet-700' : 'text-violet-400'
                  }`}
                />
                <span>Sensor Channels</span>
              </h2>
              <span className={`text-[10px] font-mono ${theme.mutedText}`}>3 Leads</span>
            </div>

            <div className="space-y-2">
              {[
                {
                  key: 'ecg',
                  label: 'Lead-II ECG',
                  sub: 'P-QRS-T Vector',
                  dotColor: theme.ecgColor,
                },
                {
                  key: 'ppg',
                  label: 'PPG Optical Pulse',
                  sub: 'Arterial Dicrotic Wave',
                  dotColor: theme.ppgColor,
                },
                {
                  key: 'eeg',
                  label: 'EEG Neural Band',
                  sub: 'Alpha 8-12Hz / Beta 13-30Hz',
                  dotColor: theme.eegColor,
                },
              ].map((item) => {
                const enabled = channels[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleChannel(item.key)}
                    className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition-all cursor-pointer ${theme.subCardBg}`}
                  >
                    <div className="flex items-center gap-2.5 text-left">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: item.dotColor,
                          opacity: enabled ? 1 : 0.3,
                        }}
                      />
                      <div>
                        <div className="text-xs font-semibold">{item.label}</div>
                        <div className={`text-[10px] ${theme.mutedText}`}>{item.sub}</div>
                      </div>
                    </div>

                    {/* Tactile Switch Pill */}
                    <span
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                        enabled
                          ? theme.isLight
                            ? 'bg-stone-900 justify-end'
                            : 'bg-emerald-500 justify-end'
                          : theme.isLight
                          ? 'bg-stone-300 justify-start'
                          : 'bg-slate-700 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-sm block" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </aside>
      </main>

      {/* =====================================================================
          5. EXPORT <BIOMONITOR /> JSX & TELEMETRY JSON MODAL
         ===================================================================== */}
      {exportOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setExportOpen(false)}
        >
          <div
            className={`w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] ${theme.cardBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              className={`px-5 py-3.5 border-b flex items-center justify-between gap-3 ${
                theme.isLight ? 'border-rose-200/80' : 'border-slate-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`p-2 rounded-xl ${
                    theme.isLight
                      ? 'bg-rose-600/10 text-rose-700'
                      : 'bg-emerald-500/15 text-emerald-400'
                  }`}
                >
                  <Code2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold">
                    Export Bio-Telemetry Component &amp; R-R Stream
                  </h3>
                  <p className={`text-[11px] ${theme.mutedText}`}>
                    Configured with {theme.name} · {sweepSpeed} mm/s · {signalGain}x Gain
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setExportOpen(false)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${theme.subCardBg}`}
              >
                Close
              </button>
            </div>

            {/* Modal Tabs & Copy Button */}
            <div
              className={`px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
                theme.isLight ? 'border-rose-200/70 bg-rose-50/40' : 'border-slate-800/80 bg-black/20'
              }`}
            >
              <div className={`flex items-center p-1 rounded-xl border ${theme.subCardBg}`}>
                <button
                  type="button"
                  onClick={() => {
                    setExportTab('jsx');
                    setCopied(false);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    exportTab === 'jsx'
                      ? theme.isLight
                        ? 'bg-stone-900 text-white'
                        : 'bg-emerald-500 text-slate-950'
                      : theme.mutedText
                  }`}
                >
                  React &lt;BioMonitor /&gt; Canvas JSX
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportTab('json');
                    setCopied(false);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    exportTab === 'json'
                      ? theme.isLight
                        ? 'bg-stone-900 text-white'
                        : 'bg-emerald-500 text-slate-950'
                      : theme.mutedText
                  }`}
                >
                  Wearable Telemetry &amp; R-R JSON
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopyExport}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  copied
                    ? 'bg-emerald-500 text-slate-950'
                    : theme.isLight
                    ? 'bg-stone-900 text-white hover:bg-stone-800'
                    : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy Code'}</span>
              </button>
            </div>

            {/* Code Preview Pane */}
            <div className="p-4 overflow-auto flex-1 bg-[#06090F] text-slate-200">
              <pre className="text-xs font-mono leading-relaxed whitespace-pre overflow-x-auto">
                <code>{exportedContent}</code>
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}