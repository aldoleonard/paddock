"use client";

import { useEffect, useRef } from "react";

type SymbolKind = 0 | 1 | 2 | 3; // 0: Cross (X), 1: Circle (O), 2: Triangle (Δ), 3: Square (□)

interface SymbolNode {
  kind: SymbolKind;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  rotation: number;
  energy: number;
}

function drawSymbol(
  ctx: CanvasRenderingContext2D,
  kind: SymbolKind,
  x: number,
  y: number,
  size: number,
  rotation: number,
  strokeStyle: string,
  lineWidth: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";

  const r = size * 0.5;
  ctx.beginPath();

  if (kind === 0) {
    // Cross (×)
    ctx.moveTo(-r, -r);
    ctx.lineTo(r, r);
    ctx.moveTo(r, -r);
    ctx.lineTo(-r, r);
  } else if (kind === 1) {
    // Circle (○)
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else if (kind === 2) {
    // Triangle (△)
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 1.05, r * 0.85);
    ctx.lineTo(-r * 1.05, r * 0.85);
    ctx.closePath();
  } else {
    // Square (□)
    ctx.rect(-r * 0.88, -r * 0.88, r * 1.76, r * 1.76);
  }

  ctx.stroke();
  ctx.restore();
}

/**
 * PlayStation-inspired geometric symbol field (× ○ △ □) for the Hero section.
 * - Desktop with fine pointer only: reacts smoothly to cursor proximity in PadDock Gold (#F5B800)
 * - Mobile / Tablet (touch) & prefers-reduced-motion: calm static pattern with 0% animation loop
 */
export function HeroGridCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const parent = canvas.parentElement;
    if (!parent) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const spacing = 58;
    const radius = 210;

    let width = 0;
    let height = 0;
    let nodes: SymbolNode[] = [];
    let rafId = 0;
    let isInView = true;

    const pointer = { x: -9999, y: -9999, active: false };

    function canAnimate() {
      return !reducedMotion && finePointerQuery.matches && window.innerWidth >= 1024;
    }

    function rebuildGrid() {
      if (!canvas || !parent || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = parent.getBoundingClientRect();
      width = rect.width;
      height = rect.height;

      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      nodes = [];
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const offsetX = (width - (cols - 1) * spacing) / 2;
      const offsetY = (height - (rows - 1) * spacing) / 2;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = offsetX + c * spacing;
          const by = offsetY + r * spacing;
          const kind = ((r * 3 + c) % 4) as SymbolKind;
          nodes.push({
            kind,
            baseX: bx,
            baseY: by,
            x: bx,
            y: by,
            rotation: 0,
            energy: 0,
          });
        }
      }
    }

    function drawStatic() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      for (const n of nodes) {
        drawSymbol(ctx, n.kind, n.baseX, n.baseY, 10, 0, "rgba(107, 114, 128, 0.24)", 1.25);
      }
    }

    function render() {
      if (!ctx || !isInView || !canAnimate()) return;
      ctx.clearRect(0, 0, width, height);

      let needsNextFrame = pointer.active;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]!;
        let targetX = n.baseX;
        let targetY = n.baseY;
        let targetEnergy = 0;
        let targetRot = 0;

        if (pointer.active) {
          const dx = n.baseX - pointer.x;
          const dy = n.baseY - pointer.y;
          const dist = Math.hypot(dx, dy);

          if (dist < radius && dist > 0.001) {
            const force = (1 - dist / radius) ** 1.8;
            const push = force * 18;
            targetX = n.baseX + (dx / dist) * push;
            targetY = n.baseY + (dy / dist) * push;
            targetRot = force * (n.kind % 2 === 0 ? 0.55 : -0.55);
            targetEnergy = force;
          }
        }

        n.x += (targetX - n.x) * 0.14;
        n.y += (targetY - n.y) * 0.14;
        n.rotation += (targetRot - n.rotation) * 0.14;
        n.energy += (targetEnergy - n.energy) * 0.14;

        if (
          Math.abs(n.x - targetX) > 0.05 ||
          Math.abs(n.y - targetY) > 0.05 ||
          n.energy > 0.005
        ) {
          needsNextFrame = true;
        }

        const size = 10 + n.energy * 5;
        const lineWidth = 1.35 + n.energy * 0.75;
        const stroke =
          n.energy > 0.03
            ? `rgba(245, 184, 0, ${(0.28 + n.energy * 0.72).toFixed(3)})`
            : "rgba(107, 114, 128, 0.28)";

        drawSymbol(ctx, n.kind, n.x, n.y, size, n.rotation, stroke, lineWidth);
      }

      if (needsNextFrame) {
        rafId = window.requestAnimationFrame(render);
      } else {
        rafId = 0;
      }
    }

    function kickLoop() {
      if (!canAnimate() || !isInView || rafId) return;
      rafId = window.requestAnimationFrame(render);
    }

    function onPointerMove(e: PointerEvent) {
      if (!parent || !canAnimate()) return;
      const rect = parent.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
      kickLoop();
    }

    function onPointerLeave() {
      pointer.active = false;
      kickLoop();
    }

    rebuildGrid();
    drawStatic();

    const ro = new ResizeObserver(() => {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      rebuildGrid();
      drawStatic();
    });
    ro.observe(parent);

    const io = new IntersectionObserver(
      (entries) => {
        isInView = Boolean(entries[0]?.isIntersecting);
        if (!isInView && rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.02 },
    );
    io.observe(parent);

    parent.addEventListener("pointermove", onPointerMove, { passive: true });
    parent.addEventListener("pointerleave", onPointerLeave, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      parent.removeEventListener("pointermove", onPointerMove);
      parent.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
