# Changelog

Dates use YYYY-MM-DD. Fork entries use the Git tag date. The upstream history below identifies the source and date of each entry.

## [2.2.1](https://github.com/JomiSancho/web-quality-skills/tree/v2.2.1) - 2026-12-17

### Fixed

- Repeated status messages now leave the live region empty briefly before restoring the same text. Urgent notices use a separate queue. Clearing a notice cancels pending repeats.
- Correcting a field removes its stale error and updates the form summary. The tab example avoids redundant selection events and checks for intervening focus changes.
- The accessibility guide explains how to verify both the name and the secure state of a password field when an autofill menu is present.

### Privacy

- The monitoring example now starts disabled. Configure a reviewed, cookie-free HTTPS collector on a separate host before use. The example still checks consent before registration and delivery, omits credentials and suppresses referrers.

### Added

- Added release checks with native Safari, Firefox, WebKit on Windows and macOS, NVDA with Firefox and VoiceOver with Safari. The screen reader jobs check actual output from synthetic pages in isolated machines.
- Added regression coverage for repeated and cancelled announcements, alert cleanup, tab selection, and cookie isolation with a positive control.

### Compatibility

- Browser checks distinguish unavailable Permissions Policy inspection from a missing response header. WebKit service worker tests verify the controller, response codes, cache contents and network counts when interception metadata is unavailable.
- The extra browser launchers are confined to tests. The distributed audit command still uses Chromium.

## [2.2.0](https://github.com/JomiSancho/web-quality-skills/tree/v2.2.0) - 2026-12-17

The six skills now distinguish the requested screen from the response that loaded and report gaps in the evidence used to verify a fix.

### Added

- Added a [Spanish README](README.es.md) generated from the English guide and a reviewed translation catalog. Local checks and a GitHub Actions workflow detect stale translations and changes to shared commands, links and thresholds.
- Added local screen and state checks, a 320 CSS pixel viewport, configurable Permissions Policy checks and before/after evidence for manual review.
- Added canonical source and conflict reporting, reciprocal language checks and detection of repeated entities inside nested JSON-LD graphs.
- Added one-cohort field assessment and local helpers for grouping interactions and identifying the largest layout shift window.
- Added separate Windows and Linux checks for browser behavior and clean Codex plugin installation. Documented a project-only GitHub CLI option inspired by [tommaso-moro's proposal](https://github.com/addyosmani/web-quality-skills/pull/27).

### Changed

- Separated the provider's PageSpeed Insights verdict from full three-metric coverage. Missing URL metrics stay missing when origin or lab observations are available.
- Moved longer accessibility and browser examples into linked references. Added keyboard activation, multiple form errors, text spacing, forced colors and sticky focus checks.
- Updated SEO examples to use visible product evidence and distinguish declared canonicals from search engine selection.

### Fixed

- A sign-in redirect can no longer pass as the requested private view. Comparisons flag missing evidence and reject mismatched contexts.
- Body links no longer count as valid head canonicals. The WordPress pagination control now uses a real head declaration.
- Repaired notification targets, keyboard tabs, the password label and nested button clicks. Split mixed-language examples into independently testable snippets.
- Replaced inline CSS load handlers that failed under strict CSP. The click-only widget waits for deliberate activation and permission.

### Security and privacy

- Bound RUM callbacks to the initial document route and tested revoked consent, unknown routes, cookies and referrers. The error reporting example sends only approved event classes.

### Compatibility

- Browser reports use schema 2. Capture a fresh baseline. Private checks require an expected screen and state. Set policy expectations explicitly. Existing skill names and plugin identifiers are unchanged.

### Tests

- Added local browser regressions for private and public journeys, CSS delivery, RUM and service worker caching, plus checks for field cohorts, interactions and layout shifts. The field and RUM changes build on our upstream proposals [#29](https://github.com/addyosmani/web-quality-skills/pull/29) and [#30](https://github.com/addyosmani/web-quality-skills/pull/30). Cache tests extend [#28](https://github.com/addyosmani/web-quality-skills/pull/28).

## [2.1.1](https://github.com/JomiSancho/web-quality-skills/tree/v2.1.1) - 2026-12-16

This patch gives coding agents one set of contributor instructions and makes the fork easier to review in English.

### Added

- Validation now checks the Claude Code import and local links in the repository guides.

### Changed

- Centralized contributor instructions in `AGENTS.md`. `CLAUDE.md` now contains only `@AGENTS.md`.
- Standardized the README, skill descriptions, audit workflow, status labels and Codex prompts in English. Renamed the test guide to `docs/testing.md`.

### Fixed

- Corrected the README's LCP ranges so exactly 2.5 seconds falls only in the good category.

### Compatibility

All six skill names, the original English trigger phrases and the audit thresholds remain unchanged. You can still ask questions in your preferred language.

[Testing guide](https://github.com/JomiSancho/web-quality-skills/blob/v2.1.1/docs/testing.md) · [Compare v2.1.0 and v2.1.1](https://github.com/JomiSancho/web-quality-skills/compare/v2.1.0...v2.1.1)

## [2.1.0](https://github.com/JomiSancho/web-quality-skills/tree/v2.1.0) - 2026-12-16

The first tagged fork release brings all six skills to Codex on Windows and adds repeatable checks for source files and running pages.

### Added

- Added a Python HTML analyzer and a Playwright and Axe browser audit with two viewport sizes and before-and-after comparisons.
- Added regression tests, a Codex installation check, Spanish activation examples and pilot workflows for Laravel and WordPress.
- Added separate outcomes for missing evidence and checks that do not apply to a route.

### Changed

- The Bash analyzer now delegates to Python. Source checks require Python 3.10 or later. Browser checks use Node.js, Playwright, Axe and a browser.
- Separated public and private routes, field and lab measurements, and dependency audits from remediation.
- Updated LCP candidate examples, Next.js image guidance and recommendations for critical CSS and speculative loading.

### Fixed

- Corrected the Codex package layout that could leave a Windows installation with zero discoverable skills.
- Fixed missed image alternatives, empty document titles and false viewport warnings in the source checks.
- Corrected contrast units, modal focus, form validation, permissions headers, Trusted Types examples and the Subresource Integrity reference.
- Corrected pagination canonicals, Google FAQ and sitemap guidance, and the inclusive Core Web Vitals thresholds.

### Security and privacy

- Restricted service worker caching to explicitly allowed public assets. A transient 404 can now recover on the next request.
- Replaced raw paths in the monitoring example with approved route templates and added a consent check.

### Credits

This fork incorporates [PR #20 by hashahid](https://github.com/addyosmani/web-quality-skills/pull/20) and [PR #21](https://github.com/addyosmani/web-quality-skills/pull/21), [PR #22](https://github.com/addyosmani/web-quality-skills/pull/22) and [PR #23](https://github.com/addyosmani/web-quality-skills/pull/23) by jwcastillo. The original project is [Addy Osmani's Web Quality Skills](https://github.com/addyosmani/web-quality-skills/tree/afa8da942115f2961fdbfa80807ea0b232ff6c00), distributed under the MIT license.

[Regression tests](https://github.com/JomiSancho/web-quality-skills/blob/v2.1.0/tests/quality.test.cjs) · [Changes since the upstream base](https://github.com/JomiSancho/web-quality-skills/compare/afa8da942115f2961fdbfa80807ea0b232ff6c00...v2.1.0)

## Upstream history

### 2.0.1 proposal - 2026-08-29

This date marks the [initial packaging commit](https://github.com/addyosmani/web-quality-skills/commit/2428ca31429abfe2f390efa36e11c993329a2f18) in [upstream PR #20](https://github.com/addyosmani/web-quality-skills/pull/20). The version number comes from that proposal. The fork first shipped these changes in v2.1.0.

#### Fixed

- Moved the Codex plugin root to the repository root so the installed package contains the actual `skills/` directory.
- Removed the cross-root `codex/skills` symlink that could leave an apparently successful installation with zero skills.

#### Changed

- Documented both marketplace registration and plugin installation. A [follow-up on 2026-09-06](https://github.com/addyosmani/web-quality-skills/commit/d0c2ec1cfaf90d51ddfe48d0ec1906f5a16166b6) corrected the minimum Codex CLI version.

### 2.0.0 - 2026-08-24

[Upstream PR #19](https://github.com/addyosmani/web-quality-skills/pull/19) merged on this date. Version 2 moved from source-first advice to evidence-led audits.

#### Added

- Added fallbacks for environments without Chrome DevTools MCP and focused references for measurement, real-user monitoring, security, structured data, INP and CLS.

#### Changed

- Prioritized browser traces for performance diagnosis and live Lighthouse audits for accessibility, SEO, best practices and agentic browsing.
- Distinguished CrUX, first-party monitoring, repeatable lab measurements, single-session observations and source hypotheses.

#### Fixed

- Corrected the DOMPurify Trusted Types callback to return a string with `RETURN_TRUSTED_TYPE: false`.

#### Removed

- Removed unsupported ranking percentages, hard metadata limits, Time to Interactive guidance and generic performance savings estimates.

#### Compatibility

The six skill names, trigger phrases, installation paths, package layouts and framework-independent defaults remained compatible with version 1.
