import type { Box, Size } from "@/types/detector-types";
import type { Candidate, Guide } from "./detection-guides";

export type Choices = ReadonlyMap<string, boolean>;
export type Region = Guide & { index: number; redacted: boolean };
export type Change = (targets: Region[], value: boolean | null) => void;

export function reviewRegions(
  kind: Guide["kind"],
  boxes: Candidate[],
  min: number,
  choices: Choices,
): Region[] {
  return boxes.flatMap((box, index) => {
    const id = kind[0] + String(index + 1);
    if (
      box.w <= 0 ||
      box.h <= 0 ||
      (!choices.has(id) && (box.score ?? 1) < min)
    )
      return [];
    return [{ ...box, id, kind, index, redacted: choices.get(id) ?? true }];
  });
}

export function updateChoices(
  previous: Choices,
  targets: Region[],
  value: boolean | null,
) {
  const next = new Map(previous);
  for (const region of targets) {
    if (value === null) next.delete(region.id);
    else next.set(region.id, value);
  }
  return next;
}

export function inArea(box: Box, rect: Box) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  return (
    cx >= rect.x &&
    cy >= rect.y &&
    cx <= rect.x + rect.w &&
    cy <= rect.y + rect.h
  );
}

export function reviewPage(
  items: Region[],
  size: Size,
  filter: string,
  sort: string,
  page: number,
) {
  const list = items.filter((item) => {
    const ratio = item.h / size.h;
    if (filter === "visible") return !item.redacted;
    return (
      filter === "all" ||
      filter === (ratio >= 0.12 ? "large" : ratio >= 0.06 ? "medium" : "small")
    );
  });
  list.sort((a, b) => {
    if (sort === "size") return b.w * b.h - a.w * a.h;
    if (a.score == null || b.score == null)
      return Number(a.score == null) - Number(b.score == null);
    return sort === "high" ? b.score - a.score : a.score - b.score;
  });
  const start =
    Math.max(0, Math.min(page, Math.ceil(list.length / 12) - 1)) * 12;
  return { start, total: list.length, items: list.slice(start, start + 12) };
}
