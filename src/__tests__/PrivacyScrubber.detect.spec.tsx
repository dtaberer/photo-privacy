import React from "react";

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { within } from "@testing-library/react";
import { PrivacyScrubber } from "../components/PrivacyScrubber"; // relative import = no alias issues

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
      redraw: () => {},
      getDetections: () => [],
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
      redraw: () => {},
      getDetections: () => [],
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
