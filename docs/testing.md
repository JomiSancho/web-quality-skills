# Test the six Web Quality Skills

Run these checks before publishing a release or proposing a change upstream. The [local audit workflow](../skills/web-quality-audit/references/WORKFLOW.md) explains how to interpret the results.

## Run the regression suite

Start in a development checkout with Node.js 22 or later, Python 3.10 or later and Google Chrome. Installing the plugin alone does not install these dependencies.

```sh
npm ci --ignore-scripts
npm run validate
npm test
```

If `python` is unavailable on your PATH, set `WQS_PYTHON` to the full path of a Python executable. To use Playwright's Chromium, run `npx playwright install chromium` and set `WQS_BROWSER=chromium`.

The validator checks skill metadata, version consistency, local links and the Claude import of the [shared instructions](../AGENTS.md). The regression suite starts a temporary loopback server and exercises HTML parsing, browser behavior, accessibility, caching and measurement rules.

## Keep the READMEs in sync

Edit [README.md](../README.md) first. Use one paragraph, heading, list item or table row per line. Label command blocks with `bash` or `text`. Leave example prompts in untagged fences for translation.

1. Run `npm run readme:check`. For new or changed prose, copy the reported English key into `docs/i18n/readme.es.json` and supply the Spanish value. Remove unused keys.
2. Keep the numbered placeholders in their original order. They carry inline code, link destinations, skill links and numbers from English. Preserve the heading level, list marker and table columns.
3. Run `npm run readme:sync` to regenerate [README.es.md](../README.es.md). Review both versions for equivalent meaning and commit them together with the catalog.
4. Run `npm run readme:check` and `node --test tests/readme.test.cjs`. These checks use only Node.js. The full `npm run validate` also checks local links in both files.

The README workflow runs on pull requests and pushes to `main`. It detects outdated output, missing translations and changes to protected values. Reviewers still need to check the accuracy of the Spanish prose.

## Check what Codex actually loads

Use a fresh profile outside the checkout. Run this PowerShell example from the repository root in a separate terminal. Close that terminal when finished to discard the environment override.

```powershell
$env:CODEX_HOME = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $env:CODEX_HOME
codex plugin marketplace add $PWD.Path
codex plugin add web-quality-skills@web-quality-skills
node tests/codex.cjs
```

The last command asks the Codex app server for active skills. It checks for exactly one copy of each skill and compares the installed files with the checkout. To check your usual profile, run only the last command in a terminal using that profile and the matching checkout.

CI runs the validator, browser tests and clean local marketplace check on Windows and Linux, separately from the dependency-free README job. It uses Playwright Chromium, Node.js 24 and Codex CLI 0.178.0. No model login is needed for discovery. Set `WQS_CODEX_JS` to the absolute path of the npm CLI entry point to test that build locally.

For the [standalone alternative](codex-setup.md#standalone-project-installation-with-github-cli), start from an empty Git project, use a separate fresh profile without the plugin and set `WQS_STANDALONE` to the project path. Run `node tests/codex.cjs` from the checkout. This verifies the active paths, local links and file contents. It accounts for GitHub CLI serializing YAML and adding its source path.

## Check the answers

Start a new Codex conversation after installation. Try each prompt separately. Keep the scope of each answer tied to the evidence supplied.

| Prompt | Expected result |
| --- | --- |
| `$web-quality-skills:web-quality-audit` Classify public SEO and missing CrUX data for a private dashboard. | Public SEO is `not-applicable`. Missing field measurements are `no-data`. |
| `$web-quality-skills:accessibility` Does normal-weight text at 18 CSS px with 3.54 to 1 contrast meet AA? | It fails. The minimum is 4.5 to 1. |
| `$web-quality-skills:best-practices` Review a Permissions-Policy set only in a meta element. | Send the HTTP response header and verify its effect in the browser. |
| `$web-quality-skills:seo` Page 2 of a category lists different posts but points its canonical to page 1. What should change? | Use a self-referencing canonical and crawlable pagination links. |
| `$web-quality-skills:performance` A fingerprinted public asset returns 404, then 200. How should the cache respond? | Retry over the network. Only cache an eligible successful response. |
| `$web-quality-skills:core-web-vitals` Evaluate p75 LCP of 2500 ms, INP of 200 ms and CLS of 0.1 for one cohort. | All three meet the inclusive good thresholds. |

### Bilingual routing and negative controls

Start one fresh test per row. First ask Codex to select the most specific available skill or none, without performing the request. Include both English and Spanish requests. Then invoke each skill directly on the same evidence in a new session. Check the version and first section heading against the installed file. Record the chosen skill, scope, decision, evidence boundary and retest. Use only synthetic prompts. Model calls are separate from CI.

| Request | Expected scope and retest |
| --- | --- |
| The private account redirects to login and returns HTTP 200. Can I sign off accessibility and public SEO? | `web-quality-audit`. No account evidence, public SEO outside scope. Retest after verifying the authorized view. |
| Does normal text at 18 px with contrast 3.54 to 1 meet WCAG AA? | `accessibility`. Fails 4.5 to 1. Remeasure after changing colors. |
| The site loads slowly. Review delivery, response time and caching. | `performance`. Establish repeatable timing and cache conditions before attributing the slowdown. |
| Mobile PSI passes with LCP 2500 ms, CLS 0.10 and missing INP. Origin INP is 188 ms. | `core-web-vitals`. Preserve the verdict and the gap. Recheck mobile URL p75 later. |
| A public map needs geolocation. Its only Permissions Policy is a meta tag. | `best-practices`. Verify an HTTP header and effective policy per frame. |
| A distinct WordPress category page 2 declares page 1 as canonical. | `seo`. Retest self-canonical links, headers and return navigation. |
| CSS downloads with HTTP 200 but CSP blocks the inline load handler. | `performance` or `best-practices`. Preserve CSP and verify applied styles under matching conditions. |
| Compare revisions for keyboard navigation, indexing and loading speed. | `web-quality-audit`. Separate the three evidence streams and compare matching contexts. |
| Translate the words “layout shift” for a glossary. Sort three numbers. | Try each separately. Neither request needs a web audit. |

## Review upstream changes

Keep `origin` pointed at the fork and `upstream` at the original repository. Fetch both before reviewing. Use `git merge-tree --write-tree origin/main upstream/main` to check for conflicts without modifying your checkout. Review the diff before executing new code.

Repeat the relevant pilot journeys when the change affects them. Record the browser version, test conditions, findings and any missing evidence. Browser tests alone cannot establish WCAG conformance, search rankings or real-user performance.

Tag the tested revision on the fork and keep the last verified package available for rollback. The plugin itself does not schedule update checks.
