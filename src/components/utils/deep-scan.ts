import type { Box, Size } from "@/types/detector-types";
import { iou } from "./license-plate-blur-utils";

type Plate = Box & { conf: number };

export function tiles({ w, h }: Size) {
  if (w <= 0 || h <= 0) throw new Error("Image has no dimensions");
  // About 2.56x magnification, at least 20% overlap, up to nine tiles.
  const side = Math.ceil(Math.max(w, h) * 0.39);
  function origins(n: number) {
    const end = Math.max(0, n - side);
    const steps = Math.ceil(end / (side * 0.8));
    return Array.from({ length: steps + 1 }, (_, i) =>
      Math.round((i * end) / Math.max(1, steps)),
    );
  }
  return origins(h).flatMap((y) =>
    origins(w).map((x) => ({
      x,
      y,
      w: Math.min(w, side),
      h: Math.min(h, side),
    })),
  );
}

function union(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x, y,
    w: Math.max(a.x + a.w, b.x + b.w) - x,
    h: Math.max(a.y + a.h, b.y + b.h) - y,
  };
}

// Keep the original index for review choices, even if a tile extends the mask.
export function mergePlates(base: Plate[], extra: Plate[]) {
  const result = base.map((b) => ({ ...b }));
  for (const b of [...extra].sort((a, b) => b.conf - a.conf)) {
    const match = result.find((a) => iou(a, b) > 0.25);
    if (!match) result.push({ ...b });
    else Object.assign(match, union(match, b), { conf: Math.max(match.conf, b.conf) });
  }
  return result;
}

export type FaceMasks = { masks?: readonly Box[] };
type ScoredFace = Box & { score?: number } & FaceMasks;

function geometry({ x, y, w, h }: Box): Box {
  return { x, y, w, h };
}

export function mergeFaces<T extends ScoredFace>(base: T[], extra: T[]): (T & FaceMasks)[] {
  const result = base.map((b) => ({ ...b }));
  for (const b of [...extra].sort((a, b) => (b.score ?? 1) - (a.score ?? 1))) {
    // Compare the actual detections, not empty corners of the combined bounds.
    const match = result.find((a) => (a.masks ?? [a]).some((m) => iou(m, b) >= 0.35));
    if (!match) {
      result.push({ ...b });
      continue;
    }
    // A single ellipse fitted to the union can expose the old ellipse's edges.
    // Keep each distinct ellipse under one ID and use the union for the review card.
    const masks = match.masks ?? [geometry(match)];
    if (!masks.some((m) => m.x === b.x && m.y === b.y && m.w === b.w && m.h === b.h)) {
      match.masks = [...masks, geometry(b)];
      Object.assign(match, union(match, b));
    }
    if ((b.score ?? 1) > (match.score ?? 1)) match.score = b.score;
  }
  return result;
}
