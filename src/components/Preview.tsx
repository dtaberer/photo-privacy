import RegionReview, { type ReviewTools } from "./RegionReview";
import type { Region, Change } from "./utils/selection";
import Demo from "./Demo";
import React from "react";
import { Col, Card, Badge, Spinner } from "react-bootstrap";
import { FaImage, FaBolt, FaMicrochip, FaLaptop } from "react-icons/fa";

interface PreviewProps {
  tools?: ReviewTools;
  regions?: Region[];
  change?: Change;
  atLimit?: boolean;
  excluded?: number;
  onClickRefreshHandler?: () => void;
  onClickDownloadHandler?: () => void;
  imgSize: { w: number; h: number };
  setImgSize: React.Dispatch<React.SetStateAction<{ w: number; h: number }>>;
  canvasVisible: boolean;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  title: string;
  previewUrl: string | null;
  badgeList: string[];
  imgRef?: React.RefObject<HTMLImageElement | null>;
  busy?: boolean;
  initialHeight?: number;
  headerRef?: React.RefObject<HTMLDivElement | null>;
}

const Preview: React.FC<PreviewProps> = ({
  tools,
  regions,
  change,
  atLimit,
  excluded,
  imgSize,
  setImgSize,
  canvasVisible,
  canvasRef,
  title,
  previewUrl,
  badgeList,
  imgRef,
  busy,
  initialHeight,
  headerRef,
}) => {
  if (!imgRef) return <div>No image to preview.</div>;

  const chipClass = "badge-chip";

  const renderChip = (label: string) => {
    let Icon = FaMicrochip;
    if (/simd/i.test(label)) Icon = FaBolt;
    if (/device|on-?device/i.test(label)) Icon = FaLaptop;
    return (
      <Badge key={label} className={chipClass}>
        <Icon size={12} className="badge-icon" />
        {label}
      </Badge>
    );
  };

  const initialMode = !previewUrl || !(imgSize.w && imgSize.h);

  return (
    <Col lg={8}>
      <Card
        className={`shadow-sm border-0 preview-card ${
          busy ? "cursor-busy" : ""
        } ${initialMode ? "is-initial" : ""}`}
        style={
          initialMode
            ? ({
                height:
                  typeof initialHeight === "number" && initialHeight > 0
                    ? `${initialHeight}px`
                    : "70vh",
              } as React.CSSProperties)
            : undefined
        }
      >
        <Card.Header
          ref={headerRef as React.RefObject<HTMLDivElement>}
          className="bg-light d-flex flex-wrap gap-2 align-items-center justify-content-between"
        >
          <div className="d-flex flex-wrap align-items-center gap-2 text-muted">
            <FaImage className="text-muted" />
            <span className="fw-semibold">{title}</span>
            <Demo disabled={busy} />
          </div>

          <div className="d-flex align-items-center gap-2">
            <div className="d-flex align-items-center gap-1">
              {badgeList.map((b) => renderChip(b))}
            </div>
          </div>
        </Card.Header>

        <RegionReview
          key={previewUrl}
          tools={tools}
          regions={regions}
          size={imgSize}
          change={change}
          excluded={excluded}
          atLimit={atLimit}
          imgRef={imgRef}
        >
          <div
            className="bg-body-tertiary position-relative preview-stage"
            style={
              previewUrl && imgSize.w && imgSize.h
                ? ({
                    aspectRatio: `${imgSize.w} / ${imgSize.h}`,
                  } as React.CSSProperties)
                : ({ height: "100%" } as React.CSSProperties)
            }
          >
            <img
              draggable={false}
              ref={imgRef}
              src={
                previewUrl ??
                "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
              }
              className="w-100 h-100 object-fit-cover"
              crossOrigin="anonymous"
              onLoad={(e) => {
                if (!previewUrl) return;
                const w = e.currentTarget.naturalWidth;
                const h = e.currentTarget.naturalHeight;
                setImgSize({ w, h });
                const c = canvasRef.current as HTMLCanvasElement | null;
                if (c) {
                  c.width = w;
                  c.height = h;
                }
              }}
            />
            {!previewUrl && (
              <div className="studio-empty">
                <svg viewBox="0 0 240 156" fill="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="sky" x2="1" y2="1">
                      <stop stopColor="#205062" />
                      <stop offset="1" stopColor="#0c263c" />
                    </linearGradient>
                  </defs>
                  <rect
                    x="41"
                    y="24"
                    width="154"
                    height="104"
                    rx="12"
                    transform="rotate(-10 118 76)"
                    fill="#132e43"
                    stroke="#447287"
                  />
                  <rect
                    x="48"
                    y="31"
                    width="154"
                    height="104"
                    rx="12"
                    fill="url(#sky)"
                    stroke="#65959f"
                  />
                  <circle cx="160" cy="60" r="14" fill="#89f7da" />
                  <path
                    d="M49 110 99 58 172 134H60Q49 134 49 123Z"
                    fill="#377987"
                  />
                  <path
                    d="M49 120 91 91 117 110 160 80 201 112V123Q201 134 190 134H60Q49 134 49 123Z"
                    fill="#133c50"
                  />
                  <g stroke="#6ef2ce" strokeWidth="3" strokeLinecap="round">
                    <path d="M37 47V30Q37 21 46 21H63M187 21H204Q213 21 213 30V47M37 119V136Q37 145 46 145H63M187 145H204Q213 145 213 136V119" />
                    <path d="M23 86H227" />
                  </g>
                </svg>
                <h2>Choose a photo to redact</h2>
                <p>Blur faces and license plates in your browser.</p>
                <button
                  type="button"
                  className="btn studio-choose"
                  disabled={busy}
                  onClick={() =>
                    document.getElementById("studio-photo-input")?.click()
                  }
                >
                  Choose photo
                </button>
                <small>Or paste an image from your clipboard</small>
              </div>
            )}
            {busy && (
              <div className="position-absolute top-50 start-50 translate-middle text-center">
                {tools?.status && <div className="review-progress" role="status">{tools.status}</div>}
                <Spinner
                  animation="border"
                  role="status"
                  aria-label="processing"
                />
              </div>
            )}
            <canvas
              ref={canvasRef}
              className={`position-absolute top-0 start-0 w-100 h-100 fade-canvas ${
                canvasVisible ? "is-visible" : ""
              }`}
            />
          </div>
        </RegionReview>
      </Card>
    </Col>
  );
};

export default React.memo(Preview);
