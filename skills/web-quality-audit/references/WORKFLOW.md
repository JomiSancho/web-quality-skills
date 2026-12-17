# Run a repeatable local audit

Run the commands below from this skill's directory. Use a local test site you have permission to inspect, a stable route alias and synthetic data.

## Set up the tools

Source checks need Python 3.10 or later. On Windows, `py -3` also works. Browser checks need Node.js 22 or later, Playwright, Axe and Chrome.

In a development checkout, install the pinned dependencies with `npm ci --ignore-scripts` at the repository root. If you run the installed skill outside that checkout, set `WQS_TOOLS` to the directory containing the checkout's package.json. This setting takes precedence over local modules. When neither is available, the script can use an installed `playwright-axe` companion skill that provides `scripts/tools.cjs`. Set `WQS_BROWSER=chromium` if you use Playwright's Chromium.

## Collect and compare evidence

Replace the sample path, URL and alias with your own. Keep the baseline file while you apply the change, then run the comparison against the same route.

```sh
python scripts/analyze.py ./examples
node scripts/browser.cjs http://127.0.0.1:8080/category/demo/page/2/ public category > before.json
# Apply the change to the test site, then repeat the same journey.
node scripts/browser.cjs http://127.0.0.1:8080/category/demo/page/2/ public category before.json > after.json
```

In Windows PowerShell 5, use `| Set-Content -Encoding utf8 before.json` and the equivalent for `after.json` to preserve UTF-8. Keep reports local and review them for sensitive information before sharing.

A completed scan returns `success=true` even when it finds issues. An execution error returns exit code 1.

## Interpret the results

| Status | Meaning |
| --- | --- |
| `pass` | The evidence meets the stated check. |
| `fail` | The check found a problem to investigate. |
| `no-data` | The evidence is missing or insufficient. |
| `not-applicable` | The check falls outside this route's scope. |

### Source checks

The parser reads UTF-8 HTML and reports up to 100 entries per group. Line zero refers to the document as a whole. Review warnings individually. An empty alt attribute may be appropriate for a decorative image. Check the rendered DOM for client-generated content.

### Browser checks

Use a fresh baseline with report schema 2. The CLI opens contexts at 320 × 800, 390 × 844 and 1280 × 800 CSS pixels. It blocks service workers and routes requests to the local origin. Run trusted fixtures only. Use separate network isolation for untrusted content. Do not send secrets in paths or arguments. Viewport sizes do not simulate physical devices.

Set `WQS_AUDIT_CONFIG` to a local UTF-8 JSON file for repeatable options. For example, a test fixture could render `<main data-wqs-screen="account" data-wqs-state="authorized">` only when its data is ready.

```json
{
  "screen": "account", "state": "authorized", "role": "owner",
  "dataset": "demo", "conditions": "cold", "timeoutMs": 3000,
  "policy": {"camera": false, "microphone": false, "geolocation": true}
}
```

- Use fixed, non-identifying aliases for the route, screen, role, dataset and measurement conditions. Change conditions when the network, CPU, authentication setup or cache changes. These labels describe the test setup. They do not configure it. Never use user IDs, URLs or form values.
- `http` describes the final response. `journey` requires a unique visible marker. Use `guest` for a sign-in screen or a 401 challenge, `authorized` for private content or `denied` for an expected 403. The CLI has no session. For an authenticated flow use your own isolated Playwright context and call `inspect(page, response, scope, options)`. Supply the actual navigation response. Test authorization separately on the server.
- A missing or mismatched private marker or state yields `no-data` for the requested view. A direct public page can be inspected without verifying its identity. After redirects supply a matching marker. Treat a timeout as missing evidence and examine the fixture before changing the timeout.
- `permissionsHeader` reports header presence. `permissions` gives effective browser policy per feature, with `no-data` for unsupported inspection. Set only product requirements in `policy`. The legacy `restrictedFeatures` summary evaluates these expectations. Without expectations it is `not-applicable`. This check never requests a device.
- For public pages use `"canonical": "self"` for distinct pages or give the intended duplicate target as a path. Inspect head and HTTP Link declarations, invalid body placement and conflicts. Opaque target labels are local to a row. Check destination identity manually across runs. Repeated graph IDs with the same types need a property comparison. Complementary fields may be intentional.
- For multilingual pages call `await alternates([{page, response, lang: 'en'}, ...])` from `scripts/browser.cjs` using independently opened pages. Check self and return links, direct responses and robots directives. No discovered URL is fetched. Review crawler-specific directives and search engine selection separately.
- `compare` rejects changed contexts. Review before/after pairs, `review` keys, `lostEvidence` and measured Axe node deltas separately. A rule awaiting review or an unavailable page cannot demonstrate a repair. An empty change list never clears manual checks. At 320 px, `horizontalOverflow` flags document overflow. Reflow stays `no-data` until you review any essential two-dimensional exception. A narrow page without horizontal scrolling can still clip content. Check it manually.

### Performance checks

Record traces with Chrome DevTools MCP. Run at least three equivalent navigations with the same browser, viewport, network, CPU and cache settings. Report the median and range. Use Lighthouse for the other categories. Preserve private state before reloading a page.

`field({lcpMs,inpMs,cls})` accepts precomputed p75 values for a single cohort. Record the source, period, segment and sample size when known. A local trace cannot replace missing CrUX data.

Use `assess` from `scripts/browser.cjs` for labeled field observations. Pass the provider's displayed verdict only when it describes the same data. The example preserves a [PSI pass](https://developers.google.com/speed/docs/insights/v5/about) with missing INP. `coverage` tracks completeness independently of threshold failures. Unknown sample counts remain `no-data`. Never combine observations from different sources, scopes, targets, dates, devices or sampling schemes.

```javascript
const {assess} = require('./scripts/browser.cjs');
const cohort = {source:'crux', scope:'url', target:'category', formFactor:'phone',
  start:'2026-11-01', end:'2026-11-28'};
const result = assess([
  {...cohort, metric:'lcpMs', value:2500},
  {...cohort, metric:'cls', value:0.1}
], 'pass');
```

Use `crux` or `rum` for source, `url`, `origin` or `route` for scope, and `phone`, `tablet`, `desktop` or `all` for form factor. Set `sampling` to a stable scheme alias and `samples` to a known positive count for each metric when available. Keep lab observations separate.

## Pilot journeys

1. **Laravel.** Use synthetic records to test a guest, a user without permission and an authorized user. Compare the actual response headers with middleware settings. Open a campaign, filter using the keyboard, trigger a validation error, then open and close the dialog. Repeat with Axe and check focus, announcements and layout shifts. Public SEO does not apply to private pages.
2. **WordPress.** Follow the category link to page 2 and back. Check the destination, canonical URL, post sitemaps and exclusion of drafts. Determine whether the theme or a plugin owns each JSON-LD entity. Fix duplicates, clear the test cache and repeat. Keep content strategy and Search Console changes in a separate SEO workflow.

For each finding, record the revision, context, reproduction steps, redacted evidence, impact, change and retest result. Identify anything you could not verify, including screen reader behavior or field measurements.
