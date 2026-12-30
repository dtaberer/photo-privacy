// Test actual output. Assigning .filter can succeed even when it has no effect.
let nativeBlur: boolean | undefined;
export function supportsBlur() {
  if (nativeBlur !== undefined) return nativeBlur;
  const probe = document.createElement("canvas");
  probe.width = probe.height = 9;
  const ctx = probe.getContext("2d");
  if (!ctx || !("filter" in ctx)) return (nativeBlur = false);
  try {
    ctx.filter = "blur(1px)";
    ctx.fillRect(4, 4, 1, 1);
    const alpha = ctx.getImageData(3, 4, 1, 1).data[3]!;
    nativeBlur = alpha > 0 && alpha < 255;
  } catch {
    nativeBlur = false;
  }
  return nativeBlur;
}

// Two separable box blurs approximate a Gaussian. Sliding sums keep the
// work proportional to patch area even on large phone photos.
export function soften(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
) {
  const tmp = new Uint8ClampedArray(data.length);
  const r = Math.max(1, Math.round(radius));
  function pass(
    src: Uint8ClampedArray,
    dst: Uint8ClampedArray,
    length: number,
    lines: number,
    stride: number,
    pitch: number,
  ) {
    for (let line = 0; line < lines; line++) {
      for (let channel = 0; channel < 4; channel++) {
        const start = line * pitch + channel;
        let sum = 0;
        for (let k = -r; k <= r; k++)
          sum += src[start + Math.min(length - 1, Math.max(0, k)) * stride]!;
        for (let i = 0; i < length; i++) {
          dst[start + i * stride] = sum / (2 * r + 1);
          sum +=
            src[start + Math.min(length - 1, i + r + 1) * stride]! -
            src[start + Math.max(0, i - r) * stride]!;
        }
      }
    }
  }
  for (let i = 0; i < 2; i++) {
    pass(data, tmp, width, height, 4, width * 4);
    pass(tmp, data, height, width, width * 4, 4);
  }
}

export function softwareBlur(ctx: CanvasRenderingContext2D, radius: number) {
  const { width, height } = ctx.canvas;
  const image = ctx.getImageData(0, 0, width, height);
  soften(image.data, width, height, radius);
  ctx.putImageData(image, 0, 0);
}
