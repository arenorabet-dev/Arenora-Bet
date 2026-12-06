import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, RefreshCw, ShieldCheck } from "lucide-react";

interface SliderPuzzleCaptchaProps {
  verified: boolean;
  onVerifyChange: (ok: boolean) => void;
  resetSignal?: number;
}

const WIDTH = 300;
const HEIGHT = 110;
const PIECE_SIZE = 34;
const TOLERANCE = 8;

export function SliderPuzzleCaptcha({
  verified,
  onVerifyChange,
  resetSignal = 0
}: SliderPuzzleCaptchaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [targetX, setTargetX] = useState(195);
  const [targetY, setTargetY] = useState(38);
  const [sliderX, setSliderX] = useState(12);
  const [failures, setFailures] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [statusMsg, setStatusMsg] = useState("Slide the puzzle piece to fit the cutout");

  const cooldownSec = Math.max(0, Math.ceil((cooldownUntil - nowMs) / 1000));
  const inCooldown = cooldownSec > 0;

  useEffect(() => {
    if (!inCooldown) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [inCooldown]);

  const regenerate = useCallback(() => {
    const nextX = Math.floor(125 + Math.random() * 125); // 125..250
    const nextY = Math.floor(20 + Math.random() * 44); // 20..64
    setTargetX(nextX);
    setTargetY(nextY);
    setSliderX(12);
    setStatusMsg("Slide the puzzle piece to fit the cutout");
    onVerifyChange(false);
  }, [onVerifyChange]);

  useEffect(() => {
    regenerate();
  }, [resetSignal, regenerate]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background gaming grid gradient
    const grad = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    grad.addColorStop(0, "#15123A");
    grad.addColorStop(0.55, "#241F57");
    grad.addColorStop(1, "#1B1744");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle geometric accent glow circles
    ctx.fillStyle = "rgba(124, 131, 255, 0.16)";
    ctx.beginPath();
    ctx.arc(55, 28, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 201, 51, 0.13)";
    ctx.beginPath();
    ctx.arc(245, 78, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < WIDTH; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y < HEIGHT; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }

    const drawPuzzleShape = (x: number, y: number) => {
      const s = PIECE_SIZE;
      const r = 7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + s * 0.38, y);
      ctx.arc(x + s * 0.5, y, r, Math.PI, 0, false);
      ctx.lineTo(x + s, y);
      ctx.lineTo(x + s, y + s * 0.38);
      ctx.arc(x + s, y + s * 0.5, r, -Math.PI / 2, Math.PI / 2, false);
      ctx.lineTo(x + s, y + s);
      ctx.lineTo(x, y + s);
      ctx.closePath();
    };

    // Target cutout slot
    drawPuzzleShape(targetX, targetY);
    ctx.fillStyle = "rgba(13, 11, 36, 0.88)";
    ctx.fill();
    ctx.strokeStyle = verified ? "#22C55E" : "#FFC933";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draggable puzzle piece
    drawPuzzleShape(sliderX, targetY);
    const pieceGrad = ctx.createLinearGradient(sliderX, targetY, sliderX + PIECE_SIZE, targetY + PIECE_SIZE);
    if (verified) {
      pieceGrad.addColorStop(0, "#22C55E");
      pieceGrad.addColorStop(1, "#16A34A");
    } else {
      pieceGrad.addColorStop(0, "#FFC933");
      pieceGrad.addColorStop(1, "#F59E0B");
    }
    ctx.fillStyle = pieceGrad;
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }, [targetX, targetY, sliderX, verified]);

  function evaluateDrop(val: number) {
    if (verified || inCooldown) return;
    if (Math.abs(val - targetX) <= TOLERANCE) {
      setSliderX(targetX);
      setFailures(0);
      setStatusMsg("Human verification passed!");
      onVerifyChange(true);
    } else {
      const nextFails = failures + 1;
      setFailures(nextFails);
      onVerifyChange(false);
      if (nextFails >= 3) {
        const until = Date.now() + 15000;
        setCooldownUntil(until);
        setNowMs(Date.now());
        setFailures(0);
        setStatusMsg("Too many misses. Cooling down 15s...");
        window.setTimeout(() => regenerate(), 15000);
      } else {
        setStatusMsg(`Missed (${nextFails}/3) — try aligning cleanly.`);
        setSliderX(12);
      }
    }
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#15123A] p-3 space-y-2.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-bold text-white">
          {verified ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5 text-[#FFC933]" />
          )}
          Security Verification
        </span>
        <button
          type="button"
          disabled={inCooldown}
          onClick={regenerate}
          aria-label="Refresh puzzle captcha"
          className="inline-flex items-center gap-1 rounded-lg bg-[#241F57] px-2 py-1 text-[10px] font-bold text-[#8F8CB8] hover:text-white disabled:opacity-40"
        >
          <RefreshCw className="h-3 w-3" /> New Puzzle
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-white/[0.08]">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          className="w-full h-[96px] block"
        />
      </div>

      <div className="space-y-1">
        <input
          type="range"
          min={8}
          max={WIDTH - PIECE_SIZE - 8}
          value={sliderX}
          disabled={verified || inCooldown}
          onChange={(e) => {
            if (!verified && !inCooldown) setSliderX(Number(e.target.value));
          }}
          onMouseUp={(e) => evaluateDrop(Number((e.target as HTMLInputElement).value))}
          onTouchEnd={(e) => evaluateDrop(Number((e.target as HTMLInputElement).value))}
          onKeyUp={(e) => evaluateDrop(Number((e.target as HTMLInputElement).value))}
          aria-label="Puzzle slider"
          className="w-full accent-[#FFC933] cursor-pointer disabled:opacity-50"
        />
        <div
          className={`text-center text-[11px] font-semibold ${
            verified ? "text-[#22C55E]" : inCooldown ? "text-[#EF4444]" : "text-[#8F8CB8]"
          }`}
        >
          {inCooldown ? `Cooldown active: ${cooldownSec}s remaining...` : statusMsg}
        </div>
      </div>
    </div>
  );
}
