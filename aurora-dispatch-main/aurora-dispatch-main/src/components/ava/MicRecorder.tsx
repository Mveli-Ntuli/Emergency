import { useEffect, useRef, useState } from "react";
import { Mic, Square, MicOff } from "lucide-react";
import type { Sector } from "@/lib/ava/parser";

/**
 * Captures the microphone via navigator.mediaDevices.getUserMedia, renders a
 * live waveform, streams transcript chunks through the Web Speech API, and
 * falls back to a curated demo transcript when the API is unavailable so the
 * UI stays testable in every environment.
 */
export function MicRecorder({
  isRecording,
  onToggle,
  onTranscriptChunk,
  sectorHint,
}: {
  isRecording: boolean;
  onToggle: () => void;
  onTranscriptChunk: (text: string) => void;
  sectorHint: Sector;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const demoTimerRef = useRef<number | null>(null);
  const [level, setLevel] = useState(0);
  const [status, setStatus] = useState<"idle" | "requesting" | "live" | "denied" | "demo">("idle");

  useEffect(() => {
    if (isRecording) start();
    else stop();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording]);

  async function start() {
    setStatus("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const AC: typeof AudioContext = (window as any).AudioContext || (window as any).webkitAudioContext;
      const ctx = new AC();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      analyserRef.current = analyser;
      setStatus("live");
      draw();
      startTranscription();
    } catch {
      setStatus("denied");
      startDemoTranscript();
    }
  }

  function stop() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    analyserRef.current = null;
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }
    if (demoTimerRef.current) {
      window.clearTimeout(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    setLevel(0);
    setStatus("idle");
    const c = canvasRef.current;
    if (c) c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  }

  function draw() {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const buffer = new Uint8Array(analyser.fftSize);
    const render = () => {
      analyser.getByteTimeDomainData(buffer);
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      let sum = 0;
      for (let i = 0; i < buffer.length; i++) sum += Math.abs(buffer[i] - 128);
      const avg = sum / buffer.length / 128;
      setLevel(avg);
      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, "rgba(0,245,255,0.1)");
      grad.addColorStop(0.5, "rgba(0,245,255,1)");
      grad.addColorStop(1, "rgba(0,245,255,0.1)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const slice = width / buffer.length;
      for (let i = 0; i < buffer.length; i++) {
        const v = buffer[i] / 128 - 1;
        const y = height / 2 + v * (height / 2) * 0.9;
        const x = i * slice;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      rafRef.current = requestAnimationFrame(render);
    };
    render();
  }

  function startTranscription() {
    const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return startDemoTranscript();
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) onTranscriptChunk(r[0].transcript.trim() + ". ");
      }
    };
    rec.onerror = () => startDemoTranscript();
    try {
      rec.start();
      recognitionRef.current = rec;
    } catch {
      startDemoTranscript();
    }
  }

  function startDemoTranscript() {
    const script: Record<Sector, string[]> = {
      hotel: [
        "Guest in Room 302 reports a leaking sink in the bathroom.",
        "Priority is urgent — water is pooling near the vanity.",
        "Request maintenance and deep cleaning follow-up.",
        "Guest authorization confirmed on premises.",
      ],
      landlord: [
        "Tenant in Suite 15 reports a structural crack near the balcony door.",
        "Priority routine — no immediate hazard but requires inspection.",
        "Schedule maintenance visit within forty-eight hours.",
      ],
      restaurant: [
        "Kitchen sanitation check — walk-in fridge reading nine degrees Celsius.",
        "Grease trap cleaning is overdue by one week.",
        "Assign priority urgent for tonight's service.",
      ],
    };
    const lines = script[sectorHint];
    let i = 0;
    setStatus("demo");
    const push = () => {
      if (i >= lines.length) return;
      onTranscriptChunk(lines[i] + " ");
      i++;
      demoTimerRef.current = window.setTimeout(push, 1800 + Math.random() * 900);
    };
    push();
  }

  return (
    <div className="flex flex-col items-center gap-6 py-4">
      <div className="relative">
        {isRecording && (
          <>
            <span className="absolute inset-0 -m-4 rounded-full border border-[color:var(--cyan-glow)]/50 animate-pulse-ring" />
            <span className="absolute inset-0 -m-4 rounded-full border border-[color:var(--cyan-glow)]/30 animate-pulse-ring [animation-delay:400ms]" />
          </>
        )}
        <button
          onClick={onToggle}
          className={`relative grid h-24 w-24 place-items-center rounded-full transition ${
            isRecording
              ? "bg-[color:var(--cyan-glow)] text-black cyan-glow"
              : "bg-white/5 text-[color:var(--cyan-glow)] border border-[color:var(--cyan-glow)]/40 hover:bg-white/10"
          }`}
          aria-pressed={isRecording}
          aria-label={isRecording ? "Stop recording" : "Start recording"}
        >
          {isRecording ? <Square className="h-8 w-8" fill="currentColor" /> : <Mic className="h-9 w-9" />}
        </button>
      </div>

      <div className="w-full">
        <canvas ref={canvasRef} width={640} height={80} className="h-20 w-full" />
      </div>

      <div className="text-xs uppercase tracking-[0.25em] text-white/50">
        {status === "requesting" && <span className="text-white/70">Requesting microphone permission…</span>}
        {status === "live" && <span className="text-[color:var(--cyan-glow)]">Listening · {(level * 100).toFixed(0)}%</span>}
        {status === "demo" && <span className="text-amber-300">Demo mode · Web Speech unavailable</span>}
        {status === "denied" && (
          <span className="inline-flex items-center gap-1 text-red-300"><MicOff className="h-3 w-3" /> Mic denied — using demo</span>
        )}
        {status === "idle" && <>Tap the mic to begin voice capture</>}
      </div>
    </div>
  );
}
