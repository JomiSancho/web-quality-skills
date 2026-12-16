# Web Quality Skills contributor instructions

This file is the single source of repository instructions for coding agents. Edit it when a rule changes. If a tool needs a separate entry point, have that file load these instructions. Keep `CLAUDE.md` limited to the `@AGENTS.md` import. Use a regular file so the import also works on Windows checkouts without symlink support.

## Language and scope

- Write repository content in English. This includes documentation, skill metadata, prompts, examples, code comments, generated reports, release notes, commits and pull requests.
- The Spanish README and its translation catalog are the exception. Keep `README.md` authoritative. Update `docs/i18n/readme.es.json` in the same change, run `npm run readme:sync` and review the generated `README.es.md`. Follow the [translation checks](docs/testing.md#keep-the-readmes-in-sync).
- In conversation, respond in the user's preferred language. Keep skill names, command names and machine-readable status values stable.
- Keep shared contributor rules here. Each `skills/<name>/SKILL.md` contains the instructions for that specific skill. Keep installation steps in `docs/` and detailed technical guidance in the relevant skill's `references/` directory.

## Locate the relevant skill

The [skill index](README.md#available-skills) lists the available skills and example requests. Check the corresponding `description` in the skill's YAML frontmatter for its activation phrases.

| Task | Entry point |
| --- | --- |
| Review overall quality and compare revisions | [web-quality-audit](skills/web-quality-audit/SKILL.md) |
| Measure loading and runtime performance | [performance](skills/performance/SKILL.md) |
| Diagnose LCP, INP and CLS | [core-web-vitals](skills/core-web-vitals/SKILL.md) |
| Review WCAG, keyboard and screen reader behavior | [accessibility](skills/accessibility/SKILL.md) |
| Check crawlability, indexing and structured data | [seo](skills/seo/SKILL.md) |
| Check security, compatibility and code quality | [best-practices](skills/best-practices/SKILL.md) |

## Gather evidence

1. Read the [measurement workflow](skills/performance/references/MEASUREMENT.md) for field data, CrUX scope, lab comparisons and fallbacks. When a page cannot run, label source findings as hypotheses and explain how to verify them.
2. Diagnose performance with a browser trace. In Chrome DevTools MCP, use `performance_start_trace` followed by `performance_analyze_insight`. Keep any accompanying CrUX data separate from individual trace observations.
3. Use `lighthouse_audit` for Accessibility, SEO, Best Practices and Agentic Browsing. The Chrome DevTools MCP tool excludes performance. Use equivalent capabilities when working with other tools.
4. Apply the [Core Web Vitals thresholds](README.md#thresholds-reference) to field data at the 75th percentile. A single trace or `PerformanceObserver` observation cannot establish real-user performance.
5. Preserve project-specific budgets. The README lists [starting budgets](README.md#starting-performance-budget-recommendations) and [example Lighthouse targets](README.md#example-automated-audit-guardrails). Compare scores under matching conditions and include manual checks. Scores alone cannot establish accessibility, security, rankings or user experience.

Prioritize issues by impact. Address critical security issues and complete failures first, followed by failing Core Web Vitals and major accessibility barriers. Then consider other performance and SEO improvements before cosmetic changes.

## Add or update a skill

1. Create a kebab-case directory under `skills/`. Use the exact uppercase filename `SKILL.md`. Add `scripts/`, `references/` or `assets/` only when needed.
2. Include YAML frontmatter following the [Agent Skills specification](https://agentskills.io/specification). Match the name to the directory. Use a specific description with example requests and preserve existing trigger phrases.
3. Keep the main instructions under 500 lines. Describe the workflow, give practical examples and link to focused references. Each reference should stand on its own, cite authoritative sources and stay under 200 lines where practical. Use uppercase reference filenames such as `LCP.md`.
4. For a new skill, update the README index, the entry points above and the expected skill lists in tests. For releases, keep skill metadata, plugin manifests and package versions in sync. Document intentional behavior changes in the commit and [changelog](CHANGELOG.md).

Example frontmatter for a new skill follows. Use the actual release version when publishing.

```yaml
---
name: example-skill
description: Review example pages. Use when asked to "check an example page".
license: MIT
metadata:
  author: web-quality-skills
  version: "1.0.0"
---
```

## Write examples and scripts

- Explain the problem and show a working fix. Give specific values and units when relevant. Use tables to distinguish thresholds and make boundary values unambiguous.
- Show standard HTML, CSS and JavaScript first. Put framework-specific notes in separate sections. Keep the core workflow usable without a particular framework.
- For example, an image without dimensions may cause a layout shift. Show how to reserve space using its intrinsic dimensions, or use CSS `aspect-ratio` where appropriate.

```html
<!-- Before -->
<img src="lake.jpg" alt="Mountains reflected in a lake">

<!-- After -->
<img src="lake.jpg" width="1200" height="600" alt="Mountains reflected in a lake">
```

Use kebab-case filenames for scripts. Document dependencies and favor repeatable checks. Command-line analyzers should return JSON on stdout, write progress to stderr and exit with an error on execution failure. Clean up temporary files even on failure. For Bash, start with `#!/bin/bash` and `set -e` and use an exit trap for temporary files.

## Verify the change

Follow the [testing guide](docs/testing.md) for setup, browser tests, Codex discovery and sample prompts. Reading the skills requires only their Markdown files. The test suite also needs Node.js, Python and a browser. Use the versions and installation commands in the guide.

- Run `npm run validate` and `npm test`. Check YAML, activation phrases, local links, examples and any changed scripts. Review Markdown formatting with the project's available linter.
- To run the format validator directly, use the loop below. Stop on the first failure.
- Before a release, install the candidate in a clean profile outside the checkout and run `node tests/codex.cjs`. Verify all six skills load once and match the checkout. Repeat the relevant pilot journeys.

```bash
for skill in skills/*/; do npx skills-ref validate "$skill" || exit 1; done
```

## Prepare release notes

For each fork release, date its [changelog](CHANGELOG.md) entry with the tag date in YYYY-MM-DD format. Group user-facing changes under the relevant headings, such as Added, Changed, Fixed, Removed, Security and privacy, or Compatibility. Credit upstream contributors and distinguish proposed patches from published releases.

When publication is authorized, use the matching entry as the GitHub Release body. Link to the existing tag, check the rendered links, and verify that the latest stable version is marked as latest. Preserve published tags when correcting notes.
