# Photo Privacy development plan

Keep the existing photo workflow available throughout. Use one branch per numbered task. Check off a task only after its acceptance checks pass. Keep media and face descriptors local. Use consented sample media in tests.

## Release 1 · Reliable photo editing

- [ ] 1. Commit the dependency and TypeScript fixes separately. Check the staged diff, then verify npm ci, typecheck, test, lint, build and audit in a clean checkout. Check CI uses a Node version supported by jsdom. Keep generated docs changes separate from source changes.
- [ ] 2. Replace the step-by-step tour with Watch demo. Test the empty state and a loaded photo. Close with Escape and the close button, verify playback stops, focus returns, and selected image, sliders and canvas remain unchanged. Test reduced motion, failed video loading and narrow screens. Confirm the old overlay warnings are gone. The original tour tests are retired, so compare behaviour rather than test counts.
- [ ] 3. Run npm run prod:build and npm run preview. Check media loads under /photo-privacy/ with a cold cache only after opening the demo. Test Firefox, Chromium and iPhone Safari. Confirm the sample photo can be published, including its unblurred frames. The walkthrough is an illustration using manually positioned masks.
- [ ] 4. Test real face and plate detection on a consented set with neither, either and both present. Check keyboard navigation, upload, paste, drag and drop, replacement, repeated refresh, toggles, sliders and exported pixels. Exercise a model failure. Prevent silent export of an unchanged photo after a failed detection. Inspect network requests for image data.
- [ ] 5. Add a browser smoke test for the above success path and the failed-model case. Review model licences and third-party requests before making privacy claims. Publish only after reviewing the release diff.

## Release 2 · Short clips

- [ ] 6. Support a 10-second 720p fixture in one browser. Detect codec support, preserve timestamps, allow cancel and release decoded frames. Check memory on repeat runs.
- [ ] 7. Reuse the photo detector on individual frames. Store boxes by timestamp. Preview all faces masked. Flag missing or uncertain detections for review.
- [ ] 8. Track faces through motion, occlusion and cuts. Reset at cuts. Test two people crossing and re-entry. Measure exposed frames and identity switches.
- [ ] 9. Export a redacted clip with synchronised audio. Decode the export again to check first and last frames, orientation, duration and audio sync. Make clear that audio may identify people.

## Release 3 · Selective visibility

- [ ] 10. Start with one cropped thumbnail per track and a clearly labelled Redact checkbox checked by default. Jump to matching frames and allow split and merge corrections.
- [ ] 11. Evaluate locally generated embeddings for grouping across shots. Check licensing and consent first. Never automatically extend a visibility exception to an ambiguous match. Clear descriptors and thumbnails on reset.
- [ ] 12. Review uncertain frames before export. Test lookalikes, crowds, profiles, cuts and low light. Block unattended export of unresolved tracks. Verify no thumbnails, original streams or face descriptors leak into exported media.
