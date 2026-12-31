# ADR-001 · Process photographs in the browser

**Status** — Implemented

## Context

A group photograph can identify people who never chose to use the app. Uploading it to a detection service would give another system access to the original before the user could redact it.

## Decision

Load the application, model weights and WebAssembly runtime from the site. Decode the selected photo in the browser and keep detection, review and export on the device. The site can serve static files without operating an image-processing API.

## Alternatives and consequences

A hosted detector could offer predictable compute capacity on slower phones. It would also require rules for access, retention and deletion of originals. Local processing avoids that transfer, but the browser must download the models and supply enough memory for inference. Initial loading still uses the network.

Review cards intentionally show original details. The user can expose those details by sharing an editor screenshot. The [export decision](006-export.md) addresses what belongs in the saved copy.

## Verification

Open the browser network panel before loading the app. Choose a [synthetic sample](../../README.md#try-a-sample), run a scan, change a selection and download. Inspect request bodies as well as URLs. Model and runtime requests are expected. The photo and its pixel data should never be uploaded.

[Editor](../../src/components/PrivacyScrubber.tsx) · [Runtime setup](../../src/ort-setup.ts) · [All decisions](../../README.md#architecture-decision-records)
