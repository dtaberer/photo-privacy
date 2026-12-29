import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GuideBoxes, GuideReport } from "../components/DetectionGuides";
import { overlap, visibleGuides } from "../components/utils/detection-guides";

const a = { x: 10, y: 10, w: 60, h: 60, score: 0.8 };
const b = { ...a, x: 30 };
const size = { w: 200, h: 100 };

describe("Detection guides", () => {
  it("preserves IDs when filtering and does not invent scores", () => {
    const boxes = visibleGuides("Face", [{ ...a, score: 0.6 }, a, { ...b, score: undefined }], 0.8);
    expect(boxes.map(box => box.id)).toEqual(["F2", "F3"]);
    const { container } = render(<GuideBoxes boxes={boxes} size={size} selected="" />);
    expect(screen.getByText("F3 · n/a")).toBeInTheDocument();
    expect(container.querySelector(".det-box")).toHaveStyle({ width: "30%", left: "5%" });
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("reports same-type overlap and allows a single box to be highlighted", () => {
    const select = vi.fn();
    const boxes = [...visibleGuides("Face", [a, b], 0.66), ...visibleGuides("Plate", [a], 0.27)];
    render(<GuideReport boxes={boxes} selected="" select={select} />);
    expect(screen.getByText(/F1 \/ F2 · 50.0%/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /F2/ }));
    expect(select).toHaveBeenCalledWith("F2");
    expect(overlap(a, a)).toBe(1);
    expect(overlap(a, { ...b, x: 70 })).toBe(0);
  });

  it("clears the report when no matches remain", () => {
    render(<GuideReport boxes={[]} selected="" select={vi.fn()} />);
    expect(screen.getByText("No active detections")).toBeInTheDocument();
  });
});
