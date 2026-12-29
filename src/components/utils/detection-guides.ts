import type { Box } from "@/types/detector-types";

export type Candidate = Box & { score?: number };
export type Guide = Candidate & { id: string; kind: "Face" | "Plate" };

export function visibleGuides(kind: Guide["kind"], boxes: Candidate[], threshold: number): Guide[] {
  return boxes.map((box, i) => ({ ...box, kind, id: kind.charAt(0) + String(i + 1) }))
    .filter(box => (box.score ?? 1) >= threshold && box.w > 0 && box.h > 0);
}

export function overlap(a: Box, b: Box) {
  const width = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const height = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const intersection = width * height;
  const union = a.w * a.h + b.w * b.h - intersection;
  return union > 0 ? intersection / union : 0;
}
