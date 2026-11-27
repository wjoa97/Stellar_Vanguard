import { useEffect, useRef } from 'react';
import { drawShip } from '../engine/renderer';
import { ShipId } from '../types/game';

interface ShipPreviewCanvasProps {
  shipId: ShipId;
  size?: number;
  scale?: number;
  locked?: boolean;
  animated?: boolean;
  className?: string;
}

export function ShipPreviewCanvas({
  shipId,
  size = 88,
  scale = 1.2,
  locked = false,
  animated = true,
  className = '',
}: ShipPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    let rafId = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      const t = (now - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const bobY = animated && !locked ? Math.sin(t * 2.8) * 2.5 : 0;
      drawShip(ctx, shipId, size / 2, size / 2 + bobY, scale, t, {
        locked,
      });

      if (animated) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [shipId, size, scale, locked, animated]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={className}
      aria-hidden="true"
    />
  );
}
