import { useState } from "react";
import { Modal } from "react-bootstrap";
import { FaPlay } from "react-icons/fa";

const media = import.meta.env.BASE_URL + "walkthrough/";

export default function Demo({ disabled = false }: { disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <>
      <button
        type="button"
        className="btn btn-primary btn-sm text-nowrap"
        disabled={disabled}
        onClick={() => {
          setFailed(false);
          setOpen(true);
        }}
      >
        <FaPlay aria-hidden="true" className="me-1" /> Watch demo
      </button>
      <Modal
        className="studio-demo"
        show={open}
        onHide={() => setOpen(false)}
        aria-labelledby="walkthrough-title"
        size="xl"
        centered
        scrollable
        animation={false}
      >
        <Modal.Header closeButton>
          <Modal.Title id="walkthrough-title">Photo Privacy Scrubber demo</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {open && !failed && (
            <video
              className="w-100 rounded"
              style={{ maxHeight: "70dvh", background: "#081523" }}
              aria-label="How to redact faces and plates with Deep Scan, review cards and Crowd mode"
              controls
              playsInline
              autoPlay={!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches}
              preload="metadata"
              src={media + "showcase.mp4"}
              onError={() => setFailed(true)}
            />
          )}
          {failed && <p role="status">Video unavailable. Follow the steps below.</p>}
          <details open={failed || undefined} className="mt-2">
            <summary>Read the walkthrough</summary>
            <p className="mt-2">This illustrative demo uses synthetic photos, a recreated interface and staged detections. Your results may vary.</p>
            <ol>
              <li>Choose a photo and select <strong>Scrub Image</strong>. Deep Scan checks overlapping sections for smaller faces and plates.</li>
              <li>Use <strong>Hide boxes</strong> and <strong>Show boxes</strong> to compare the photo with and without detection guides. Click a face or plate to reveal it. Click again to restore the blur.</li>
              <li>Adjust <strong>Blur Strength</strong> and <strong>Edge Softness</strong> under Facial Redaction. The settings for license plates stay the same.</li>
              <li>Select a detection card to toggle the matching blur. Cards show original details even when the subject is blurred.</li>
              <li>In <strong>Crowd mode</strong>, choose <strong>Select area</strong> and drag around the two fans. Use <strong>Reveal inside</strong>, then <strong>Redact inside</strong>. Reveal the pair again and choose <strong>Clear area</strong> to keep those two faces visible.</li>
              <li>Check the whole photo and choose <strong>Download</strong>. Review any warnings before confirming. The saved copy contains your redactions without the detection boxes or cards.</li>
            </ol>
          </details>
        </Modal.Body>
      </Modal>
    </>
  );
}
