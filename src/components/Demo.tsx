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
          <Modal.Title id="walkthrough-title">Photo Privacy in 40 seconds</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {open && !failed && (
            <video
              className="w-100 rounded"
              style={{ maxHeight: "70dvh", background: "#081523" }}
              aria-label="How to redact faces and plates, adjust blur and select an area in Crowd mode"
              controls
              playsInline
              muted
              autoPlay={!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches}
              poster={media + "poster.jpg"}
              src={media + "photo-privacy.mp4"}
              onError={() => setFailed(true)}
            />
          )}
          {failed && <p role="status">Video unavailable. Follow the steps below.</p>}
          <details open={failed || undefined} className="mt-2">
            <summary>Read the walkthrough</summary>
            <ol className="mt-2">
              <li>Choose a photo and select <strong>Scrub Image</strong>. The first street photo shows four faces and two plates blurred on your device.</li>
              <li>Adjust <strong>Blur Strength</strong> and <strong>Edge Softness</strong> separately for faces and plates.</li>
              <li>Choose <strong>Show boxes</strong>. Tap a face or plate box to reveal it. Tap again to restore the blur.</li>
              <li>In <strong>Crowd mode</strong>, zoom in and choose <strong>Select area</strong>. Drag around the two fans. Check which detection centres fall inside the rectangle.</li>
              <li>Choose <strong>Reveal inside</strong>. Two fans are visible and 30 remain blurred. Area actions apply across all pages and sizes of the selected type.</li>
              <li>Check for missed faces and plates. Choose <strong>Download</strong>, review any visible IDs and confirm only if you intend to leave those details visible.</li>
            </ol>
          </details>
        </Modal.Body>
      </Modal>
    </>
  );
}
