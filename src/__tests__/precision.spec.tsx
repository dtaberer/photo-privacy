import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createCanvas } from "@napi-rs/canvas";
import RegionReview from "../components/RegionReview";
import { tiles, mergeFaces, mergePlates } from "../components/utils/deep-scan";
import { softwareBlur } from "../components/utils/portable-blur";

describe("precision redaction", () => {
  it.each([{ w: 0, h: 500 }, { w: 500, h: 0 }])("rejects unloaded image dimensions %o", (size) => {
    expect(() => tiles(size)).toThrow("Image has no dimensions");
  });
  it("softens sharp edges when canvas filters are unavailable without reducing opacity", () => {
    const canvas = createCanvas(70, 25);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 70, 25);
    ctx.fillStyle = "black";
    ctx.fillRect(35, 0, 35, 25);
    softwareBlur(ctx as unknown as CanvasRenderingContext2D, 5);
    const pixel = (x: number) => ctx.getImageData(x, 10, 1, 1).data;
    expect(pixel(34)[0]).toBeLessThan(200);
    expect(pixel(35)[0]).toBeGreaterThan(60);
    expect(pixel(35)[3]).toBe(255);
    expect(pixel(65)[0]).toBe(0);
  });
  it.each([
    [1536, 1024],
    [973, 1801],
    [2048, 300],
  ])("covers %i by %i including tile seams", (w, h) => {
    const sections = tiles({ w, h });
    expect(sections.length).toBeLessThanOrEqual(9);
    for (let y = 0; y <= h; y += h / 16)
      for (let x = 0; x <= w; x += w / 16)
        expect(
          sections.some(
            (b) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h,
          ),
        ).toBe(true);
  });
  it("keeps plate IDs stable and adds each new detection once", () => {
    const first = { x: 20, y: 15, w: 45, h: 11, conf: 0.15 };
    const distant = { ...first, x: 120, conf: 0.8 };
    const result = mergePlates(
      [first],
      [distant, { ...first, x: 21, conf: 0.7 }, { ...distant, x: 122 }],
    );
    expect(result).toEqual([{ ...first, w: 46, conf: 0.7 }, { ...distant, w: 47 }]);
    expect(first.conf).toBe(0.15);
  });
  it("keeps face IDs and masks stable across tiles, neighbours and rescans", () => {
    const face = { x: 20, y: 40, w: 22, h: 26, score: 0.52 };
    const nearby = { ...face, x: 40, score: 0.78 };
    const extra = [nearby, { ...nearby, x: 41 }, { ...face, x: 21, score: 0.85 }];
    const merged = mergeFaces([face], extra);
    expect(merged).toMatchObject([{ ...face, w: 23, score: 0.85 }, { ...nearby, w: 23 }]);
    expect(merged[0]?.masks).toHaveLength(2);
    expect(mergeFaces(merged, extra)).toEqual(merged);
    expect(face.score).toBe(0.52);
  });
  it("extends a partial plate on all sides without dropping a stronger score", () => {
    const partial = { x: 15, y: 12, w: 30, h: 8, conf: 0.9 };
    const full = { x: 10, y: 10, w: 50, h: 12, conf: 0.6 };
    const expected = [{ ...full, conf: 0.9 }];
    expect(mergePlates([partial], [full])).toEqual(expected);
    expect(mergePlates([], [full, partial])).toEqual(expected);
    expect(partial.w).toBe(30);
  });

  it("retains both tile masks when a higher scoring face is partial", () => {
    const small = { x: 15, y: 15, w: 30, h: 30 };
    const big = { x: 10, y: 10, w: 40, h: 40 };
    const tiles = [{ ...small, score: 0.95 }, { ...big, score: 0.7 }];
    expect(mergeFaces([], tiles)).toEqual([{ ...big, score: 0.95, masks: [small, big] }]);
  });

  it("previews and applies an in-bounds keyboard cover in photo coordinates at 2x zoom", () => {
    const add = vi.fn();
    const { container } = render(
      <RegionReview size={{ w: 800, h: 400 }} regions={[]} change={vi.fn()}
        imgRef={{ current: null }} tools={{ manual: [], add, remove: vi.fn(), status: "" }}>
        <div />
      </RegionReview>,
    );
    const toggle = screen.getByRole("button", { name: "Manual redaction" });
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.click(toggle);
    const enter = (name: string, value: string) =>
      fireEvent.change(screen.getByRole("spinbutton", { name }), { target: { value } });
    enter("Left", "400");
    enter("Top", "100");
    enter("Width", "401");
    enter("Height", "100");
    const submit = screen.getByRole("button", { name: "Add cover" });
    expect(submit).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(/inside the photo/i);
    expect(add).not.toHaveBeenCalled();
    enter("Width", "200");
    expect(container.querySelector(".review-rect")).toHaveStyle({
      left: "50%", top: "25%", width: "25%", height: "25%",
    });
    fireEvent.click(submit);
    expect(add).toHaveBeenCalledWith({ x: 400, y: 100, w: 200, h: 100 });
    expect(toggle).toHaveFocus();
    fireEvent.click(toggle);
    fireEvent.keyDown(screen.getByLabelText("Left"), { key: "Escape" });
    expect(add).toHaveBeenCalledOnce();
    expect(toggle).toHaveFocus();
    expect(screen.queryByRole("form")).toBeNull();
  });

  it("draws a manual cover at 2x zoom with zero detections and cancels interrupted strokes", () => {
    const add = vi.fn(),
      remove = vi.fn();
    const { container } = render(
      <RegionReview
        size={{ w: 1000, h: 1000 }}
        regions={[]}
        change={vi.fn()}
        imgRef={{ current: null }}
        tools={{ manual: [], add, remove, status: "" }}
      >
        <div />
      </RegionReview>,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const el = container.querySelector(".review-window")!;
    vi.spyOn(el, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 500, 500),
    );
    Object.assign(el, { setPointerCapture: vi.fn() });
    const e = {
      pointerId: 2,
      isPrimary: true,
      button: 0,
      clientX: 200,
      clientY: 150,
    };
    click("Zoom in");
    click("Manual redaction");
    fireEvent.pointerDown(el, e);
    fireEvent.pointerCancel(el, e);
    expect(add).not.toHaveBeenCalled();
    click("Manual redaction");
    fireEvent.pointerDown(el, e);
    fireEvent.pointerUp(el, { ...e, clientX: 100, clientY: 50 });
    expect(add).toHaveBeenCalledWith({
      x: 350,
      y: 300,
      w: expect.closeTo(100),
      h: expect.closeTo(100),
    });
    expect(screen.queryByRole("button", { name: "Deep Scan" })).toBeNull();
    click("Zoom out");
    expect(screen.getByRole("button", { name: "Zoom out" })).toBeDisabled();
    expect(screen.getByText("100%")).toBeInTheDocument();
  });
});
