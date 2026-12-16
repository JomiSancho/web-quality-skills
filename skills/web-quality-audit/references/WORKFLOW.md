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

The CLI opens fresh contexts at 390 × 844 and 1280 × 800 CSS pixels. These are viewport sizes. They do not simulate physical devices. The CLI blocks service workers and cross-origin HTTP requests. Check the final response and page identity before interpreting results.

For authenticated flows, delayed rendering, external dependencies or cache tests, prepare a suitable Playwright context and call `inspect(page, response, scope)` once the intended page is ready. Make sure a sign-in screen has not replaced the page under test.

- `restrictedFeatures` checks whether the effective policy denies camera, microphone and geolocation. Compare the result with the site's actual requirements.
- A repeated JSON-LD entity or a canonical URL pointing elsewhere warrants review in context.
- Axe deltas count affected nodes per rule. Retest changes manually with the same browser version, data and page state.

### Performance checks

Record traces with Chrome DevTools MCP. Run at least three equivalent navigations with the same browser, viewport, network, CPU and cache settings. Report the median and range. Use Lighthouse for the other categories. Preserve private state before reloading a page.

`field({lcpMs,inpMs,cls})` accepts precomputed p75 values for a single cohort. Record the source, period, segment and sample size when known. A local trace cannot replace missing CrUX data.

## Pilot journeys

1. **Laravel.** Use synthetic records to test a guest, a user without permission and an authorized user. Compare the actual response headers with middleware settings. Open a campaign, filter using the keyboard, trigger a validation error, then open and close the dialog. Repeat with Axe and check focus, announcements and layout shifts. Public SEO does not apply to private pages.
2. **WordPress.** Follow the category link to page 2 and back. Check the destination, canonical URL, post sitemaps and exclusion of drafts. Determine whether the theme or a plugin owns each JSON-LD entity. Fix duplicates, clear the test cache and repeat. Keep content strategy and Search Console changes in a separate SEO workflow.

For each finding, record the revision, context, reproduction steps, redacted evidence, impact, change and retest result. Identify anything you could not verify, including screen reader behavior or field measurements.
