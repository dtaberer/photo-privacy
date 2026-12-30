import React, {
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
  useCallback,
  useEffect,
} from "react";
import { Row, Col, Card, Form } from "react-bootstrap";
import downloadCanvas from "./utils/download-canvas";
import LicensePlateBlur from "./LicensePlateBlur";
import FaceBlur from "./FaceBlur";
import ControlPanel from "./ControlPanel";
import { reviewRegions, updateChoices, type Choices } from "./utils/selection";
import { type Candidate } from "./utils/detection-guides";
import Preview from "./Preview";
import ActionControls from "./ActionControls";
import { FileLoader } from "./FileLoader";
import PlateRedactor, { PlateRedactorHandle } from "./PlateRedactor";
import {
  FaceBlurConstants,
  PERFORMANCE_REPORT_ZEROS,
  IMAGE_SIZE,
  LicensePlateBlurConstants,
  USE_MANUAL_REDACTOR,
} from "@/config/constants";
import { Box, Size, BlurHandler } from "@/types/detector-types";

// Display thresholds are independent of the lower detector cache thresholds.
const plateDefaults = { ...LicensePlateBlurConstants, CONFIDENCE_THRESHOLD: 0.27, FEATHER_PX: 2 };
const faceDefaults = { ...FaceBlurConstants, CONFIDENCE_THRESHOLD: 0.66, FEATHER_PX: 5 };

export function PrivacyScrubber() {
  const [snapshot, setSnapshot] = useState<{
    faces: Candidate[]; plates: Candidate[]; faceLimit?: boolean;
  } | null>(null);
  const [platesOn, setPlatesOn] = useState<boolean>(
    LicensePlateBlurConstants.RUN_LICENSE_PLATE_DETECTION
  );
  const [plateFeather, setPlateFeather] = useState<number>(
    plateDefaults.FEATHER_PX
  );
  const [plateBlur, setPlateBlur] = useState<number>(
    LicensePlateBlurConstants.BLUR_DENSITY
  );
  const [plateConf, setPlateConf] = useState<number>(
    plateDefaults.CONFIDENCE_THRESHOLD
  );
  const [faceFeather, setFaceFeather] = useState<number>(
    faceDefaults.FEATHER_PX
  );
  const [facesOn, setFacesOn] = useState<boolean>(
    FaceBlurConstants.RUN_FACE_DETECTION
  );
  const [faceBlur, setFaceBlur] = useState<number>(
    FaceBlurConstants.BLUR_DENSITY
  );
  const [faceConf, setFaceConf] = useState<number>(
    faceDefaults.CONFIDENCE_THRESHOLD
  );
  const [perfPlates, setPerfPlates] = useState<PerformanceReport>(
    PERFORMANCE_REPORT_ZEROS
  );
  const [perfFaces, setPerfFaces] = useState<PerformanceReport>(
    PERFORMANCE_REPORT_ZEROS
  );
  const [modelSize] = useState<number>(LicensePlateBlurConstants.MODEL_SIZE);


  const [imgSize, setImgSize] = useState<Size>(IMAGE_SIZE);
  // Guard file events synchronously, including before React paints the busy state.
  const scanning = useRef(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<boolean>(false);
  const [origName, setOrigName] = useState<string | null>(null);
  const [canvasVisible, setCanvasVisible] = useState<boolean>(false);
  const rightPaneRef = useRef<HTMLDivElement>(null);
  const leftHeaderRef = useRef<HTMLDivElement>(null);
  const [initialPreviewHeight, setInitialPreviewHeight] = useState<number>(0);

  const imgRef = useRef<HTMLImageElement>(null!);
  const canvasRef = useRef<HTMLCanvasElement>(null!);
  const faceRef = useRef<BlurHandler<Box> | null>(null);
  const plateRef = useRef<BlurHandler<Box> | null>(null);
  const plateRedactorRef = useRef<PlateRedactorHandle | null>(null);


  useEffect(() => {
    // Align preview placeholder height to right pane bottom on first load
    const wrapper = rightPaneRef.current;
    const headerEl = leftHeaderRef.current;
    if (!wrapper) return;

    const calc = () => {
      const rightRect = wrapper?.getBoundingClientRect();
      const headerRect = headerEl?.getBoundingClientRect();
      if (!rightRect || !headerRect) return;
      // Fill from the header's bottom to the right pane's bottom
      const h = Math.max(0, Math.floor(rightRect.bottom - headerRect.bottom));
      setInitialPreviewHeight(h);
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => calc());
      ro.observe(wrapper);
    }
    window.addEventListener("resize", calc);
    const id = window.setTimeout(calc, 0);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("resize", calc);
      try {
        ro?.disconnect();
      } catch {
        // Error handler
        console.log("ResizeObserver disconnect error");
      }
    };
  }, []);

  const [manual, setManual] = useState<(Box & { id: string })[]>([]);
  const nextManual = useRef(1);
  const [deepStatus, setDeepStatus] = useState("");
  const [drawError, setDrawError] = useState(false);
  const [choices, setChoices] = useState<Choices>(new Map());
  const regions = useMemo(
    () => [
      ...reviewRegions("Face", facesOn ? (snapshot?.faces ?? []) : [], faceConf, choices),
      ...reviewRegions("Plate", platesOn ? (snapshot?.plates ?? []) : [], plateConf, choices),
    ],
    [snapshot, facesOn, platesOn, faceConf, plateConf, choices],
  );
  const masks = useMemo(() => {
    const result = { Face: new Set<number>(), Plate: new Set<number>() };
    for (const region of regions) if (region.redacted) result[region.kind].add(region.index);
    return result;
  }, [regions]);
  const atLimit =
    facesOn && (snapshot?.faceLimit ?? ((snapshot?.faces.length ?? 0) >= FaceBlurConstants.MAX_DETECTED_FACES));

  // A higher threshold can remove boxes even without a manual reveal.
  const filteredOut = useMemo(() => {
    const included = new Set(regions.map((r) => r.id));
    return [
      ...reviewRegions(
        "Face",
        facesOn ? (snapshot?.faces ?? []) : [],
        faceDefaults.CONFIDENCE_THRESHOLD,
        choices,
      ),
      ...reviewRegions(
        "Plate",
        platesOn ? (snapshot?.plates ?? []) : [],
        plateDefaults.CONFIDENCE_THRESHOLD,
        choices,
      ),
    ]
      .filter((r) => !included.has(r.id))
      .map((r) => r.id);
  }, [regions, facesOn, platesOn, snapshot, choices]);

  // Commit masks before an export can see the new selection with the previous pixels.
  useLayoutEffect(() => {
    const cvs = canvasRef.current;
    if (!snapshot || !cvs || busy) return;
    try {
      const ctx = cvs.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      if (platesOn) plateRef.current?.redraw(masks.Plate);
      if (facesOn) faceRef.current?.redraw(masks.Face);
      ctx.fillStyle = "#081523";
      for (const m of manual) ctx.fillRect(m.x, m.y, m.w, m.h);
      setDrawError(false);
    } catch (error) {
      console.error("Redaction failed", error);
      setDrawError(true);
    }
  }, [
    snapshot,
    busy,
    manual,
    masks,
    platesOn,
    facesOn,
    plateBlur,
    plateFeather,
    faceBlur,
    faceFeather,
  ]);

  // null means this image has never been scrubbed. Zero matches is a valid cache.
  const [scanned, setScanned] = useState<{ plates: boolean; faces: boolean } | null>(null);
  const failed = [
    platesOn && scanned?.plates === false && "license plates",
    facesOn && scanned?.faces === false && "faces",
  ].filter(Boolean).join(" and ");

  const scrub = async (plates: boolean, faces: boolean, refresh: boolean) => {
    const img = imgRef?.current;
    const cvs = canvasRef.current;

    if (!cvs || !img || scanning.current) return;

    const results: string[] = [];
    const scan = async (kind: "plates" | "faces") => {
      const face = kind === "faces";
      const detector = face ? faceRef.current : plateRef.current;
      const threshold = face ? faceConf : plateConf;
      const report = face ? setPerfFaces : setPerfPlates;
      const start = performance.now();
      setDeepStatus(`Checking ${kind} · full photo`);
      try {
        if (!detector || !(await detector.run())) {
          detector?.reset();
          return false;
        }
      } catch (error) {
        console.error("Detection failed", error);
        detector?.reset();
        return false;
      }
      if (detector.deepScan) {
        const count = () => detector.getFilteredCount?.(threshold) ?? 0;
        const before = count();
        try {
          await detector.deepScan((i, total) =>
            setDeepStatus(`Deep Scan · ${kind} · section ${i} of ${total}`)
          );
          const added = count() - before;
          results.push(`${added} additional ${kind.slice(0, -1)}${added === 1 ? "" : "s"} at ${Math.round(threshold * 100)}%`);
        } catch (error) {
          console.error(`Deep Scan failed for ${kind}`, error);
          results.push(`${kind} scan incomplete (full photo results only). Retry Scrub Image.`);
        }
        const total = performance.now() - start;
        report((previous) => ({ ...previous, total }));
      }
      return true;
    };

    scanning.current = true;
    try {
      setSnapshot(null);
      if (refresh) {setChoices(new Map());setDeepStatus("");}
      setBusy(true);
      // Allow React to commit busy=true and paint spinner before we block
      await Promise.resolve();
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve())
      );
      cvs.getContext("2d")?.clearRect(0, 0, cvs.width, cvs.height);
      const cache = { ...(scanned ?? { plates: false, faces: false }) };
      // Plate rendering clears the shared canvas, so always restore faces last.
      if (plates) {
        if (refresh || !cache.plates) {
          cache.plates = await scan("plates");
          if (!cache.plates) setPerfPlates(PERFORMANCE_REPORT_ZEROS);
          void plateRedactorRef.current?.prefillFromDetections(
            cache.plates ? plateRef.current?.getDetections?.() ?? [] : []
          );
        } else {
          await plateRef.current?.redraw();
        }
      }
      if (faces) {
        if (refresh || !cache.faces) {
          cache.faces = await scan("faces");
          if (!cache.faces) setPerfFaces(PERFORMANCE_REPORT_ZEROS);
        } else {
          await faceRef.current?.redraw();
        }
      }
      setDeepStatus(results.length ? `Deep Scan · ${results.join(" · ")}` : "");
      setScanned(cache);
      setSnapshot({
        faceLimit: faceRef.current?.reachedLimit?.(),
        faces: cache.faces ? faceRef.current?.getDetections?.() ?? [] : [],
        plates: cache.plates ? plateRef.current?.getDetections?.() ?? [] : [],
      });
    } catch (e) {
      setDeepStatus("");
      setScanned({ plates: false, faces: false });
      console.log(
        `Detection error: ${e instanceof Error ? e.message : String(e)}`
      );
    } finally {
      scanning.current = false;
      setBusy(false);
      setCanvasVisible(true);
    }
  };

  const onRefreshHandler = () => scrub(platesOn, facesOn, true);

  function toggleDetector(kind: "plates" | "faces", enabled: boolean) {
    const plates = kind === "plates" ? enabled : platesOn;
    const faces = kind === "faces" ? enabled : facesOn;
    if (kind === "plates") setPlatesOn(enabled);
    else setFacesOn(enabled);
    if (enabled && scanned && !scanned[kind]) {
      void scrub(plates, faces, false);
    }
  }

  const badgeList = useMemo(
    () => ["SIMD", "1 Thread", "On-Device"] as const,
    []
  );

  const fmtMs = (ms: number) => `${ms.toFixed(1)}ms`;

  const clearCanvas = useCallback(() => {
    const cvs = canvasRef.current;
    const ctx = cvs?.getContext("2d");
    if (cvs && ctx) {
      ctx.clearRect(0, 0, cvs.width, cvs.height);
    }
  }, []);

  const resetDetections = useCallback(() => {
    setScanned(null);
    faceRef.current?.reset?.();
    plateRef.current?.reset?.();
    setPerfFaces(PERFORMANCE_REPORT_ZEROS);
    setPerfPlates(PERFORMANCE_REPORT_ZEROS);
  }, []);

  const onFilePickHandler = useCallback(
    (file: File): void => {
      if (scanning.current) return;
      setSnapshot(null);
      setChoices(new Map());
      setManual([]);
      nextManual.current=1;
      setDeepStatus("");
      setDrawError(false);
      resetDetections();
      setCanvasVisible(false);
      clearCanvas();
      const url = URL.createObjectURL(file);
      setOrigName(file.name);
      setPreviewUrl((old) => {
        if (old?.startsWith("blob:")) URL.revokeObjectURL(old);
        return url;
      });
    },
    [clearCanvas, resetDetections]
  );

  const onDownloadHandler = useCallback(() => {
    const base = imgRef.current;
    const overlay = canvasRef.current;

    if (!base || !overlay || scanning.current || drawError || failed || !snapshot) return;
    const visible = regions.filter(r => !r.redacted).map(r => r.id);
    const warnings = [
      visible.length && "Left visible: " + visible.join(", "),
      filteredOut.length && "Excluded by confidence: " + filteredOut.join(", "),
      !facesOn && "Face redaction is off.",
      !platesOn && "License plate redaction is off.",
      atLimit && "Face detection limit reached. Other faces may be visible.",
      !regions.length && "No active detections.",
    ].filter(Boolean);
    if (warnings.length && !window.confirm(warnings.join("\n") + "\nDownload this photo anyway?")) return;
    const W = overlay.width;
    const H = overlay.height;

    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const ctx = out.getContext("2d");
    if (!ctx) {setDrawError(true); return;}

    ctx.drawImage(base, 0, 0, W, H);
    ctx.drawImage(overlay, 0, 0, W, H);

    const name = origName ?? "image.jpg";
    const dot = name.lastIndexOf(".");
    const baseName = dot >= 0 ? name.slice(0, dot) : name;
    const ext = (dot >= 0 ? name.slice(dot + 1) : "jpg").toLowerCase();
    const safeExt =
      ext === "png" ? "png" : ext === "jpeg" || ext === "jpg" ? "jpg" : "jpg";
    const mime = safeExt === "png" ? "image/png" : "image/jpeg";
    const filename = `${baseName}-redacted.${safeExt}`;

    downloadCanvas(out, filename, mime, 0.92);
  }, [origName, snapshot, drawError, failed, regions, filteredOut, facesOn, platesOn, atLimit]);

  useEffect(() => {
    return () => {
      clearCanvas();
      if (previewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [clearCanvas, previewUrl]);

  return (
    <div className={`bg-light min-vh-100 ${busy ? "cursor-busy" : ""}`}>
      <LicensePlateBlur
        ref={plateRef}
        imgRef={imgRef}
        canvasRef={canvasRef}
        opts={{
          modelSize: modelSize,
          confThresh: plateConf,
          blurStrength: plateBlur,
          setPerfReport: setPerfPlates,
          featherPx: plateFeather,
        }}
      />
      <FaceBlur
        ref={faceRef}
        imgRef={imgRef}
        canvasRef={canvasRef}
        opts={{
          modelSize: 544,
          confThresh: faceConf,
          blurStrength: faceBlur,
          setPerfReport: setPerfFaces,
          featherPx: faceFeather,
        }}
      />
      <Row className="g-3">
        <Preview
          imgSize={imgSize}
          setImgSize={setImgSize}
          canvasRef={canvasRef}
          tools={{
            manual,
            add: (box) => {
              const x = Math.floor(box.x),
                y = Math.floor(box.y);
              const cover = {
                x,
                y,
                w: Math.ceil(box.x + box.w) - x,
                h: Math.ceil(box.y + box.h) - y,
                id: "M" + nextManual.current++,
              };
              setManual((prev) => [...prev, cover]);
            },
            remove: (id) => setManual((prev) => prev.filter((m) => m.id !== id)),
            status: deepStatus,
          }}
          regions={snapshot ? regions : undefined}
          change={(targets, value) => setChoices((prev) => updateChoices(prev, targets, value))}
          atLimit={atLimit}
          excluded={filteredOut.length}
          title="Preview"
          previewUrl={previewUrl ?? null}
          badgeList={[...badgeList]}
          imgRef={imgRef}
          canvasVisible={canvasVisible}
          busy={busy && !!previewUrl}
          initialHeight={initialPreviewHeight}
          headerRef={leftHeaderRef}
        />
        {USE_MANUAL_REDACTOR && previewUrl && (
          <PlateRedactor
            ref={plateRedactorRef}
            imageURL={previewUrl!}
            blurVal={plateBlur}
            width={900}
            height={600}
          />
        )}

        <Col lg={4}>
          <div ref={rightPaneRef} className="sticky-top sticky-offset-1">
            <Card className="shadow-sm border-0">
              <Card.Body>
                <FileLoader
                  onFilePickHandler={onFilePickHandler}
                  setDragOver={setDragOver}
                  dragOver={dragOver}
                  busy={busy}
                />

                <div className="mb-2 d-flex justify-content-center">
                  <ActionControls
                    onClickRefreshHandler={onRefreshHandler}
                    onClickDownloadHandler={onDownloadHandler}
                    busy={busy && !!previewUrl}
                    disabled={!previewUrl || busy}
                    downloadDisabled={!snapshot || drawError || Boolean(failed)}
                  />
                  {drawError && <p role="alert">Cannot draw redactions. Try a smaller photo.</p>}
                  {!busy && failed && (
                    <p role="alert" className="mt-2 mb-0">
                      Could not scan for {failed}. Select Scrub Image to retry.
                    </p>
                  )}
                </div>

                <div className="px-2 mb-3">
                  <div className="d-flex align-items-center justify-content-between stack-between-sm">
                    <Form.Check
                      type="switch"
                      id="sw-plates"
                      label="Blur License Plates"
                      checked={platesOn}
                      onChange={(e) => toggleDetector("plates", e.currentTarget.checked)}
                      {...(busy && { disabled: true })}
                    />
                    <span
                      className="badge badge-kpi"
                      style={
                        platesOn
                          ? ({
                              backgroundColor: "var(--bs-primary)",
                              color: "#fff",
                            } as React.CSSProperties)
                          : ({
                              backgroundColor: "#dee2e6",
                              color: "#6c757d",
                            } as React.CSSProperties)
                      }
                    >
                      {`${masks.Plate.size} · ${fmtMs(perfPlates.total)}`}
                    </span>
                  </div>
                </div>

                <div className="px-2 mb-3">
                  <div className="d-flex align-items-center justify-content-between stack-between-sm">
                    <Form.Check
                      type="switch"
                      id="sw-faces"
                      label="Blur Faces"
                      checked={facesOn}
                      onChange={(e) => toggleDetector("faces", e.currentTarget.checked)}
                      {...(busy && { disabled: true })}
                    />
                    <span
                      className="badge badge-kpi"
                      style={
                        facesOn
                          ? ({
                              backgroundColor: "var(--bs-primary)",
                              color: "#fff",
                            } as React.CSSProperties)
                          : ({
                              backgroundColor: "#dee2e6",
                              color: "#6c757d",
                            } as React.CSSProperties)
                      }
                    >
                      {`${masks.Face.size} · ${fmtMs(perfFaces.total)}`}
                    </span>
                  </div>
                </div>

                {platesOn && (
                  <ControlPanel
                    defaults={plateDefaults}
                    minConfidence={LicensePlateBlurConstants.CONFIDENCE_THRESHOLD}
                    blurVal={plateBlur}
                    busy={busy}
                    confVal={plateConf}
                    controlName="License Plate Redaction"
                    count={masks.Plate.size}
                    setBlurVal={setPlateBlur}
                    setThreshVal={setPlateConf}
                    featherVal={plateFeather}
                    setFeatherVal={setPlateFeather}
                  />
                )}

                {facesOn && (
                  <ControlPanel
                    defaults={faceDefaults}
                    minConfidence={FaceBlurConstants.CONFIDENCE_THRESHOLD}
                    blurVal={faceBlur}
                    busy={busy}
                    confVal={faceConf}
                    controlName="Facial Redaction"
                    count={masks.Face.size}
                    setBlurVal={setFaceBlur}
                    setThreshVal={setFaceConf}
                    featherVal={faceFeather}
                    setFeatherVal={setFaceFeather}
                  />
                )}
              </Card.Body>
            </Card>
          </div>
        </Col>
      </Row>
    </div>
  );
}

export default PrivacyScrubber;
