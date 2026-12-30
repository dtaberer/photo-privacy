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
          <Modal.Title id="walkthrough-title">Photo Privacy in 48 seconds</Modal.Title>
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
              poster={media + "poster.jpg"}
              src={media + "photo-privacy.mp4"}
              onError={() => setFailed(true)}
            />
          )}
          {failed && <p role="status">Video unavailable. Follow the steps below.</p>}
          {!failed && (
            <small className="d-block mt-2">
              Soft instrumental music and two light clicks. All instructions appear on screen.
            </small>
          )}
          <details open={failed || undefined} className="mt-2">
            <summary>Read the walkthrough</summary>
            <ol className="mt-2">
              <li>Choose a photo and select <strong>Scrub Image</strong>. Deep Scan automatically checks overlapping sections for smaller faces and plates. The demo shortens the wait.</li>
              <li>In the street photo, select <strong>License plates</strong> and zoom in to review the distant cars. The scan found six plates and 30 faces in this example.</li>
              <li>In the Paris photo, drag <strong>Blur Strength</strong> under Facial Redaction. The plate blur stays the same.</li>
              <li>Review cards show original details. A faded card means the subject is blurred. Select F1 to reveal a face and select it again to restore the blur. Try the same with plate P1.</li>
              <li>In <strong>Crowd mode</strong>, choose <strong>Select area</strong> and drag around the centres of F3 and F16. Check the count and choose <strong>Reveal inside</strong>. Two fans are visible and 31 detections remain blurred.</li>
              <li>Hide the boxes and inspect the whole image. Choose <strong>Download</strong>, review any visible IDs and confirm only if the exceptions are intentional. Check the saved copy before sharing.</li>
            </ol>
          </details>
        </Modal.Body>
      </Modal>
    </>
  );
}
