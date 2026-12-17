# Keyboard interaction and announcements

## ARIA tabs

This [manual activation pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) lets users explore a horizontal tab list before loading a panel. Native buttons handle Enter and Space. Arrow keys move focus. The selected tab remains the entry point when users return to the list.

```html
<div role="tablist" aria-label="Product information">
  <button type="button" role="tab" id="tab-1" aria-selected="true"
          aria-controls="panel-1">Description</button>
  <button type="button" role="tab" id="tab-2" aria-selected="false"
          aria-controls="panel-2" tabindex="-1">Reviews</button>
</div>
<div role="tabpanel" tabindex="0" id="panel-1" aria-labelledby="tab-1">Details</div>
<div role="tabpanel" tabindex="0" id="panel-2" aria-labelledby="tab-2" hidden>Reviews</div>
<style>
[role="tab"][aria-selected="true"] { border-bottom: 4px solid currentColor; }
[role="tab"]:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
</style>
<script>
const list = document.querySelector('[role=tablist]');
const tabs = [...list.querySelectorAll('[role=tab]')];
tabs.forEach((tab, index) => {
  tab.addEventListener('keydown', event => {
    const next = new Map([
      ['Home', 0], ['End', tabs.length - 1],
      ['ArrowLeft', (index + tabs.length - 1) % tabs.length],
      ['ArrowRight', (index + 1) % tabs.length]
    ]);
    if (!next.has(event.key)) return;
    event.preventDefault();
    const nextTab = tabs[next.get(event.key)];
    tab.tabIndex = -1;
    nextTab.tabIndex = 0;
    nextTab.focus();
  });
  tab.addEventListener('click', () => {
    const previous = document.activeElement;
    for (const item of tabs) {
      const selected = item === tab;
      item.tabIndex = selected ? 0 : -1;
      if (item.getAttribute('aria-selected') !== String(selected)) {
        item.setAttribute('aria-selected', String(selected));
        document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
      }
    }
    // Let the selected state settle before announcing a programmatically focused tab.
    // Never reclaim focus if the user has already moved on.
    if (previous !== tab) requestAnimationFrame(() => requestAnimationFrame(() => {
      if (document.activeElement === previous && tab.getAttribute('aria-selected') === 'true') {
        tab.focus();
      }
    }));
  });
});
list.addEventListener('focusout', event => {
  if (list.contains(event.relatedTarget)) return;
  for (const tab of tabs) tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1;
});
</script>
```

## Live regions and notifications

Render empty containers before updates. Reserve the alert role for urgent information. Avoid redundant assertive attributes on alerts.

```html
<div id="polite-announcer" role="status" aria-atomic="true"></div>
<div id="assertive-announcer" role="alert" aria-atomic="true"></div>
```

```javascript
const queues = new WeakMap();
const announcer = type => document.getElementById(
  type === 'assertive' ? 'assertive-announcer' : 'polite-announcer'
);
function clearNotification(type = 'polite') {
  const region = announcer(type);
  queues.delete(region);
  region.textContent = '';
}
function showNotification(message, type = 'polite') {
  const region = announcer(type);
  const queue = queues.get(region) || { tail: Promise.resolve() };
  queues.set(region, queue);
  queue.tail = queue.tail.then(async () => {
    if (queues.get(region) !== queue) return;
    if (region.textContent === message) {
      region.textContent = '';
      await new Promise(resolve => setTimeout(resolve, 350));
    } else {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    if (queues.get(region) !== queue) return;
    region.textContent = message;
    // Let observers see each update before a queued message replaces it.
    await new Promise(resolve => setTimeout(resolve, 100));
  });
  return queue.tail;
}
```

Call `clearNotification('assertive')` when the connection recovers. Keep unresolved errors visible. Clearing a region also cancels its pending repeats. The two queues are independent. The 350 ms empty interval improved identical repeats with VoiceOver in Safari in our test. Both intervals are examples to verify with the target readers. A resolved promise only confirms the DOM work has finished.

Try two successive saves and an urgent error. Verify focus stays on the control. DOM changes cannot prove that a [status message](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) was spoken. Record the browser, assistive technology and words actually heard, including any omissions or repeats. Leave speech as `no-data` until tested.

## Reflow and visibility

At [320 CSS pixels](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) check reading order, clipping, horizontal overflow and controls. Isolate essential two-dimensional regions such as maps in their own scrollable area. Repeat at 400% zoom from a 1280 CSS pixel viewport. Apply the [text spacing overrides](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html) below and check for lost text or functionality.

```css
* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; }
p { margin-bottom: 2em !important; }
```

Tab in both directions around sticky headers and footers. Check focused controls against overlapping content. With forced colors enabled, check the selected tab, focus outline and errors without relying on color or box shadows alone.

## Media alternatives (1.2)

```html
<!-- Video with captions -->
<video controls>
  <source src="video.mp4" type="video/mp4">
  <track kind="captions" src="captions.vtt" srclang="en" label="English" default>
  <track kind="descriptions" src="descriptions.vtt" srclang="en" label="Descriptions">
</video>

<!-- Audio with transcript -->
<audio controls>
  <source src="podcast.mp3" type="audio/mp3">
</audio>
<details>
  <summary>Transcript</summary>
  <p>Full transcript text...</p>
</details>
```

---

## Screen reader commands

Quick reference for the most common screen reader shortcuts.

| Action | VoiceOver (Mac) | NVDA (Windows) |
|--------|-----------------|----------------|
| Start/Stop | ⌘ + F5 | Ctrl + Alt + N |
| Next item | VO + → | ↓ |
| Previous item | VO + ← | ↑ |
| Activate | VO + Space | Enter |
| Headings list | VO + U, then arrows | H / Shift + H |
| Links list | VO + U | K / Shift + K |
