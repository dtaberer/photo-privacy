import type { Size } from "@/types/detector-types";
import { overlap, type Guide } from "./utils/detection-guides";

function label(box: Guide) {
  return box.id + (box.score == null ? " · n/a" : " · " + (100 * box.score).toFixed(1) + "%");
}

export function GuideBoxes({ boxes, size, selected }: {
  boxes: Guide[]; size: Size; selected: string;
}) {
  if (!size.w || !size.h) return null;
  return (
    <div className="det-guides" aria-hidden="true">
      {boxes.map(box => (
        <div key={box.id} className={'det-box det-' + box.kind}
          style={{
            left: (100 * box.x / size.w) + "%", top: (100 * box.y / size.h) + "%",
            width: (100 * box.w / size.w) + "%", height: (100 * box.h / size.h) + "%",
            opacity: !selected || selected === box.id ? 1 : 0.2,
            zIndex: selected === box.id ? 2 : 1,
          }}>
          <span style={{ bottom: box.y < size.h * 0.09 ? "auto" : "100%" }}>{label(box)}</span>
        </div>
      ))}
    </div>
  );
}

export function GuideReport({ boxes, selected, select }: {
  boxes: Guide[]; selected: string; select: (id: string) => void;
}) {
  let best = 0;
  let pair = "";
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      if (a.kind !== b.kind || (selected && a.id !== selected && b.id !== selected)) continue;
      const ratio = overlap(a, b);
      if (ratio > best) {
        best = ratio;
        pair = a.id + " / " + b.id;
      }
    }
  }
  return (
    <div className="det-report">
      <strong>Detection boxes · Preview only</strong>
      <div>F = face · P = plate · n/a = no score. Select a box to highlight it.</div>
      <div className="det-list">
        {boxes.map(box => (
          <button key={box.id} type="button" className={"det-" + box.kind}
            aria-pressed={box.id === selected}
            onClick={() => select(selected === box.id ? "" : box.id)}>
            {label(box)}
          </button>
        ))}
      </div>
      <div aria-live="polite">{!boxes.length ? "No active detections" : pair
        ? "Highest same-type overlap (IoU) · " + pair + " · " + (best * 100).toFixed(1) + "%"
        : "No same-type overlap"}</div>
    </div>
  );
}
