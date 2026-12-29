# Photo Privacy Scrubber

Blur faces and license plates before sharing a photo. Keep your friends visible in a crowd, hide a passing car’s plate, or blur every detection. **Your photo stays in your browser.**

[**Open Photo Privacy Scrubber**](https://dtaberer.github.io/photo-privacy/) · [Watch the 40-second demo](https://dtaberer.github.io/photo-privacy/walkthrough/photo-privacy.mp4) · [Run locally](#run-locally)

![Photo Privacy Scrubber showing a London street with four faces and two license plates blurred, plus separate controls for each group](.github/screenshots/london.jpg)

## Features

- **On-device detection.** Drop in a photo, paste from the clipboard or choose a file. Select **Scrub Image** to find and blur faces and plates.
- **Individual controls.** Tap a numbered box or its matching card to reveal a face or plate. Tap again to restore the blur.
- **Separate settings.** Adjust **Blur Strength**, **Edge Softness** and **Confidence** independently for faces and plates. Raising confidence can leave more details visible.
- **Crowd mode.** Zoom, pan and review the largest detections first. Filter by size or visibility, or sort by confidence.
- **Area selection.** Draw a rectangle to reveal or blur a group, or blur everything outside it.
- **Clean downloads.** Save a JPEG or PNG copy with `-redacted` added to the filename. Boxes, labels and selection guides stay out of the export.

## Crowd mode at the stadium

To share a picture of two friends in the stands, start with every detected face blurred. Choose **Select area**, drag around your friends and check the count. Here, **Reveal inside** leaves just those two fans visible.

| Select two fans | Keep the other 30 blurred |
| :--- | :--- |
| ![Selection rectangle around fans F16 and F2 with two of 32 face centres inside](.github/screenshots/area.jpg) | ![F16 and F2 visible in the front row while the other 30 detected faces remain blurred](.github/screenshots/stadium.jpg) |

Crowd mode starts above 20 active detections and shows 12 per page. A detection counts as inside when its centre falls within the rectangle. **Area actions apply across all pages and sizes** for the selected type. **Clear area** removes the rectangle and keeps your edits.

## Choosing what stays visible in Paris

Select **F1** to reveal one person while keeping **F2** and the plate **P1** blurred. The cards below the photo group faces and plates separately. Manual choices override confidence settings until you reset that group, scan again or change photos.

![Paris street with F1 visible, F2 blurred and plate P1 blurred on a yellow car. Grouped cards show each selection.](.github/screenshots/paris.jpg)

*These screenshots show the app processing synthetic photos from the walkthrough.*

> [!IMPORTANT]
> **Check the whole photo before sharing.** The face detector returns up to 50 candidates per scan. Small, distant or partially hidden faces and plates can be missed. Hide the boxes, inspect the result and review any warnings before downloading.

## Run locally

Use Node.js 26 and npm 10 or later.

```bash
git clone https://github.com/dtaberer/photo-privacy.git
cd photo-privacy
npm ci
npm run dev
```

Open the local URL printed by Vite. If install scripts were skipped, run `npm run models:fetch` and `npm run ort:prep` before starting the app.

## Development

React and TypeScript provide the interface. ONNX Runtime Web runs detection in the browser, and Canvas applies the blur and creates the downloadable image. The app loads its models from the same origin.

| Task | Command |
| :--- | :--- |
| Check types and lint | `npm run typecheck && npm run lint` |
| Run tests once or in watch mode | `npm test` or `npm run test:watch` |
| Generate a coverage report | `npm run coverage:generate` |
| Build and verify the runtime files | `npm run build && npm run build:verify` |
| Preview the production build | `npm run preview` |

[CI results](https://github.com/dtaberer/photo-privacy/actions/workflows/ci.yml) · [Test coverage](https://app.codecov.io/gh/dtaberer/photo-privacy) · [Pages deployments](https://github.com/dtaberer/photo-privacy/actions/workflows/deploy-pages.yml)

For GitHub Pages, choose **GitHub Actions** as the publishing source in **Settings → Pages**. The [deployment workflow](.github/workflows/deploy-pages.yml) builds the site, generates the coverage files and publishes the contents of `docs/` on pushes to `main` or `master`.

## License

Choose either licence for this project.

- [Apache License, Version 2.0](LICENSE-APACHE)
- [MIT License](LICENSE-MIT)

Unless you explicitly state otherwise, any contribution intentionally submitted
for inclusion in this project by you, as defined in the Apache-2.0 license,
shall be dual licensed as above, without any additional terms or conditions.
