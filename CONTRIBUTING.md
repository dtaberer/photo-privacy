# Contributing to Photo Privacy Scrubber

Help is welcome with detection accuracy, browser compatibility, accessibility and documentation. Please follow the [code of conduct](CODE_OF_CONDUCT.md).

## Report a problem

For a suspected security or privacy vulnerability, follow the [private reporting instructions](SECURITY.md). For an ordinary bug, [open a bug report](https://github.com/dtaberer/photo-privacy/issues/new?template=bug_report.md). Include the browser, device, steps, expected result and actual result.

Use a [synthetic sample](README.md#try-a-sample) when possible. For example, if a plate is missed, name the photo, describe the car, and include the confidence setting. Avoid sharing personal photos, real plates, identifying metadata or screenshots of private review cards.

## Run locally

Fork the repository and clone your fork. Use Node.js 26 and npm 10 or later. From the repository root, run

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. If you skipped install scripts, run `npm run models:fetch` and `npm run ort:prep` first.

## Check your change

Work on a branch from the latest `main`. Add a regression test for a bug fix when practical. For code changes, run the following checks.

```sh
npm run lint
npm run typecheck
npm test -- --coverage
npm run build
npm run build:verify
```

The build writes to `docs/`. Review `git status` before staging and leave unrelated generated files out of the pull request.

- For detection changes, compare the crossing and stadium photos with the empty courtyard. Look for missed subjects and false positives.
- For redaction changes, toggle one subject and inspect the downloaded image. Confirm the intended blur remains and that review boxes and labels are absent.
- For interface changes, check keyboard navigation, focus visibility and narrow screens. See the [accessibility statement](ACCESSIBILITY.md).

## Submit a pull request

Keep the change focused. Explain what changed, how you checked it and any limitations. Documentation-only changes can describe link and formatting checks.

The protected branch requires verified signatures. [Configure commit signing](https://docs.github.com/en/authentication/managing-commit-signature-verification), sign each commit with `git commit -S`, and check for **Verified** on GitHub after pushing.
