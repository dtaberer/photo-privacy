# ADR-003 · Scan overlapping sections for small objects

**Status** — Implemented

## Context

A distant plate may occupy only a few pixels when the whole image is resized for the detector. Lowering the confidence threshold helps only if the model proposed a candidate in the first place.

## Decision

Keep the full-photo detections for context. For each enabled detector, scan up to nine overlapping sections sequentially. Map results back to original image coordinates and merge overlaps while preserving the original indices. Matching plate boxes can expand the covered area. Matching face detections can retain multiple mask shapes.

## Alternatives and consequences

A single pass is quicker. Parallel tiles could shorten the wait on capable machines but would increase simultaneous memory use. Sequential tiles trade time for bounded concurrency. Overlap reduces boundary misses and creates a second problem — distinguishing duplicate observations from neighbouring subjects.

If a tile pass fails, retain the full-photo results and report that the scan is incomplete. The user can retry. A larger candidate count alone cannot establish accuracy.

## Verification

Compare the [London example](../../README.md#engineering-results) with the empty courtyard in the [sample set](../../README.md#try-a-sample). Check for missed objects and false positives at the same thresholds. Run `npm test -- src/__tests__/precision.spec.tsx src/__tests__/PrivacyScrubber.detect.spec.tsx` for overlap handling and partial scan failures.

[Tiling and merging](../../src/components/utils/deep-scan.ts) · [Scan control](../../src/components/PrivacyScrubber.tsx) · [All decisions](../../README.md#architecture-decision-records)
