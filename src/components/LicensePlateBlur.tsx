import { mergePlates, tiles } from "./utils/deep-scan";
import React, {
  forwardRef,
  useImperativeHandle,
  useCallback,
  useRef,
} from "react";
import { ort, createOrtSession, ortForceBasicWasm } from "../ort-setup";
import {
  letterbox,
  nms,
  firstValue,
  parseYolo,
  get2D,
  blurPatchWithFeather,
  filterByMinConf,
} from "./utils/license-plate-blur-utils";
import type {
  Box,
  PerformanceReport,
  BlurHandler,
} from "@/types/detector-types";
import type { Tensor } from "onnxruntime-web";
import { LicensePlateBlurConstants } from "@/config/constants";

let plateSession: ort.InferenceSession | null = null;
let plateInputName = "";

export type BoxWithConf = Box & { conf: number };

interface LicensePlateBlurProps {
  imgRef: React.RefObject<HTMLImageElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  opts: {
    modelSize: number;
    confThresh: number;
    blurStrength: number; // 0–100
    setPerfReport: React.Dispatch<React.SetStateAction<PerformanceReport>>;
    featherPx?: number;
  };
}

async function ensurePlateSession(
  modelUrl: string,
): Promise<{ plateSession: ort.InferenceSession; plateInputName: string }> {
  if (plateSession) return { plateSession, plateInputName };
  ortForceBasicWasm();
  const resp = await fetch(modelUrl, { cache: "no-store" });
  if (!resp.ok) throw new Error(`Model HTTP ${resp.status}`);
  const buf = await resp.arrayBuffer();
  const sess = await createOrtSession(buf);
  plateSession = sess;
  plateInputName =
    (sess as unknown as { inputNames?: string[] }).inputNames?.[0] ?? "images";
  return { plateSession, plateInputName };
}

export const LicensePlateBlur = forwardRef<BlurHandler, LicensePlateBlurProps>(
  ({ imgRef, canvasRef, opts }, ref) => {
    const runningRef = useRef(false);

    const cache = useRef<BoxWithConf[]>([]);
    const redraw = useCallback(
      (indices?: ReadonlySet<number>) => {
        const img = imgRef.current;
        const canvas = canvasRef.current;
        if (!img || !canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Redaction canvas unavailable");

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const filtered = indices
          ? cache.current.filter((_, i) => indices.has(i))
          : filterByMinConf<BoxWithConf>(cache.current, opts.confThresh);
        for (const b of filtered) {
          const sx = Math.max(0, Math.floor(b.x));
          const sy = Math.max(0, Math.floor(b.y));
          const sw = Math.min(canvas.width - sx, Math.ceil(b.x + b.w) - sx);
          const sh = Math.min(canvas.height - sy, Math.ceil(b.y + b.h) - sy);
          if (sw > 0 && sh > 0) {
            blurPatchWithFeather(
              ctx,
              img as HTMLImageElement,
              sx,
              sy,
              sw,
              sh,
              opts.blurStrength,
              opts.featherPx ?? 0,
            );
          }
        }
      },
      [canvasRef, imgRef, opts.blurStrength, opts.confThresh, opts.featherPx],
    );

    const deepScan = useCallback(
      async (progress?: (index: number, total: number) => void) => {
        const img = imgRef.current;
        if (!img || runningRef.current)
          throw new Error("Plate scanner unavailable");
        runningRef.current = true;
        try {
          const { plateSession, plateInputName } = await ensurePlateSession(
            LicensePlateBlurConstants.MODEL_URL,
          );
          const S = LicensePlateBlurConstants.MODEL_SIZE;
          const extra: BoxWithConf[] = [];
          const sections = tiles({
            w: img.naturalWidth,
            h: img.naturalHeight,
          });
          for (const [i, tile] of sections.entries()) {
            progress?.(i + 1, sections.length);
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() => resolve()),
            );
            const { input, scale, pad } = letterbox(img, S, tile);
            const tensor = new ort.Tensor("float32", input, [1, 3, S, S]);
            try {
              const out = await plateSession.run({ [plateInputName]: tensor });
              try {
                const { data, dims } = get2D(
                  firstValue(out) as unknown as Tensor,
                );
                const boxes = parseYolo(data, dims, {
                  conf: LicensePlateBlurConstants.CONFIDENCE_THRESHOLD,
                  pad,
                  scale,
                  padRatio: LicensePlateBlurConstants.PAD_RATIO,
                });
                for (const b of nms(
                  boxes,
                  LicensePlateBlurConstants.IOU_THRESHOLD,
                )) {
                  const x = Math.max(0, b.x),
                    y = Math.max(0, b.y);
                  const w = Math.min(tile.w, b.x + b.w) - x,
                    h = Math.min(tile.h, b.y + b.h) - y;
                  if (w > 0 && h > 0)
                    extra.push({
                      x: x + tile.x,
                      y: y + tile.y,
                      w,
                      h,
                      conf: b.conf,
                    });
                }
              } finally {
                Object.values(out).forEach((o) => o.dispose());
              }
            } finally {
              tensor.dispose();
            }
          }
          cache.current = mergePlates(cache.current, extra);
        } finally {
          runningRef.current = false;
        }
      },
      [imgRef],
    );

    const run = useCallback(async () => {
      if (runningRef.current) return false;
      runningRef.current = true;
      try {
        // Yield to the browser so UI (spinner) can paint before heavy sync work
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
        const img = imgRef.current;
        const canvas = canvasRef.current;
        if (!img || !canvas || !canvas.getContext("2d")) return false;

        const { plateSession, plateInputName } = await ensurePlateSession(
          LicensePlateBlurConstants.MODEL_URL,
        );

        const t0 = performance.now();

        const modelSize = LicensePlateBlurConstants.MODEL_SIZE;
        const { input, scale, pad } = letterbox(img, modelSize);
        const tensor = new ort.Tensor("float32", input, [
          1,
          3,
          modelSize,
          modelSize,
        ]);

        const feeds: Record<string, Tensor> = {
          [plateInputName]: tensor as unknown as Tensor,
        };

        const t1 = performance.now();
        const out = await plateSession.run(feeds);
        const t2 = performance.now();

        const first = firstValue(out) as unknown as Tensor;
        const { data, dims } = get2D(first);
        const raw = parseYolo(data, dims, {
          conf: LicensePlateBlurConstants.CONFIDENCE_THRESHOLD,
          pad,
          scale,
          padRatio: LicensePlateBlurConstants.PAD_RATIO,
          max: 30000,
        });
        cache.current = nms(
          raw,
          LicensePlateBlurConstants.IOU_THRESHOLD,
        ) as BoxWithConf[];

        redraw();

        const t3 = performance.now();
        const filteredCount = filterByMinConf<BoxWithConf>(
          cache.current,
          opts.confThresh,
        ).length;
        opts.setPerfReport({
          count: filteredCount,
          timings: {
            preprocess: t1 - t0,
            run: t2 - t1,
            post: t3 - t2,
            total: t3 - t0,
          },
          total: t3 - t0,
        });
        return true;
      } catch (e) {
        cache.current = [];
        console.error("License plate scan failed", e);
        return false;
      } finally {
        runningRef.current = false;
      }
    }, [imgRef, canvasRef, redraw, opts]);

    useImperativeHandle(
      ref,
      () => ({
        run,
        deepScan,
        redraw,
        getDetections: () =>
          cache.current.map(({ x, y, w, h, conf }) => ({
            x,
            y,
            w,
            h,
            score: conf,
          })),
        getFilteredCount: (conf: number) =>
          filterByMinConf<BoxWithConf>(cache.current, conf).length,
        reset: () => {
          cache.current = [];
        },
      }),
      [run, redraw, deepScan],
    );

    return null;
  },
);

export default LicensePlateBlur;
