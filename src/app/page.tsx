"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RotateCcw, ZoomIn, ZoomOut, Info } from "lucide-react";

type ColorPalette = "classic" | "fire" | "ocean" | "psychedelic" | "grayscale" | "neon";

interface ViewState {
  centerX: number;
  centerY: number;
  zoom: number;
}

const INITIAL_MANDELBROT: ViewState = {
  centerX: -0.5,
  centerY: 0,
  zoom: 1,
};

const INITIAL_JULIA: ViewState = {
  centerX: 0,
  centerY: 0,
  zoom: 1,
};

const MAX_ITERATIONS = 256;
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

function getColor(iterations: number, maxIterations: number, palette: ColorPalette): [number, number, number] {
  if (iterations === maxIterations) {
    return [0, 0, 0];
  }

  const t = iterations / maxIterations;
  
  switch (palette) {
    case "classic":
      return [
        Math.floor(9 * (1 - t) * t * t * t * 255),
        Math.floor(15 * (1 - t) * (1 - t) * t * t * 255),
        Math.floor(8.5 * (1 - t) * (1 - t) * (1 - t) * t * 255),
      ];
    case "fire":
      return [
        Math.floor(Math.min(255, t * 3 * 255)),
        Math.floor(Math.max(0, (t - 0.33) * 3) * 255),
        Math.floor(Math.max(0, (t - 0.66) * 3) * 255),
      ];
    case "ocean":
      return [
        Math.floor(t * 64),
        Math.floor(t * 128 + 64),
        Math.floor(t * 128 + 127),
      ];
    case "psychedelic":
      return [
        Math.floor(Math.sin(t * Math.PI * 4) * 127 + 128),
        Math.floor(Math.sin(t * Math.PI * 4 + 2) * 127 + 128),
        Math.floor(Math.sin(t * Math.PI * 4 + 4) * 127 + 128),
      ];
    case "grayscale":
      const gray = Math.floor(t * 255);
      return [gray, gray, gray];
    case "neon":
      return [
        Math.floor(Math.sin(t * Math.PI * 2) * 127 + 128),
        Math.floor(Math.sin(t * Math.PI * 2 + 2.094) * 127 + 128),
        Math.floor(Math.sin(t * Math.PI * 2 + 4.189) * 127 + 128),
      ];
    default:
      return [0, 0, 0];
  }
}

function mandelbrot(x0: number, y0: number, maxIterations: number): number {
  let x = 0;
  let y = 0;
  let iteration = 0;

  while (x * x + y * y <= 4 && iteration < maxIterations) {
    const xTemp = x * x - y * y + x0;
    y = 2 * x * y + y0;
    x = xTemp;
    iteration++;
  }

  return iteration;
}

function julia(x: number, y: number, cx: number, cy: number, maxIterations: number): number {
  let iteration = 0;

  while (x * x + y * y <= 4 && iteration < maxIterations) {
    const xTemp = x * x - y * y + cx;
    y = 2 * x * y + cy;
    x = xTemp;
    iteration++;
  }

  return iteration;
}

export default function MandelbrotExplorer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<ViewState>(INITIAL_MANDELBROT);
  const [isJulia, setIsJulia] = useState(false);
  const [juliaC, setJuliaC] = useState({ x: -0.7, y: 0.27015 });
  const [palette, setPalette] = useState<ColorPalette>("classic");
  const [isRendering, setIsRendering] = useState(false);

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    setIsRendering(true);

    const imageData = ctx.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
    const data = imageData.data;

    const aspectRatio = CANVAS_WIDTH / CANVAS_HEIGHT;
    const scale = 3 / view.zoom;
    const xMin = view.centerX - (scale * aspectRatio) / 2;
    const yMin = view.centerY - scale / 2;
    const xStep = (scale * aspectRatio) / CANVAS_WIDTH;
    const yStep = scale / CANVAS_HEIGHT;

    for (let py = 0; py < CANVAS_HEIGHT; py++) {
      for (let px = 0; px < CANVAS_WIDTH; px++) {
        const x = xMin + px * xStep;
        const y = yMin + py * yStep;

        const iterations = isJulia
          ? julia(x, y, juliaC.x, juliaC.y, MAX_ITERATIONS)
          : mandelbrot(x, y, MAX_ITERATIONS);

        const [r, g, b] = getColor(iterations, MAX_ITERATIONS, palette);
        const idx = (py * CANVAS_WIDTH + px) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imageData, 0, 0);
    setIsRendering(false);
  }, [view, isJulia, juliaC, palette]);

  useEffect(() => {
    render();
  }, [render]);

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const scaleX = CANVAS_WIDTH / rect.width;
      const scaleY = CANVAS_HEIGHT / rect.height;
      const px = (e.clientX - rect.left) * scaleX;
      const py = (e.clientY - rect.top) * scaleY;

      const aspectRatio = CANVAS_WIDTH / CANVAS_HEIGHT;
      const scale = 3 / view.zoom;
      const x = view.centerX - (scale * aspectRatio) / 2 + (px / CANVAS_WIDTH) * scale * aspectRatio;
      const y = view.centerY - scale / 2 + (py / CANVAS_HEIGHT) * scale;

      if (e.shiftKey && !isJulia) {
        // Shift+click sets Julia c value and switches to Julia mode
        setJuliaC({ x, y });
        setIsJulia(true);
        setView(INITIAL_JULIA);
      } else {
        // Regular click zooms in
        setView((prev) => ({
          centerX: x,
          centerY: y,
          zoom: prev.zoom * 2,
        }));
      }
    },
    [view, isJulia]
  );

  const handleReset = useCallback(() => {
    if (isJulia) {
      setView(INITIAL_JULIA);
    } else {
      setView(INITIAL_MANDELBROT);
    }
  }, [isJulia]);

  const handleZoomIn = useCallback(() => {
    setView((prev) => ({ ...prev, zoom: prev.zoom * 2 }));
  }, []);

  const handleZoomOut = useCallback(() => {
    setView((prev) => ({ ...prev, zoom: Math.max(0.5, prev.zoom / 2) }));
  }, []);

  const handleJuliaToggle = useCallback((checked: boolean) => {
    setIsJulia(checked);
    if (checked) {
      setView(INITIAL_JULIA);
    } else {
      setView(INITIAL_MANDELBROT);
    }
  }, []);

  return (
    <main className="min-h-screen bg-background text-foreground p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Mandelbrot Explorer</h1>
          <p className="text-muted-foreground">
            Click to zoom into the fractal. Shift+click to explore the Julia set for that point.
          </p>
        </header>

        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1">
            <div className="relative border border-border rounded-lg overflow-hidden bg-black">
              <canvas
                ref={canvasRef}
                width={CANVAS_WIDTH}
                height={CANVAS_HEIGHT}
                onClick={handleCanvasClick}
                className="w-full h-auto cursor-crosshair"
              />
              {isRendering && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/50">
                  <div className="animate-spin w-8 h-8 border-2 border-foreground border-t-transparent rounded-full" />
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
              <Info className="w-4 h-4" />
              <span>
                Center: ({view.centerX.toFixed(6)}, {view.centerY.toFixed(6)}) | Zoom: {view.zoom.toFixed(1)}x
                {isJulia && ` | c = (${juliaC.x.toFixed(4)}, ${juliaC.y.toFixed(4)})`}
              </span>
            </div>
          </div>

          <aside className="w-full lg:w-64 space-y-6">
            <div className="space-y-4 p-4 border border-border rounded-lg">
              <h2 className="font-medium">Controls</h2>

              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleZoomIn}>
                  <ZoomIn className="w-4 h-4 mr-1" />
                  Zoom In
                </Button>
                <Button variant="outline" size="sm" onClick={handleZoomOut}>
                  <ZoomOut className="w-4 h-4 mr-1" />
                  Zoom Out
                </Button>
              </div>

              <Button variant="outline" size="sm" onClick={handleReset} className="w-full">
                <RotateCcw className="w-4 h-4 mr-2" />
                Reset View
              </Button>
            </div>

            <div className="space-y-4 p-4 border border-border rounded-lg">
              <h2 className="font-medium">Mode</h2>

              <div className="flex items-center justify-between">
                <Label htmlFor="julia-mode">Julia Set</Label>
                <Switch
                  id="julia-mode"
                  checked={isJulia}
                  onCheckedChange={handleJuliaToggle}
                />
              </div>

              {isJulia && (
                <p className="text-xs text-muted-foreground">
                  Showing Julia set for c = ({juliaC.x.toFixed(4)}, {juliaC.y.toFixed(4)})
                </p>
              )}

              {!isJulia && (
                <p className="text-xs text-muted-foreground">
                  Shift+click on the Mandelbrot set to view its corresponding Julia set
                </p>
              )}
            </div>

            <div className="space-y-4 p-4 border border-border rounded-lg">
              <h2 className="font-medium">Color Palette</h2>

              <Select value={palette} onValueChange={(v) => setPalette(v as ColorPalette)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="classic">Classic</SelectItem>
                  <SelectItem value="fire">Fire</SelectItem>
                  <SelectItem value="ocean">Ocean</SelectItem>
                  <SelectItem value="psychedelic">Psychedelic</SelectItem>
                  <SelectItem value="grayscale">Grayscale</SelectItem>
                  <SelectItem value="neon">Neon</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 p-4 border border-border rounded-lg text-sm">
              <h2 className="font-medium">About</h2>
              <p className="text-muted-foreground">
                The Mandelbrot set is the set of complex numbers c for which the function
                f(z) = z² + c does not diverge when iterated from z = 0.
              </p>
              <p className="text-muted-foreground">
                Julia sets are related fractals where c is fixed and we vary the starting point z.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
