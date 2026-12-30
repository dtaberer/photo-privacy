# Security policy

## Report a vulnerability privately

Use [GitHub private vulnerability reporting](https://github.com/dtaberer/photo-privacy/security/advisories/new) for suspected vulnerabilities in Photo Privacy Scrubber. Sign in to GitHub and choose **Report a vulnerability** on the [Security page](https://github.com/dtaberer/photo-privacy/security) if needed.

Keep sensitive details out of public issues, discussions and pull requests. If the form is unavailable, please wait until private reporting is available before sharing any details.

Examples include unexpected transmission of image data, exposure of a previously opened photo, or an export that reveals a region shown as redacted in the preview.

Please include what you can safely share.

- The affected page or commit, browser version, operating system and device.
- Steps to reproduce using a [synthetic sample](README.md#try-a-sample), plus the relevant settings.
- What you expected, what happened and what was exposed or could be exposed.

Omit private photos, real identifying details, credentials and unfiltered logs. Use the private report thread for follow-up and coordinate disclosure with the maintainer.

## Scope

The current deployment and the latest code on `main` are the focus of security fixes. If you see a problem on an older copy, include its version or commit if known.

A face or plate missed by the detector can usually be reported as a [bug](https://github.com/dtaberer/photo-privacy/issues/new?template=bug_report.md) using a synthetic example. If you suspect a privacy breach or are unsure, use private reporting.
