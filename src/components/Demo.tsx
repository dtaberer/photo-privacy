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
        size="lg"
        centered
        scrollable
        animation={false}
      >
        <Modal.Header closeButton>
          <Modal.Title id="walkthrough-title">Photo Privacy in 24 seconds</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {open && !failed && (
            <video
              className="w-100 rounded"
              aria-label="How to redact a face and a number plate"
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
            <p className="mt-2">
              Drop a photo into the app or choose a file. Select Scrub Image
              to detect faces and number plates. In the example, a face and
              the plate beside it are blurred. Check for missed details and
              adjust Blur Opacity. Compare the result with the original.
              Only select Download when all sensitive details are obscured.
            </p>
          </details>
        </Modal.Body>
      </Modal>
    </>
  );
}
