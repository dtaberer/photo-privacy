# ADR-006 · Export a separate image and check the redaction state

**Status** — Implemented

## Context

The editor shows original thumbnails so people can review each detection. Capturing the whole interface would copy those details into the shared file. A missing or stale mask could also expose a subject after the user changed a selection.

## Decision

Compose the original image and current redaction layer on a separate canvas. Encode that canvas as a JPEG or PNG and append `-redacted` to the file name. Detection boxes, cards and controls are outside that composition.

| Condition | Behaviour |
| --- | --- |
| Scan running, missing result, detector failure or mask drawing error | Prevent export until the editor has a usable result. |
| Visible or filtered detections, disabled detection types, face limit reached or no active detections | Explain the risk and let the user cancel or proceed. |
| Only the additional tile scan fails | Keep the full-photo results and disclose that the scan is incomplete. |

## Alternatives and consequences

Blocking every visible face would prevent the two-fan stadium example. Allowing every download silently would hide accidental exclusions. The distinction lets users make deliberate exceptions while stopping an export when the editor cannot draw the intended masks. Undetected subjects still require manual review.

## Verification

Reveal two fans and try to download. Cancel the warning, inspect the photo, then confirm and open the saved file. Check the selected faces, the other masks and the absence of cards and boxes. Run `npm test -- src/__tests__/PrivacyScrubber.detect.spec.tsx src/__tests__/download-canvas.spec.ts` to exercise failure handling, cancellation and the download link.

[Export guard and composition](../../src/components/PrivacyScrubber.tsx) · [Canvas encoding](../../src/components/utils/download-canvas.ts) · [All decisions](../../README.md#architecture-decision-records)
