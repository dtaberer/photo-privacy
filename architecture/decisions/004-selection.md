# ADR-004 · Keep review choices independent of card order

**Status** — Implemented

## Context

If the first card identifies a different fan after sorting, storing “reveal card one” could expose the wrong person. The same problem occurs when a filter hides a card or pagination moves it out of view.

## Decision

Identify a detection by its type and original position in the current scan. Store explicit choices in a map keyed by that identifier. Apply choices before deriving the filtered, sorted page. An explicit decision takes precedence over the confidence threshold.

Area review uses the centre of each box in image coordinates. A group action can therefore affect people outside the visible page. Clearing the rectangle keeps the decisions.

## Alternatives and consequences

Storing flags on visible cards would be simpler for a single page. Tracking by coordinates would be fragile when a tile expands a box. The chosen identifiers are meaningful only within one scan. Replacing the image or starting a fresh scan must clear old choices.

## Verification

Use the [stadium sample](../../README.md#crowd-mode-at-the-stadium). Reveal two fans, change the sort order and move between pages. Verify the same faces remain visible in the preview and export. Run `npm test -- src/__tests__/RegionReview.spec.tsx` to check stable indices, threshold changes and area selection across pages.

[Selection model](../../src/components/utils/selection.ts) · [Review tests](../../src/__tests__/RegionReview.spec.tsx) · [All decisions](../../README.md#architecture-decision-records)
