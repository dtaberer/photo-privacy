import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import RegionReview from "../components/RegionReview";
import {
  reviewRegions,
  reviewPage,
  updateChoices,
  inArea,
  type Choices,
} from "../components/utils/selection";

const size = { w: 1000, h: 1000 };
const boxes = Array.from({ length: 32 }, (_, i) => ({
  x: i * 25,
  y: 100,
  w: 20,
  h: 20 + 5 * i,
  score: 0.75 + i * 0.005,
}));
function Sample({ mixed = false }) {
  const [choices, set] = useState<Choices>(new Map());
  const faces = reviewRegions(
    "Face",
    mixed ? boxes.slice(0, 2) : boxes,
    0.66,
    choices,
  );
  const plates = reviewRegions(
    "Plate",
    mixed ? boxes.slice(0, 1) : [],
    0.27,
    choices,
  );
  return (
    <RegionReview
      regions={[...faces, ...plates]}
      change={(items, value) => set(updateChoices(choices, items, value))}
      size={size}
      imgRef={{ current: null }}
    >
      <div data-testid="photo" />
    </RegionReview>
  );
}
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
describe("Selective redaction", () => {
  it("keeps the review controls usable without a thumbnail context", () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    try {
      render(<Sample mixed />);
      click(/Card F1 /);
      expect(screen.getByRole("button", { name: /Card F1 / })).toHaveAttribute("aria-pressed", "false");
    } finally {
      spy.mockRestore();
    }
  });
  it("draws both redacted review cards from the original photo only", () => {
    const photo = document.createElement("img");
    Object.defineProperty(photo, "naturalWidth", { value: size.w });
    const ctx = document.createElement("canvas").getContext("2d")!;
    const canvas: { getContext(kind: "2d"): CanvasRenderingContext2D | null } = HTMLCanvasElement.prototype;
    const spy = vi.spyOn(canvas, "getContext").mockReturnValue(ctx);
    try {
      const regions = [
        ...reviewRegions("Face", boxes.slice(0, 1), 0.66, new Map()),
        ...reviewRegions("Plate", boxes.slice(1, 2), 0.27, new Map()),
      ];
      render(
        <RegionReview size={size} imgRef={{ current: photo }} regions={regions} change={vi.fn()}>
          <div />
        </RegionReview>,
      );
      expect(ctx.drawImage).toHaveBeenCalledTimes(2);
      for (const box of regions) {
        expect(ctx.drawImage).toHaveBeenCalledWith(
          photo, box.x, box.y, box.w, box.h, 0, 0, expect.any(Number), 96,
        );
        expect(screen.getByRole("button", { name: new RegExp("Card " + box.id) }))
          .toHaveAttribute("aria-pressed", "true");
      }
    } finally {
      spy.mockRestore();
    }
  });
  it("keeps original indices and explicit decisions across threshold changes", () => {
    const initial = reviewRegions("Face", boxes, 0.8, new Map());
    expect(initial[0]).toMatchObject({ id: "F11", index: 10 });
    const choices = updateChoices(new Map(), initial.slice(0, 1), false);
    expect(reviewRegions("Face", boxes, 0.99, choices)).toEqual([
      { ...initial[0], redacted: false },
    ]);
    expect(reviewRegions("Plate", boxes, 0.99, choices)).toHaveLength(0);
    expect(
      reviewRegions("Face", boxes, 0.99, updateChoices(choices, initial, null)),
    ).toHaveLength(0);
  });
  it("keeps plates and faces separate when changing a group", () => {
    render(<Sample mixed />);
    expect(screen.queryByText("Select area")).toBeNull();
    expect(
      within(screen.getByRole("region", { name: "Faces" })).getAllByRole(
        "button",
      ),
    ).toHaveLength(2);
    click("License plates");
    click("Reveal plates");
    click("All");
    expect(screen.getByText(/2 redacted · 1 visible/)).toBeInTheDocument();
    click(/Box F1 /);
    click(/Card P1 /);
    expect(screen.getByRole("button", { name: /Card F1 / })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByRole("button", { name: /Box P1 / })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    click("Reset selections");
    expect(screen.getByText(/3 redacted · 0 visible/)).toBeInTheDocument();
  });
  it("pages by size and tracks revealed faces outside the current page", () => {
    render(<Sample />);
    expect(screen.getAllByRole("button", { name: /Card F/ })).toHaveLength(12);
    click(/Card F32 /);
    click("Next page");
    click("Next page");
    expect(screen.getByText("25–32 of 32")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Box F32 / })).toBeNull();
    fireEvent.change(screen.getByLabelText("Filter detections"), {
      target: { value: "visible" },
    });
    expect(screen.getByText("1–1 of 1")).toBeInTheDocument();
    click("Redact all");
    expect(screen.getByText("No matches")).toBeInTheDocument();
    click("Zoom in");
    click("200%");
    click("Hide boxes");
    expect(screen.getByText("Show boxes")).toBeInTheDocument();
  });
  it("applies a zoomed region across pages and ignores faces whose centres are outside", () => {
    const { container } = render(<Sample />);
    const view = container.querySelector(".review-window")!;
    vi.spyOn(view, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 500, 500),
    );
    Object.assign(view, { setPointerCapture: vi.fn() });
    const drag = () => {
      click("Select area");
      const event = { pointerId: 1, button: 0, isPrimary: true };
      fireEvent.pointerDown(view, { ...event, clientX: 250, clientY: 200 });
      fireEvent.pointerUp(view, { ...event, clientX: 0, clientY: 0 });
    };
    drag();
    click("Reveal inside");
    expect(screen.getByText(/12 redacted · 20 visible/)).toBeInTheDocument();
    click("Reveal all");
    drag();
    click("Redact outside");
    expect(screen.getByText(/12 redacted · 20 visible/)).toBeInTheDocument();
    drag();
    click("Redact inside");
    expect(screen.getByText(/32 redacted · 0 visible/)).toBeInTheDocument();
    click("Zoom in");
    drag();
    click("Clear area");
    expect(screen.queryByText("Clear area")).toBeNull();
    expect(inArea(boxes[0]!, { x: 0, y: 0, w: 9, h: 200 })).toBe(false);
  });
  it("bounds a thousand-item review to twelve results and handles short final pages", () => {
    const items = reviewRegions(
      "Face",
      Array.from({ length: 1000 }, (_, i) => ({
        ...boxes[0]!,
        score: i / 1000,
      })),
      0,
      new Map(),
    );
    expect(reviewPage(items, size, "all", "low", 0).items).toHaveLength(12);
    expect(reviewPage(items, size, "small", "high", 0).items[0]?.id).toBe(
      "F1000",
    );
    expect(reviewPage(items, size, "small", "low", 100).items).toHaveLength(4);
  });
});
