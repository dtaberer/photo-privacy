# ADR-002 · Run both detectors with ONNX Runtime Web

**Status** — Implemented

## Context

Faces and plates need different decoding logic. Providing separate inference engines would also mean packaging, loading and troubleshooting two sets of browser runtime assets.

## Decision

Use ONNX Runtime Web and WebAssembly for both models. Resolve runtime files relative to the deployed site base so the app can run under the GitHub Pages project path. Reuse the face session and cache plate session promises by model URL. Keep input preparation and output decoding specific to each model.

## Alternatives and consequences

Creating a session for every scan would simplify its lifetime but repeat initialisation work. Reuse saves that work while holding resources in memory. A shared runtime still requires the correct model contract. For example, the face decoder must interpret an existing probability directly. Applying a second sigmoid changes which candidates pass the threshold.

The deployment must include compatible runtime files. The production build check catches missing assets before publication.

## Verification

Run `npm test -- src/__tests__/session-registry.spec.ts src/__tests__/face-detect.spec.ts src/__tests__/ort-setup.spec.ts` to exercise caching, decoding and runtime configuration. Run `npm run build && npm run build:verify` to check the production distribution.

[Runtime setup](../../src/ort-setup.ts) · [Face decoder](../../src/runtime/face-detect.ts) · [Plate sessions](../../src/runtime/session-registry.ts) · [Distribution check](../../scripts/verify-ort-dist.mjs) · [All decisions](../../README.md#architecture-decision-records)
