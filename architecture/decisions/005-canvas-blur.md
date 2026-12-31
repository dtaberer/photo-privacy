# ADR-005 · Test the pixels before relying on Canvas blur

**Status** — Implemented

## Context

A browser can accept a Canvas filter value without producing the expected blur. In a redaction tool that can leave a face or plate readable while the interface says it is hidden.

## Decision

Draw a single pixel with a blur filter on a small test canvas and read the alpha value of a neighbouring pixel. Partial coverage indicates that the filter affected the rendered output. Cache the result. If the filter is missing, ineffective or the read fails, use the software blur for the affected patch.

## Alternatives and consequences

Checking only for a property cannot detect a silent rendering failure. Always using software would make behaviour less dependent on the browser but would also give up native acceleration where it works. The fallback costs CPU time and can produce a slightly different blur profile. The probe tests filter behaviour and cannot judge whether a user’s chosen strength hides enough detail.

## Verification

Run `npm test -- src/__tests__/blur-rendering.spec.ts src/__tests__/precision.spec.tsx`. The tests cover a rejected pixel read and the fallback smoothing a sharp edge while preserving opacity. Inspect a downloaded face and plate at full size as well.

[Capability probe](../../src/components/utils/portable-blur.ts) · [Face masks](../../src/components/utils/face-blur-utils.ts) · [Plate masks](../../src/components/utils/license-plate-blur-utils.ts) · [All decisions](../../README.md#architecture-decision-records)
