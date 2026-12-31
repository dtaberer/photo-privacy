# Photo Privacy Scrubber

[Live Application](https://dtaberer.github.io/photo-privacy/) · [Watch Demo](https://dtaberer.github.io/photo-privacy/walkthrough/showcase.mp4) · [Architecture](#system-architecture) · [Roadmap](#project-management-and-roadmap)

`React` `TypeScript` `ONNX Runtime Web` `WebAssembly` `Vite`

Blur faces and license plates before sharing a photo. Choose who stays visible, check the result and download a separate copy. **Your photo stays in your browser.**

![The full app showing a London crossing with 36 redactions, numbered boxes and separate controls for faces and plates](.github/screenshots/london.jpg)

[Try a sample](#try-a-sample) or watch the [short walkthrough](https://dtaberer.github.io/photo-privacy/walkthrough/photo-privacy.mp4).

The main demo illustrates the editing workflow with a recreated interface and staged detections. The short walkthrough shows the app in use with detection waits shortened. Both use synthetic photos and work with sound off. Music by [Newc42](https://newc-42.itch.io/spacewave), “No Gravity” ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)).

## Engineering overview

**How do you keep two friends visible in a stadium full of people?** The browser detects faces locally. You can [select the two fans](#crowd-mode-at-the-stadium), review the rest of the crowd and export a separate image without uploading the original.

I’m [Darriane Taberer](#about-the-developer), the sole developer of Photo Privacy Scrubber. I designed the processing pipeline and review interface, integrated the models and set up automated testing and deployment. On one London street image, [Deep Scan found 36 candidates](#engineering-results) where the full-photo pass found 19.

[Engineering results](#engineering-results) · [Engineering challenges](#engineering-challenges) · [Run locally](#run-locally)

| Area | Implementation |
| --- | --- |
| Front end | React, TypeScript and Vite power the [editor](src/components/PrivacyScrubber.tsx). |
| Computer vision | ONNX Runtime Web runs face and plate detection locally using WebAssembly. |
| Image processing | Canvas applies Gaussian blur and feathers the edges. A [software fallback](src/components/utils/portable-blur.ts) handles browsers where native blur fails. |
| Architecture | [Selection logic](src/components/utils/selection.ts) keeps redaction decisions independent of the order of review cards. |
| Performance | [Deep Scan](src/components/utils/deep-scan.ts) uses overlapping tiles and merges duplicates. Processing tiles in sequence limits peak memory use. |
| Quality assurance | Vitest covers [mask rendering](src/__tests__/precision.spec.tsx), [crowd selection](src/__tests__/RegionReview.spec.tsx) and [export safeguards](src/__tests__/PrivacyScrubber.detect.spec.tsx). |
| Delivery | [GitHub Actions](.github/workflows/ci.yml) runs linting, type checks and tests with coverage, then builds the app and verifies the runtime files. A [separate workflow](.github/workflows/deploy-pages.yml) publishes to Pages. |
| Product planning | [Public boards](#project-management-and-roadmap) connect epics, user stories, acceptance criteria and sprints. |
| Workflow automation | [GitHub Projects workflows](#project-integration-and-automation) add issues to the backlog and keep board status in sync when issues close or reopen. |
| Privacy | The [export path](architecture/decisions/006-export.md) combines the original pixels with the redaction layer. Review cards and controls stay in the editor. |

## Engineering results

<a id="reviewing-a-busy-street"></a>
On the [London crossing sample](.github/samples/crossing.png?raw=true), the first pass missed the yellow plate on the silver car behind the taxi. Scanning overlapping sections picked it up without changing either confidence threshold.

| Detections | Full photo alone | Full photo plus Deep Scan | Increase |
| --- | ---: | ---: | ---: |
| Faces | 17 | 30 | 76% |
| Plates | 2 | 6 | 200% |
| **Total** | **19** | **36** | **89%** |

These are candidate counts on **one synthetic image** at 66% face confidence and 27% plate confidence. The percentages measure the change in counts. Measuring accuracy would require labelled images and checks for both missed and incorrect detections.

[Inspect the six plates](#reviewing-one-subject-at-a-time) · [Read the trade-offs](architecture/decisions/003-deep-scan.md)

## System architecture

The browser downloads the app, models and runtime files. The selected photograph stays on the device throughout the following steps.

```mermaid
flowchart TD
    A["Choose, drop or paste a photo"] --> B["React and TypeScript editor"]
    B --> C["Prepare full photo and overlapping tiles"]
    C --> D["ONNX Runtime Web"]
    D --> E["Face detections"]
    D --> F["Plate detections"]
    E --> G["Map to original coordinates and merge overlaps"]
    F --> G
    G --> H["Review boxes, cards and groups"]
    H --> I["Draw selected masks on Canvas"]
    I --> J["Check warnings and export JPEG or PNG"]
    B -->|Original pixels| J
```

### Architecture decision records

These records explain the current design, the trade-offs and how to check each decision in the code.

| Decision | Question |
| --- | --- |
| [ADR-001 · Browser inference](architecture/decisions/001-browser-inference.md) | Where does the photograph go? |
| [ADR-002 · ONNX Runtime Web](architecture/decisions/002-onnx-runtime.md) | How do two detectors share a runtime? |
| [ADR-003 · Deep Scan](architecture/decisions/003-deep-scan.md) | How does Deep Scan find smaller objects without lowering confidence? |
| [ADR-004 · Selection state](architecture/decisions/004-selection.md) | What keeps a revealed face tied to the right person after sorting? |
| [ADR-005 · Canvas compatibility](architecture/decisions/005-canvas-blur.md) | How does the app check that the browser actually drew the blur? |
| [ADR-006 · Export](architecture/decisions/006-export.md) | When should the editor warn the user or block a download? |

## Try a sample

Try the same synthetic photos I used to test the app. Open a photo below, copy the image and paste it into [Photo Privacy Scrubber](https://dtaberer.github.io/photo-privacy/). You can also save it and drag the file into the app. Select **Scrub Image** to start.

| Original photo (PNG) | What to try |
| --- | --- |
| [London crossing](.github/samples/crossing.png?raw=true) | Start here to recreate the scene above. Zoom in on the cars behind the taxi and check which plates Deep Scan found. |
| [Football stadium](.github/samples/stadium.png?raw=true) | In Crowd mode, use **Select area** to review one section of the stands. |
| [Four friends at a café](.github/samples/cafe.png?raw=true) | Select one face card to reveal a friend. Select it again to restore the blur. |
| [Three cars by the sea](.github/samples/cars.png?raw=true) | Check all three plates and try different blur strengths. |
| [Hikers beside a car](.github/samples/hikers.png?raw=true) | Adjust face and plate settings independently. |
| [Friends beside a yellow hatchback](.github/samples/hatchback.png?raw=true) | Toggle a face using its numbered box and watch the matching card change. |
| [London shopping street](.github/samples/street.png?raw=true) | Lower plate confidence and check whether any new boxes cover reflections. |
| [Empty office courtyard](.github/samples/courtyard.png?raw=true) | Check for false positives. There are no faces or plates to hide. |

**Before sharing**, zoom in and check the whole photo. Small or obscured faces and plates can escape detection.

## Features

- **Automatic Deep Scan.** Paste, drop or choose a photo. Select **Scrub Image** once to scan the full image and overlapping sections for smaller details.
- **Independent controls.** Enable faces and plates separately. Adjust **Blur Strength**, **Edge Softness** and **Confidence** for each. Raising confidence can leave more details visible.
- **Individual review.** Select a numbered box or its matching card to reveal one subject. Select it again to restore the blur.
- **Crowd mode.** Zoom, pan, filter and sort detections. Use **Select area** to change a group across multiple pages.
- **Clean downloads.** Save a JPEG or PNG with `-redacted` added to its name. The copy includes the selected blurs. Cards, labels and boxes stay in the editor.

## Things to come

### Photo Privacy Scrubber 2.0 — Privacy Studio

The next generation of Photo Privacy Scrubber is currently in the design phase, introducing a sophisticated photographic editing workspace whilst preserving its privacy-first, on-device AI architecture.

![Photo Privacy Scrubber 2.0 — Privacy Studio design concept with rotary controls, redaction method selectors, image comparison and detection review cards](.github/screenshots/privacy-studio-concept.jpg)

*Preview of the proposed Privacy Studio interface. Features shown are design concepts and are not yet available in the current release.*

Planned enhancements include:

- A refined, professional editing workspace with a distinctive dark navy and teal design.
- Precision rotary controls supporting mouse-wheel, keyboard and numerical adjustments.
- Independent redaction methods, including Gaussian blur, pixelation and opaque masking.
- Interactive before-and-after image comparison.
- Enhanced detection review and manual redaction tools.
- Improved accessibility, responsive layouts and privacy safeguards.
- Intelligent text and personally identifiable information (PII) detection.

All image processing and AI inference will continue to take place locally within the user's browser.

## Project management and roadmap

I develop and maintain Photo Privacy Scrubber independently. I’m especially grateful to **ChatGPT, my AI mentor and coding assistant**, for helping me explore design alternatives, write and debug code, and test my assumptions. I make the final decisions about what to build and how to implement it.

I plan releases and sprints publicly on GitHub Projects. I break each [**epic**](https://github.com/dtaberer/photo-privacy/issues?q=is%3Aissue%20label%3Aepic) into **user stories** and write **acceptance criteria** to define how I’ll check the result. Pull requests document the changes and the checks I run before merging.

### Project integration and automation

I configured six views of a single GitHub project so I can plan releases, organise sprints and track bugs without maintaining separate copies of each issue. I use GitHub Projects’ built-in workflows to keep those views up to date.

| Trigger | Automated action |
| --- | --- |
| A new issue matches the project filter or a tracked issue gains a sub-issue | Adds it to the project. |
| An item joins the project | Sets its status to **Backlog**. |
| I close an issue | Moves the item to **Done**. |
| I move an issue to **Done** on the board | Closes the repository issue. |
| I reopen an issue | Moves it to **Ready**. |

### Explore the project boards

| Project board | Purpose |
| --- | --- |
| 🗺️ [Product Roadmap](https://github.com/users/dtaberer/projects/1/views/5) | See which capabilities are planned for future releases. |
| 📋 [Product Backlog](https://github.com/users/dtaberer/projects/1/views/2) | Browse user stories and their priorities. |
| 🧩 [Epic Tracker](https://github.com/users/dtaberer/projects/1/views/3) | Check how many stories are complete for each epic. |
| 📊 [Development Board](https://github.com/users/dtaberer/projects/1/views/1) | Follow individual tasks from backlog to completion. |
| 🏃 [Sprint Board](https://github.com/users/dtaberer/projects/1/views/4) | See which tasks are assigned to each sprint. |
| 🐛 [Bug Tracker](https://github.com/users/dtaberer/projects/1/views/6) | Track reported bugs and their resolution. |

### How the work is organised

For example, the [visual design epic](https://github.com/dtaberer/photo-privacy/issues/32) starts with [PPS-101](https://github.com/dtaberer/photo-privacy/issues/46). The story outlines how I’ll compare three layouts using the same sample photo and editing steps. That makes it easier to see how each layout handles detection, review and export.

| Area | Explore the planned work |
| --- | --- |
| Editing experience | [Workspace](https://github.com/dtaberer/photo-privacy/issues/33), [image comparison](https://github.com/dtaberer/photo-privacy/issues/34) and [keyboard shortcuts](https://github.com/dtaberer/photo-privacy/issues/38) |
| Redaction and export | [Detection review](https://github.com/dtaberer/photo-privacy/issues/35), [manual tools](https://github.com/dtaberer/photo-privacy/issues/36), [privacy presets](https://github.com/dtaberer/photo-privacy/issues/37) and [export checks](https://github.com/dtaberer/photo-privacy/issues/40) |
| AI and performance | [Processing feedback](https://github.com/dtaberer/photo-privacy/issues/39), [sensitive text](https://github.com/dtaberer/photo-privacy/issues/42) and [screen detection](https://github.com/dtaberer/photo-privacy/issues/57) |
| Access and usability | [Responsive design and accessibility](https://github.com/dtaberer/photo-privacy/issues/41), [offline use](https://github.com/dtaberer/photo-privacy/issues/43) and [batch processing](https://github.com/dtaberer/photo-privacy/issues/44) |
| Documentation | [Guides and product presentation](https://github.com/dtaberer/photo-privacy/issues/45) |

[Browse user stories](https://github.com/dtaberer/photo-privacy/issues?q=is%3Aissue%20label%3Astory) · [Review pull requests](https://github.com/dtaberer/photo-privacy/pulls) · [Contribute](CONTRIBUTING.md)

## Reviewing one subject at a time

| London · Check distant plates | Paris · Keep one person visible |
| :---: | :---: |
| ![Six plate cards below the London crossing, including the distant yellow plate P6](.github/screenshots/plates.jpg) | ![Paris street with F1 visible, F2 blurred and P1 blurred. The F1 card is bright and the redacted cards are faded.](.github/screenshots/paris.jpg) |

In Paris, selecting **F1** reveals one face. **F2** and plate **P1** stay blurred. Your individual choices override the confidence sliders until you reset those choices, run a new scan or change photos.

> [!NOTE]
> **Review cards show original details.** Faded cards indicate a blur in the preview and download. If you share a screenshot of the editor, the cards can expose faces and plate numbers.

## Crowd mode at the stadium

With more than 20 active detections, Crowd mode shows 12 cards per page, largest first. To leave two fans visible, choose **Select area** and drag around the centres of their boxes. Check the count before selecting **Reveal inside**.

| Select F3 and F16 | Review the two visible fans |
| :---: | :---: |
| ![Selection rectangle around F3 and F16 with two of 33 detection centres inside](.github/screenshots/area.jpg) | ![Two fans visible in the front row with the other 31 detections blurred](.github/screenshots/stadium.jpg) |

Area and bulk actions apply across all pages and sizes of the selected type. **Clear area** removes the rectangle and keeps your edits.

> [!IMPORTANT]
> **Check the whole photo before sharing.** The count covers only detected regions. Small, distant or partially hidden details may be missed. Hide the boxes and zoom in. If a sensitive detail remains visible, redact it in another editor before sharing. Review any download warnings and check the saved copy.

## Engineering challenges

### Finding small details without lowering confidence everywhere

Lowering the slider can reveal a low-scoring candidate, but it cannot recover a plate the detector never proposed. Resizing a busy street to the model input can leave a distant plate only a few pixels wide.

[Deep Scan](src/components/utils/deep-scan.ts) examines up to nine overlapping sections per enabled detector. Each section gives small objects more pixels at the model input. The app processes sections sequentially to limit peak memory, translates the boxes back to photo coordinates and merges duplicates. The trade-off is a longer scan. Progress shows which section is running.

### Getting the face boxes and scores right

A café photo with four people produced five boxes. The face model already supplied centre coordinates, dimensions and a confidence probability. Applying another coordinate transform and sigmoid shifted the boxes and compressed the scores. The [face decoder](src/runtime/face-detect.ts) now reads those values directly for this model output and reverses the resizing and padding. The same photo produced four aligned boxes.

### Keeping the right person blurred

Sorting a crowd or moving a confidence slider can change which card appears first. The app [tracks each choice](src/components/utils/selection.ts) by detection type and original index within the scan. The preview and export use the same selected regions, so sorting by size cannot move a reveal from one person to another.

### Drawing blur consistently across browsers

Some browsers accept a canvas filter setting without drawing the expected blur. The app [tests the rendered pixels](src/components/utils/portable-blur.ts) on a small canvas. If the test fails, the app blurs the affected patch in software. The [export step](src/components/PrivacyScrubber.tsx) combines the original photo with the redaction layer, keeping the review interface out of the file.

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

## About the developer

I’m **Darriane Taberer**, a senior software engineer specialising in full-stack development, cloud infrastructure and application modernisation. My work supporting US federal government teams has included secure document management, accessibility and delivery automation.

Photo Privacy Scrubber is my independent project. It combines applied computer vision with an interface that lets people check exactly what they’re about to share.

**I’m open to senior software engineering and technical leadership opportunities in the United States and the United Kingdom.**

[LinkedIn](https://www.linkedin.com/in/dtaberer/) · [GitHub](https://github.com/dtaberer)

## License

Choose either licence for this project.

- [Apache License, Version 2.0](LICENSE-APACHE)
- [MIT License](LICENSE-MIT)

Unless you explicitly state otherwise, any contribution intentionally submitted
for inclusion in this project by you, as defined in the Apache-2.0 license,
shall be dual licensed as above, without any additional terms or conditions.
