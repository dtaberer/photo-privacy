import React from "react";

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { within } from "@testing-library/react";
import { PrivacyScrubber } from "../components/PrivacyScrubber"; // relative import = no alias issues

const selection = vi.hoisted(() => ({
  faces: vi.fn(() => [] as {x:number;y:number;w:number;h:number;score:number}[]),
  plates: vi.fn(() => [] as {x:number;y:number;w:number;h:number;score:number}[]),
  deepFaces: vi.fn(),
  deepPlates: vi.fn(),
  redrawFaces: vi.fn(),
  redrawPlates: vi.fn(),
  download: vi.fn(),
}));
vi.mock("../components/utils/download-canvas", () => ({ default: selection.download }));

// Mock BOTH possible helper locations (utils or old component files)
vi.mock("../components/utils/license-plate-blur-utils", () => ({
  runLicensePlateBlurOnCanvas: vi
    .fn()
    .mockResolvedValue({ count: 1, boxes: [{ x: 10, y: 20, w: 100, h: 40 }] }),
}));
vi.mock("../components/utils/face-blur-utils", () => ({
  runFaceBlurOnCanvas: vi
    .fn()
    .mockResolvedValue({ count: 2, boxes: [{ x: 5, y: 5, w: 30, h: 30 }] }),
}));
vi.mock("../components/LicensePlateBlur", () => {
  const runLicensePlateBlurOnCanvas = vi
    .fn()
    .mockResolvedValue(true);
  const Default = React.forwardRef((_props, ref) => {
    React.useImperativeHandle(ref, () => ({
      run: runLicensePlateBlurOnCanvas,
      deepScan: selection.deepPlates,
      redraw: selection.redrawPlates,
      getDetections: selection.plates,
      reset: () => {},
    }));
    return null;
  });
  return {
    default: Default,
    runLicensePlateBlurOnCanvas,
  };
});
vi.mock("../components/FaceBlur", () => {
  const runFaceBlurOnCanvas = vi.fn().mockResolvedValue(true);
  const Default = React.forwardRef((_props, ref) => {
    React.useImperativeHandle(ref, () => ({
      run: runFaceBlurOnCanvas,
      deepScan: selection.deepFaces,
      redraw: selection.redrawFaces,
      getDetections: selection.faces,
      reset: () => {},
    }));
    return null;
  });
  return {
    default: Default,
    runFaceBlurOnCanvas,
  };
});

import * as faceDetector from "../components/utils/face-blur-utils";
import * as plateDetector from "../components/utils/license-plate-blur-utils";
import * as PlateComp from "../components/LicensePlateBlur";
import * as FaceComp from "../components/FaceBlur";

// URL stubs
const createObjectURL = vi.fn<(b: Blob | MediaSource) => string>(
  () => "blob:test"
);
const revokeObjectURL = vi.fn<(u: string) => void>(() => {});
Object.defineProperty(globalThis, "URL", {
  value: { createObjectURL, revokeObjectURL },
  writable: true,
});

// —— strict spy helpers (no `any`) ——
type Spy = ReturnType<typeof vi.fn>;

function hasMock(obj: unknown): obj is { mock: { calls: unknown[] } } {
  return typeof obj === "function" && !!(obj as { mock?: unknown }).mock;
}
function getSpy(mod: unknown, key: string): Spy | null {
  if (!mod || typeof mod !== "object") return null;
  const v = (mod as Record<string, unknown>)[key];
  return hasMock(v) ? (v as Spy) : null;
}
function getCallsSum(
  modA: unknown,
  keyA: string,
  modB: unknown,
  keyB: string
): number {
  const a = getSpy(modA, keyA);
  const b = getSpy(modB, keyB);
  return (a?.mock.calls.length ?? 0) + (b?.mock.calls.length ?? 0);
}

describe("PrivacyScrubber detection triggers", () => {
  beforeEach(() => vi.clearAllMocks());

  it("runs both enabled detectors on scrub", async () => {
    render(<PrivacyScrubber />);

    // Pick a file
    const fileInput = document.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;
    expect(fileInput).not.toBeNull();
    const file = new File(["abc"], "photo.jpg", { type: "image/jpeg" });
    await act(async () => {
      fireEvent.change(fileInput as HTMLInputElement, {
        target: { files: [file] },
      });
    });

    // Simulate image load
    const imgEl = (await screen.findByRole("img")) as HTMLImageElement;
    Object.defineProperty(imgEl, "naturalWidth", {
      value: 1200,
      configurable: true,
    });
    Object.defineProperty(imgEl, "naturalHeight", {
      value: 800,
      configurable: true,
    });
    await act(async () => {
      imgEl.dispatchEvent(new Event("load"));
    });

    // If UI requires pressing Refresh, do it
    const refreshBtn = screen.queryByRole("button", { name: /refresh|scrub image/i });
    if (refreshBtn)
      await act(async () => {
        fireEvent.click(refreshBtn);
      });

    // wait for *either* module’s helper(s) to be called
    await waitFor(() => {
      const plateCalls = getCallsSum(
        plateDetector,
        "runLicensePlateBlurOnCanvas",
        PlateComp,
        "runLicensePlateBlurOnCanvas"
      );
      const faceCalls = getCallsSum(
        faceDetector,
        "runFaceBlurOnCanvas",
        FaceComp,
        "runFaceBlurOnCanvas"
      );
      expect(plateCalls).toBeGreaterThanOrEqual(1);
      expect(faceCalls).toBeGreaterThanOrEqual(1);
      expect(selection.deepFaces).toHaveBeenCalledOnce();
      expect(selection.deepPlates).toHaveBeenCalledOnce();
    });

    const panel = screen.getByRole("group", { name: /license plate redaction/i });
    const slider = within(panel).getByRole("slider", { name: /blur strength/i });
    const plateRun = getSpy(PlateComp, "runLicensePlateBlurOnCanvas");
    const faceRun = getSpy(FaceComp, "runFaceBlurOnCanvas");
    vi.clearAllMocks();
    fireEvent.change(slider, { target: { value: "31" } });
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
    expect(plateRun).not.toHaveBeenCalled();
    expect(faceRun).not.toHaveBeenCalled();
    expect(selection.deepFaces).not.toHaveBeenCalled();
    expect(selection.deepPlates).not.toHaveBeenCalled();
  });

  it.each(["drop", "paste"])(
    "ignores a %s during detection and accepts it once after completion",
    async (method) => {
      render(<PrivacyScrubber />);
      const first = new File(["a"], "first.jpg", { type: "image/jpeg" });
      const next = new File(["b"], "next.jpg", { type: "image/jpeg" });
      const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
      fireEvent.change(input, { target: { files: [first] } });
      fireEvent.load(await screen.findByRole("img"));
      const plates = getSpy(PlateComp, "runLicensePlateBlurOnCanvas")!;
      let finish!: (ok: boolean) => void;
      const pending = new Promise<boolean>((resolve) => { finish = resolve; });
      plates.mockReturnValueOnce(pending);
      const replace = () => {
        if (method === "drop") {
          fireEvent.drop(screen.getByText("Drag & Drop"), {
            dataTransfer: { files: [next] },
          });
        } else {
          fireEvent.paste(window, {
            clipboardData: { items: [{ type: next.type, getAsFile: () => next }] },
          });
        }
      };
      fireEvent.click(screen.getByRole("button", { name: /scrub image/i }));
      await waitFor(() => expect(plates).toHaveBeenCalledTimes(1));
      expect(input).toBeDisabled();
      replace();
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(createObjectURL).toHaveBeenCalledWith(first);
      await act(async () => { finish(true); });
      await waitFor(() => expect(input).toBeEnabled());
      replace();
      expect(createObjectURL).toHaveBeenCalledTimes(2);
      expect(createObjectURL).toHaveBeenLastCalledWith(next);
    }
  );

  it.each(["Blur License Plates", "Blur Faces"])(
    "blocks download after a failed %s scan and retries on re-enable",
    async (label) => {
      render(<PrivacyScrubber />);
      const toggle = screen.getByLabelText(label);
      const download = screen.getByRole("button", { name: /download scrubbed/i });
      const scrub = screen.getByRole("button", { name: /scrub image/i });
      const run = label === "Blur Faces"
        ? getSpy(FaceComp, "runFaceBlurOnCanvas")!
        : getSpy(PlateComp, "runLicensePlateBlurOnCanvas")!;
      run.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
      fireEvent.change(document.querySelector('input[type="file"]')!, {
        target: { files: [new File(["x"], "retry.jpg", { type: "image/jpeg" })] },
      });
      fireEvent.load(await screen.findByRole("img"));
      fireEvent.click(scrub);
      await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(scrub).toBeEnabled());
      fireEvent.click(scrub);
      expect(await screen.findByRole("alert")).toHaveTextContent(/could not scan/i);
      expect(download).toBeDisabled();
      fireEvent.click(toggle);
      fireEvent.click(toggle);
      await waitFor(() => expect(run).toHaveBeenCalledTimes(3));
      await waitFor(() => expect(download).toBeEnabled());
      expect(screen.queryByRole("alert")).toBeNull();
    }
  );

  it.each(["Blur License Plates", "Blur Faces"])(
    "runs %s on first enable after a scrub and reuses even an empty cache",
    async (label) => {
      render(<PrivacyScrubber />);
      const toggle = screen.getByLabelText(label);
      const scrub = screen.getByRole("button", { name: /scrub image/i });
      const file = document.querySelector<HTMLInputElement>('input[type="file"]')!;
      const plates = getSpy(PlateComp, "runLicensePlateBlurOnCanvas");
      const faces = getSpy(FaceComp, "runFaceBlurOnCanvas");
      const [delayed, other] = label === "Blur Faces" ? [faces, plates] : [plates, faces];
      fireEvent.click(toggle);
      expect(toggle).not.toBeChecked();
      for (const count of [1, 2]) {
        fireEvent.change(file, {
          target: { files: [new File(["x"], count + ".jpg", { type: "image/jpeg" })] },
        });
        fireEvent.load(await screen.findByRole("img"));
        fireEvent.click(scrub);
        await waitFor(() => expect(other).toHaveBeenCalledTimes(count));
        await waitFor(() => expect(toggle).toBeEnabled());
        expect(delayed).toHaveBeenCalledTimes(count - 1);
        fireEvent.click(toggle);
        await waitFor(() => expect(delayed).toHaveBeenCalledTimes(count));
        await waitFor(() => expect(toggle).toBeEnabled());
        expect(other).toHaveBeenCalledTimes(count);
        fireEvent.click(toggle);
        fireEvent.click(toggle);
        expect(scrub).toBeEnabled();
        expect(delayed).toHaveBeenCalledTimes(count);
        fireEvent.click(toggle);
      }
    }
  );
});

it("uses cached indices for rendering, warns before export and resets on replacement", async () => {
  const box = {x:5,y:5,w:15,h:15,score:.9};
  selection.faces.mockReturnValueOnce([{...box,score:.4},box]);
  selection.plates.mockReturnValueOnce([box]);
  const prompt = vi.spyOn(window,"confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  try {
    render(<PrivacyScrubber/>);
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const load = async (name:string) => {
      fireEvent.change(input,{target:{files:[new File(["x"],name,{type:"image/jpeg"})]}});
      const image = screen.getByRole("img");
      Object.defineProperties(image,{
        naturalWidth:{value:100,configurable:true},naturalHeight:{value:100,configurable:true}
      });
      fireEvent.load(image);
      fireEvent.click(screen.getByRole("button",{name:/scrub image/i}));
      await waitFor(()=>expect(screen.getByRole("button",{name:/download scrubbed/i})).toBeEnabled());
    };
    await load("one.jpg");
    expect(selection.redrawFaces).toHaveBeenLastCalledWith(new Set([1]));
    fireEvent.click(screen.getByRole("button",{name:/Card F2 /}));
    expect(selection.redrawFaces).toHaveBeenLastCalledWith(new Set());
    expect(selection.redrawPlates).toHaveBeenLastCalledWith(new Set([0]));
    fireEvent.click(screen.getByRole("button",{name:/Box P1 /}));
    expect(selection.redrawPlates).toHaveBeenLastCalledWith(new Set());
    const download = screen.getByRole("button",{name:/download scrubbed/i});
    fireEvent.click(download);
    expect(prompt).toHaveBeenCalledWith(expect.stringContaining("F2, P1"));
    expect(selection.download).not.toHaveBeenCalled();
    fireEvent.click(download);
    expect(selection.download).toHaveBeenCalledTimes(1);
    selection.faces.mockReturnValueOnce([{...box,score:.4},box]);
    await load("two.jpg");
    expect(selection.redrawFaces).toHaveBeenLastCalledWith(new Set([1]));
    expect(screen.getByRole("button",{name:/Card F2 /})).toHaveAttribute("aria-pressed","true");
  } finally {
    prompt.mockRestore();
  }
});

describe("Redaction safeguards", () => {
  const face = { x: 10, y: 10, w: 15, h: 15, score: 0.8 };
  const button = (name: RegExp) => screen.getByRole("button", { name });
  const download = () => button(/download scrubbed/i);
  const scrub = () => fireEvent.click(button(/scrub image/i));

  beforeEach(() => {
    vi.clearAllMocks();
    render(<PrivacyScrubber />);
    fireEvent.change(document.querySelector('input[type="file"]')!, {
      target: { files: [new File(["x"], "street.jpg", { type: "image/jpeg" })] },
    });
    const image = screen.getByRole("img");
    Object.defineProperties(image, {
      naturalWidth: { value: 100 },
      naturalHeight: { value: 100 },
    });
    fireEvent.load(image);
  });

  it("warns about a face excluded by confidence and honours cancellation", async () => {
    selection.faces.mockReturnValueOnce([face]);
    scrub();
    await screen.findByRole("button", { name: /Card F1 / });
    const panel = screen.getByRole("group", { name: /facial redaction/i });
    fireEvent.change(within(panel).getByRole("slider", { name: /confidence/i }), {
      target: { value: "90" },
    });
    await waitFor(() => expect(selection.redrawFaces).toHaveBeenLastCalledWith(new Set()));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    try {
      fireEvent.click(download());
      expect(confirm).toHaveBeenCalledWith(expect.stringContaining("Excluded by confidence: F1"));
      expect(selection.download).not.toHaveBeenCalled();
    } finally {
      confirm.mockRestore();
    }
  });

  it("blocks export on a detector exception and recovers on retry", async () => {
    getSpy(FaceComp, "runFaceBlurOnCanvas")!.mockRejectedValueOnce(new Error("offline"));
    scrub();
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not scan for faces/i);
    expect(download()).toBeDisabled();
    expect(selection.deepFaces).not.toHaveBeenCalled();
    scrub();
    await waitFor(() => expect(download()).toBeEnabled());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps full-photo masks and discloses incomplete tile scans", async () => {
    selection.faces.mockReturnValueOnce([face]);
    selection.deepFaces.mockImplementationOnce((progress) => {
      progress(2, 9);
      throw new Error("tile failed");
    });
    scrub();
    await screen.findByText(/faces scan incomplete.*full photo results only/i);
    expect(selection.redrawFaces).toHaveBeenLastCalledWith(new Set([0]));
    expect(button(/Card F1 /)).toHaveAttribute("aria-pressed", "true");
  });

  it("blocks export if rendering the mask fails", async () => {
    selection.faces.mockReturnValueOnce([face]);
    selection.redrawFaces.mockImplementationOnce(() => { throw new Error("draw failed"); });
    scrub();
    expect(await screen.findByRole("alert")).toHaveTextContent(/cannot draw redactions/i);
    expect(download()).toBeDisabled();
    fireEvent.click(download());
    expect(selection.download).not.toHaveBeenCalled();
  });

  it("discards the previous result if collecting detections fails on a rescan", async () => {
    selection.faces.mockReturnValueOnce([face]);
    scrub();
    await screen.findByRole("button", { name: /Card F1 / });
    selection.faces.mockImplementationOnce(() => { throw new Error("cache unavailable"); });
    scrub();
    await screen.findByRole("alert");
    expect(download()).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Card F1 / })).toBeNull();
  });

  it("rounds a manual cover outwards, preserves it on rescan and removes it on request", async () => {
    scrub();
    await screen.findByRole("button", { name: "Manual redaction" });
    const view = document.querySelector(".review-window")!;
    const overlay = view.querySelector("canvas")!;
    const ctx = overlay.getContext("2d")!;
    const canvas: { getContext(kind: "2d"): CanvasRenderingContext2D | null } = overlay;
    vi.spyOn(canvas, "getContext").mockReturnValue(ctx);
    vi.spyOn(view, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 400, 400));
    Object.assign(view, { setPointerCapture: vi.fn() });
    const pointer = { pointerId: 1, isPrimary: true, button: 0 };
    fireEvent.click(button(/manual redaction/i));
    fireEvent.pointerDown(view, { ...pointer, clientX: 41, clientY: 82 });
    fireEvent.pointerUp(view, { ...pointer, clientX: 119, clientY: 163 });
    expect(ctx.fillRect).toHaveBeenCalledWith(10, 20, 20, 21);
    expect(view.querySelector(".manual-guide")).toHaveTextContent("M1");
    vi.mocked(ctx.fillRect).mockClear();
    scrub();
    await screen.findByRole("button", { name: "Remove M1" });
    expect(ctx.fillRect).toHaveBeenCalledWith(10, 20, 20, 21);
    vi.mocked(ctx.fillRect).mockClear();
    vi.mocked(ctx.clearRect).mockClear();
    fireEvent.click(button(/remove M1/i));
    expect(ctx.clearRect).toHaveBeenCalled();
    expect(ctx.fillRect).not.toHaveBeenCalled();
    expect(view.querySelector(".manual-guide")).toBeNull();
  });
});
