# Changelog

## 2.1.1

- Use English throughout the README, test guide, audit workflow, skill descriptions, status definitions and Codex interface. Move the test guide to [docs/testing.md](docs/testing.md).
- Keep all six skill identifiers and the original English trigger phrases. Users can still request audits in their preferred language.
- Centralize contributor instructions in [AGENTS.md](AGENTS.md). Claude Code imports the same file. Validation checks the import and links in the repository guides.
- Clarify the lower bound of the LCP improvement range in the README. The audit checks and thresholds are unchanged.

## 2.1.0 · JomiSancho fork

Based on [addyosmani/web-quality-skills](https://github.com/addyosmani/web-quality-skills/commit/afa8da942115f2961fdbfa80807ea0b232ff6c00), under the original MIT license.

- Integrated [#20 by hashahid](https://github.com/addyosmani/web-quality-skills/pull/20) for Codex on Windows and [#21](https://github.com/addyosmani/web-quality-skills/pull/21), [#22](https://github.com/addyosmani/web-quality-skills/pull/22) and [#23](https://github.com/addyosmani/web-quality-skills/pull/23) by jwcastillo for contrast, forms, HTTP permissions, nonces, Trusted Types and pagination.
- Added Spanish triggers, source parsing with Python and scoped DOM audits with Playwright and Axe. The Bash entry point now delegates to Python. A source scan only reports potential problems.
- Tested keyboard and form patterns. Clarified target exceptions and manual checks. Separated dependency review from remediation. Fixed the SRI link.
- Updated technical SEO, pagination, sitemap, FAQ and private page guidance. Added WordPress and Laravel pilot workflows.
- Limited service worker storage to explicitly public immutable assets. Separated collection consent and route templates from measurements.
- Aligned inclusive field p75 thresholds and updated LCP candidates, Next.js advice and conditions for speculative loading.
- Added [release checks](docs/testing.md), including Codex discovery and cross-browser-size comparison.

## 2.0.1

### Fixed

- Package the Codex plugin from the repository root so its real `skills/` directory is included in the installed plugin cache.
- Remove the cross-root `codex/skills` symlink that could produce a successful Codex install containing zero skills.
- Document both required Codex CLI steps: registering the marketplace and installing the plugin.

### Compatibility

The six skill names, trigger phrases, and framework-agnostic behavior are unchanged. The patch release changes only Codex packaging and install metadata.

## 2.0.0

Version 2 moves the skills from broad source-first advice to evidence-led audits.

### Changed

- Prefer browser performance traces for performance diagnosis and live Lighthouse audits for Accessibility, SEO, Best Practices, and Agentic Browsing when those capabilities are available.
- Separate CrUX field data, first-party RUM, repeatable lab measurements, single-session browser observations, and source-code hypotheses.
- Add low-friction fallbacks for environments without Chrome DevTools MCP.
- Move detailed measurement, RUM, security, structured-data, INP, and CLS guidance into focused references.
- Remove unsupported ranking percentages, hard metadata limits, TTI guidance, and generic performance-savings estimates while retaining sourced implementation detail.
- Correct the DOMPurify Trusted Types policy example so the policy callback returns a string (`RETURN_TRUSTED_TYPE: false`).

### Compatibility

The six skill names, trigger phrases, installation paths, package layouts, and framework-agnostic defaults remain compatible with version 1.

Intentional behavior changes are evidence-related: one `PerformanceObserver` session is no longer described as field data, performance no longer routes through the Lighthouse-for-agents audit when a trace is available, and ranking or field improvements are not claimed without the corresponding evidence.
