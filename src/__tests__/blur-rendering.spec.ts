import { createCanvas } from "@napi-rs/canvas";
import { afterEach, expect, it, vi } from "vitest";
import * as blur from "@/components/utils/portable-blur";
import { blurPatchWithFeather as plate } from "@/components/utils/license-plate-blur-utils";
import { blurPatchWithFeather as face } from "@/components/utils/face-blur-utils";

afterEach(() => vi.restoreAllMocks());

it("caches a failed filter probe when the browser rejects pixel reads", () => {
  const ctx = document.createElement("canvas").getContext("2d")!;
  vi.mocked(ctx.getImageData).mockImplementation(() => { throw new Error("blocked"); });
  const canvas: { getContext(kind: "2d"): CanvasRenderingContext2D | null } = HTMLCanvasElement.prototype;
  const get = vi.spyOn(canvas, "getContext").mockReturnValue(ctx);
  expect(blur.supportsBlur()).toBe(false);
  expect(blur.supportsBlur()).toBe(false);
  expect(get).toHaveBeenCalledOnce();
  expect(ctx.getImageData).toHaveBeenCalledOnce();
});

it.each([
  { kind: "plate", paint: plate, native: false, strength: 25 },
  { kind: "face", paint: face, native: true, strength: 40 },
])("blurs a sharp edge inside the $kind mask while preserving its opaque core", ({
  paint, native, strength,
}) => {
  vi.spyOn(blur, "supportsBlur").mockReturnValue(native);
  const width = 320, height = 300;
  const image = createCanvas(width, height);
  Object.assign(image, { naturalWidth: width, naturalHeight: height });
  const src = image.getContext("2d");
  src.fillStyle = "white";
  src.fillRect(0, 0, width, height);
  src.fillStyle = "black";
  src.fillRect(160, 0, 160, height);
  const out = createCanvas(width, height).getContext("2d");
  const make = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation((tag) =>
    tag === "canvas" ? createCanvas(1, 1) as unknown as HTMLCanvasElement : make(tag),
  );
  paint(out as unknown as CanvasRenderingContext2D, image as unknown as HTMLImageElement,
    110, 110, 100, 80, strength, 4);
  const pixel = (x: number) => out.getImageData(x, 150, 1, 1).data;
  expect(pixel(159)[0]).toBeLessThan(200);
  expect(pixel(160)[0]).toBeGreaterThan(50);
  expect(pixel(160)[3]).toBeGreaterThanOrEqual(250);
  expect(pixel(10)[3]).toBe(0);
});
