import { useEffect, useRef, useImperativeHandle, forwardRef, useState } from "react";
import { Eraser } from "lucide-react";
import type { SignatureStroke } from "@/lib/ava/draftStore";

export type SignaturePadHandle = {
  clear: () => void;
  /** Live cyan render (on-screen). */
  toDataURL: () => string | null;
  /** Legal PDF bake: strokes re-drawn on a fresh canvas in pure #000000. */
  toBlackDataURL: () => string | null;
  isEmpty: () => boolean;
  getStrokes: () => SignatureStroke[];
  loadStrokes: (strokes: SignatureStroke[]) => void;
};

/**
 * The pad stores raw coordinate strokes independently of what's painted.
 * On-screen we render Electric Cyan for high contrast; for export we replay the
 * same coordinates onto an offscreen canvas with a forced #000000 stroke.
 */
export const SignaturePad = forwardRef<
  SignaturePadHandle,
  { onStrokesChange?: (strokes: SignatureStroke[]) => void; initialStrokes?: SignatureStroke[] }
>(function SignaturePad({ onStrokesChange, initialStrokes }, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<SignatureStroke[]>([]);
  const currentRef = useRef<SignatureStroke | null>(null);
  const drawing = useRef(false);
  const [, force] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * ratio;
    canvas.height = rect.height * ratio;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.scale(ratio, ratio);
    if (initialStrokes && initialStrokes.length) {
      strokesRef.current = initialStrokes;
      repaint("#00F5FF", true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function getPos(e: React.PointerEvent) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function paintStrokeSegment(from: { x: number; y: number }, to: { x: number; y: number }, color: string, glow: boolean) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    ctx.strokeStyle = color;
    ctx.shadowColor = glow ? "rgba(0,245,255,0.7)" : "transparent";
    ctx.shadowBlur = glow ? 6 : 0;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }

  function repaint(color: string, glow: boolean) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of strokesRef.current) {
      for (let i = 1; i < s.length; i++) paintStrokeSegment(s[i - 1], s[i], color, glow);
    }
  }

  function start(e: React.PointerEvent) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    drawing.current = true;
    const p = getPos(e);
    currentRef.current = [p];
  }

  function move(e: React.PointerEvent) {
    if (!drawing.current || !currentRef.current) return;
    const p = getPos(e);
    const last = currentRef.current[currentRef.current.length - 1];
    currentRef.current.push(p);
    paintStrokeSegment(last, p, "#00F5FF", true);
  }

  function end() {
    if (currentRef.current && currentRef.current.length > 1) {
      strokesRef.current = [...strokesRef.current, currentRef.current];
      onStrokesChange?.(strokesRef.current);
      force((n) => n + 1);
    }
    drawing.current = false;
    currentRef.current = null;
  }

  function clear() {
    strokesRef.current = [];
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    onStrokesChange?.([]);
    force((n) => n + 1);
  }

  useImperativeHandle(ref, () => ({
    clear,
    isEmpty: () => strokesRef.current.length === 0,
    getStrokes: () => strokesRef.current,
    loadStrokes: (s) => {
      strokesRef.current = s || [];
      repaint("#00F5FF", true);
      onStrokesChange?.(strokesRef.current);
      force((n) => n + 1);
    },
    toDataURL: () => (strokesRef.current.length ? canvasRef.current?.toDataURL("image/png") ?? null : null),
    /** Multi-pass translation: replay coordinates in pure black on a fresh canvas. */
    toBlackDataURL: () => {
      if (!strokesRef.current.length) return null;
      const source = canvasRef.current;
      if (!source) return null;
      const off = document.createElement("canvas");
      off.width = source.width;
      off.height = source.height;
      const ctx = off.getContext("2d");
      if (!ctx) return null;
      const ratio = window.devicePixelRatio || 1;
      ctx.scale(ratio, ratio);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, off.width, off.height);
      ctx.strokeStyle = "#000000";
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      for (const s of strokesRef.current) {
        if (s.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(s[0].x, s[0].y);
        for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
        ctx.stroke();
      }
      return off.toDataURL("image/png");
    },
  }));

  return (
    <div className="glass overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="text-xs uppercase tracking-[0.25em] text-white/50">Signature</span>
        <button
          onClick={clear}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-white/60 hover:bg-white/5 hover:text-white"
        >
          <Eraser className="h-3.5 w-3.5" /> Clear
        </button>
      </div>
      <canvas
        ref={canvasRef}
        className="block h-40 w-full touch-none bg-[repeating-linear-gradient(0deg,transparent,transparent_19px,rgba(255,255,255,0.06)_20px)]"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
      />
      <div className="flex items-center justify-between px-4 py-2 text-[10px] uppercase tracking-wider text-white/40">
        <span>Sign above with mouse or finger</span>
        <span className="text-white/30">On-screen: cyan · PDF: pure black</span>
      </div>
    </div>
  );
});
