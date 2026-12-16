# Changelog

Dates use YYYY-MM-DD. Fork entries use the Git tag date. The upstream history below identifies the source and date of each entry.

## Unreleased

### Added

- Added a [Spanish README](README.es.md) generated from the English guide and a reviewed translation catalog. Local checks and a GitHub Actions workflow detect stale translations and changes to shared commands, links and thresholds.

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
