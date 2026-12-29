import {
  useRef,
  useState,
  useEffect,
  type ReactNode,
  type RefObject,
  type PointerEvent,
} from "react";
import type { Box, Size } from "@/types/detector-types";
import {
  inArea,
  reviewPage,
  type Region,
  type Change,
} from "./utils/selection";
import "./review.css";

type Sources = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  imgRef: RefObject<HTMLImageElement | null>;
};
type Props = Sources & {
  children: ReactNode;
  regions?: Region[];
  change?: Change;
  size: Size;
  atLimit?: boolean;
  excluded?: number;
};
const types = ["Face", "Plate"] as const;
const labels = { Face: "Faces", Plate: "License plates" };
const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
function bounds(box: Box, size: Size) {
  return {
    left: (100 * box.x) / size.w + "%",
    top: (100 * box.y) / size.h + "%",
    width: (100 * box.w) / size.w + "%",
    height: (100 * box.h) / size.h + "%",
  };
}

function Crop({ box, canvasRef, imgRef }: Sources & { box: Region }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Read the composited preview only after both detectors have painted.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const thumb = ref.current,
        img = imgRef.current,
        overlay = canvasRef.current;
      const ctx = thumb?.getContext("2d");
      if (!thumb || !ctx || !img?.naturalWidth || !overlay?.width) return;
      ctx.clearRect(0, 0, thumb.width, thumb.height);
      for (const source of [img, overlay])
        ctx.drawImage(
          source,
          box.x,
          box.y,
          box.w,
          box.h,
          0,
          0,
          thumb.width,
          thumb.height,
        );
    });
    return () => cancelAnimationFrame(frame);
  });
  return (
    <canvas
      aria-hidden="true"
      ref={ref}
      width={box.kind === "Face" ? 72 : 136}
      height={78}
    />
  );
}

export default function RegionReview({
  children,
  regions,
  change,
  size,
  atLimit,
  excluded = 0,
  canvasRef,
  imgRef,
}: Props) {
  const [kind, setKind] = useState("All");
  const [filter, setFilter] = useState("all");
  const [order, setOrder] = useState("size");
  const [page, setPage] = useState(0);
  const [show, setShow] = useState(true);
  const [focus, setFocus] = useState("");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [drawing, setDrawing] = useState(false);
  const [area, setArea] = useState<Box | null>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const all = regions ?? [];
  const crowd = all.length > 20;
  const active = !!regions && !!change && !!size.w && !!size.h;
  const effectiveKind = all.some((r) => r.kind === kind) ? kind : "All";
  // Do not reuse an area after a rescan or a change of detection type.
  const context = active && crowd ? effectiveKind : null;
  const [previousContext, setPreviousContext] = useState(context);
  if (previousContext !== context) {
    setPreviousContext(context);
    setDrawing(false);
    setArea(null);
    setZoom(1);
    setPage(0);
    setFilter("all");
    setFocus("");
  }
  const scope = all.filter(
    (r) => effectiveKind === "All" || effectiveKind === r.kind,
  );
  const result = crowd
    ? reviewPage(scope, size, filter, order, page)
    : { start: 0, total: scope.length, items: scope };
  const visible = all.filter((r) => !r.redacted);
  const inside = area ? scope.filter((r) => inArea(r, area)) : [];
  const scale = crowd ? zoom : 1;
  const canDraw = crowd && drawing;
  function clear() {
    drag.current = null;
    setDrawing(false);
    setArea(null);
  }
  function magnify(next: number) {
    clear();
    setPan({ x: (next - 1) / 2, y: (next - 1) / 2 });
    setZoom(next);
  }
  function apply(targets: Region[], value: boolean | null) {
    change?.(targets, value);
    clear();
    setFocus("");
  }
  function pointer(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width,
      y = (e.clientY - rect.top) / rect.height;
    if (e.type === "pointerdown") {
      if (
        !crowd ||
        e.button !== 0 ||
        !e.isPrimary ||
        (!canDraw && (zoom === 1 || (e.target as Element).closest("button")))
      )
        return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id: e.pointerId, x, y, left: pan.x, top: pan.y };
      return;
    }
    const start = drag.current;
    if (!start || start.id !== e.pointerId) return;
    if (canDraw) {
      const px = (n: number) => clamp((n + pan.x) / zoom, 1) * size.w;
      const py = (n: number) => clamp((n + pan.y) / zoom, 1) * size.h;
      setArea({
        x: px(Math.min(x, start.x)),
        y: py(Math.min(y, start.y)),
        w: Math.abs(px(x) - px(start.x)),
        h: Math.abs(py(y) - py(start.y)),
      });
    } else {
      setPan({
        x: clamp(start.left + start.x - x, zoom - 1),
        y: clamp(start.top + start.y - y, zoom - 1),
      });
    }
    if (e.type === "pointerup") {
      drag.current = null;
      setDrawing(false);
    }
  }
  function button(r: Region, overlay: boolean) {
    const status = r.redacted ? "Redacted" : "Visible";
    const score = r.score == null ? "" : (r.score * 100).toFixed(1) + "%";
    return (
      <button
        key={r.id}
        type="button"
        className={
          (overlay ? "review-box" : "review-chip") +
          (focus === r.id ? " highlighted" : "")
        }
        style={overlay ? bounds(r, size) : undefined}
        aria-pressed={r.redacted}
        aria-label={`${overlay ? "Box" : "Card"} ${r.id} · ${status} · ${score}`}
        onClick={() => apply([r], !r.redacted)}
        onMouseEnter={() => setFocus(r.id)}
        onMouseLeave={() => setFocus("")}
        onFocus={() => setFocus(r.id)}
        onBlur={() => setFocus("")}
      >
        {overlay ? (
          <span>
            {r.id}
            {!crowd && score ? " · " + score : ""}
          </span>
        ) : (
          <>
            <Crop box={r} imgRef={imgRef} canvasRef={canvasRef} />
            <span>
              <strong>{r.id}</strong> {score}
              <br />
              {status}
            </span>
          </>
        )}
      </button>
    );
  }
  return (
    <>
      {active && (
        <div className="review-bar">
          <strong aria-live="polite">
            {crowd ? "Crowd mode · " : ""}
            {all.length - visible.length} redacted · {visible.length} visible
          </strong>
          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-pressed={show}
          >
            {show ? "Hide" : "Show"} boxes
          </button>
          {crowd && (
            <>
              <button
                type="button"
                aria-pressed={drawing}
                onClick={() => {
                  clear();
                  setDrawing(!drawing);
                }}
              >
                Select area
              </button>
              <button
                type="button"
                disabled={zoom === 1}
                aria-label="Zoom out"
                onClick={() => magnify(zoom - 1)}
              >
                −
              </button>
              <button
                type="button"
                title="Fit photo"
                onClick={() => magnify(1)}
              >
                {zoom * 100}%
              </button>
              <button
                type="button"
                disabled={zoom === 4}
                aria-label="Zoom in"
                onClick={() => magnify(zoom + 1)}
              >
                +
              </button>
              <small>
                {drawing
                  ? "Drag around detection centres"
                  : zoom > 1
                    ? "Drag the photo to pan"
                    : "Largest faces appear first by default"}
              </small>
            </>
          )}
          {excluded > 0 && (
            <strong className="review-warning">
              {excluded} excluded by higher confidence settings
            </strong>
          )}
          {atLimit && (
            <strong className="review-warning" role="alert">
              Face scan limit reached. Check for missed faces before sharing.
            </strong>
          )}
        </div>
      )}
      <div
        className="review-window"
        style={{
          touchAction: canDraw || scale > 1 ? "none" : "auto",
          cursor: canDraw ? "crosshair" : scale > 1 ? "grab" : "auto",
        }}
        onPointerDown={pointer}
        onPointerMove={pointer}
        onPointerUp={pointer}
        onPointerCancel={clear}
      >
        <div
          className="review-surface"
          style={{
            transform:
              scale > 1
                ? `translate(${-pan.x * 100}%,${-pan.y * 100}%) scale(${scale})`
                : undefined,
          }}
        >
          {children}
        </div>
        {active && (
          <div
            className="review-overlay"
            style={{
              pointerEvents: canDraw ? "none" : undefined,
              width: scale * 100 + "%",
              height: scale * 100 + "%",
              left: scale > 1 ? -pan.x * 100 + "%" : 0,
              top: scale > 1 ? -pan.y * 100 + "%" : 0,
            }}
          >
            {show && result.items.map((r) => button(r, true))}
            {crowd && area && (
              <div className="review-rect" style={bounds(area, size)} />
            )}
          </div>
        )}
      </div>
      {active && (
        <div className="review-panel">
          {crowd && area && !drawing && (
            <div className="review-bar">
              <strong>
                {inside.length} of {scope.length} centres inside ·{" "}
                {effectiveKind === "All"
                  ? "All types"
                  : labels[effectiveKind as Region["kind"]]}
              </strong>
              <button
                type="button"
                disabled={!inside.length}
                onClick={() => apply(inside, true)}
              >
                Redact inside
              </button>
              <button
                type="button"
                disabled={!inside.length}
                onClick={() => apply(inside, false)}
              >
                Reveal inside
              </button>
              <button
                type="button"
                disabled={!inside.length || inside.length === scope.length}
                onClick={() =>
                  apply(
                    scope.filter((r) => !inArea(r, area)),
                    true,
                  )
                }
              >
                Redact outside
              </button>
              <button type="button" onClick={clear}>
                Clear area
              </button>
            </div>
          )}
          <div className="review-bar">
            {types.every((t) => all.some((r) => r.kind === t)) &&
              (["All", ...types] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={effectiveKind === t}
                  onClick={() => {
                    clear();
                    setKind(t);
                    setPage(0);
                  }}
                >
                  {t === "All" ? t : labels[t]}
                </button>
              ))}
            {crowd && (
              <>
                <select
                  aria-label="Filter detections"
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="all">All sizes</option>
                  <option value="large">Large</option>
                  <option value="medium">Medium</option>
                  <option value="small">Small</option>
                  <option value="visible">Visible only</option>
                </select>
                <select
                  aria-label="Sort detections"
                  value={order}
                  onChange={(e) => {
                    setOrder(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="size">Largest first</option>
                  <option value="low">Lowest confidence</option>
                  <option value="high">Highest confidence</option>
                </select>
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={!result.start}
                  onClick={() => setPage(result.start / 12 - 1)}
                >
                  ‹
                </button>
                <span aria-live="polite">
                  {result.total
                    ? `${result.start + 1}–${result.start + result.items.length} of ${result.total}`
                    : "No matches"}
                </span>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={result.start + 12 >= result.total}
                  onClick={() => setPage(result.start / 12 + 1)}
                >
                  ›
                </button>
              </>
            )}
          </div>
          {types.map((t) => {
            const items = result.items.filter((r) => r.kind === t);
            return items.length ? (
              <section key={t} aria-label={labels[t]}>
                <strong>{labels[t]}</strong>
                <div className="review-grid">
                  {items.map((r) => button(r, false))}
                </div>
              </section>
            ) : null;
          })}
          <div className="review-bar">
            <button
              type="button"
              disabled={scope.every((r) => r.redacted)}
              onClick={() => apply(scope, true)}
            >
              Redact{" "}
              {effectiveKind === "All"
                ? "all"
                : effectiveKind === "Face"
                  ? "faces"
                  : "plates"}
            </button>
            <button
              type="button"
              disabled={scope.every((r) => !r.redacted)}
              onClick={() => apply(scope, false)}
            >
              Reveal{" "}
              {effectiveKind === "All"
                ? "all"
                : effectiveKind === "Face"
                  ? "faces"
                  : "plates"}
            </button>
            <button type="button" onClick={() => apply(scope, null)}>
              Reset selections
            </button>
          </div>
          <small>
            {all.length
              ? "Select a box or card to toggle blur. Manual choices override confidence. "
              : "No active detections. "}
            {crowd &&
              "Area and bulk actions cover all pages and sizes of the selected type. "}
            Check for missed details before downloading.
          </small>
        </div>
      )}
    </>
  );
}
