# Accessibility Code Patterns

Practical, copy-paste-ready patterns for common accessibility requirements. Each pattern is self-contained and linked from the main [SKILL.md](../SKILL.md).

---

## Modal focus trap

Use native modality to keep background controls inert. Choose initial focus deliberately. For long content or an empty dialog use a heading with `tabindex="-1"`. Keep a working close control in production.

```html
<button id="open" type="button">Edit details</button>
<dialog id="edit" aria-labelledby="heading">
  <h2 id="heading" tabindex="-1">Edit details</h2>
  <button type="button" disabled>Save</button>
  <button id="cancel" type="button">Cancel</button>
  <button id="finish" type="button">Done</button>
</dialog>
<script>
const openerButton = document.querySelector('#open');
const dialog = document.querySelector('#edit');
openerButton.addEventListener('click', () => {
  dialog.showModal();
  (dialog.querySelector('button:enabled') || dialog.querySelector('h2')).focus();
});
dialog.querySelectorAll('button').forEach(button =>
  button.addEventListener('click', () => dialog.close()));
dialog.addEventListener('close', () => openerButton.focus());
</script>
```

Check Tab and Shift+Tab with the first action disabled. Neither may activate the underlying page. Close with Escape and with the button. Check return to the opener or a logical successor if removed. See the [WAI dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

## Skip link

Allows keyboard users to bypass repetitive navigation and jump straight to main content.

```html
<body>
  <a href="#main-content" class="skip-link">Skip to main content</a>
  <header><!-- navigation --></header>
  <main id="main-content" tabindex="-1">
    <!-- main content -->
  </main>
</body>
```

```css
.skip-link {
  position: absolute;
  top: -40px;
  left: 0;
  background: #000;
  color: #fff;
  padding: 8px 16px;
  z-index: 100;
}

.skip-link:focus {
  top: 0;
}
```

---

## Error handling

Keep a persistent live region and associate each message with its input. Revalidate on each submit and also validate on the server.

```html
<form id="contact" method="post" novalidate>
  <div id="error-summary" role="alert"></div>
  <label for="email">Email</label>
  <input type="email" name="email" id="email" required autocomplete="email"
         aria-describedby="email-error">
  <p id="email-error"></p>
  <button type="submit">Continue</button>
</form>
<script>
const form = document.querySelector('#contact');
const field = form.querySelector('#email');
form.addEventListener('submit', event => {
  const valid = field.validity.valid;
  field.setAttribute('aria-invalid', String(!valid));
  form.querySelector('#email-error').textContent =
    valid ? '' : 'Enter an email such as name@example.org.';
  form.querySelector('#error-summary').textContent =
    valid ? '' : 'One field needs your attention.';
  if (!valid) {
    event.preventDefault();
    field.focus();
  }
});
</script>
```

## Form labels

Every input needs an associated label—either explicit (`for`/`id`) or implicit (wrapping `<label>`).

```html
<!-- ❌ No label association -->
<input type="email" placeholder="Email">

<!-- ✅ Explicit label -->
<label for="email">Email address</label>
<input type="email" id="email" name="email"
       autocomplete="email" required>

<!-- ✅ Implicit label -->
<label>
  Email address
  <input type="email" name="email" autocomplete="email" required>
</label>

<!-- ✅ With instructions -->
<label for="password">Password</label>
<input type="password" id="password"
       aria-describedby="password-requirements">
<p id="password-requirements">
  Must be at least 8 characters with one number.
</p>
```

---

## Dragging movements

Any action triggered by dragging must offer a single-pointer alternative (WCAG 2.5.7).

```html
<!-- ❌ Drag-only reorder -->
<ul class="sortable-list" draggable="true">
  <li>Item 1</li>
  <li>Item 2</li>
</ul>

<!-- ✅ Drag + button alternatives -->
<ul class="sortable-list">
  <li>
    <span>Item 1</span>
    <button aria-label="Move Item 1 up">↑</button>
    <button aria-label="Move Item 1 down">↓</button>
  </li>
  <li>
    <span>Item 2</span>
    <button aria-label="Move Item 2 up">↑</button>
    <button aria-label="Move Item 2 down">↓</button>
  </li>
</ul>
```

Also applies to sliders, map panning, colour pickers, and similar drag-based widgets—always provide an equivalent click/tap or keyboard path.

---

## ARIA tabs

Tabs require `role="tablist"`, `role="tab"`, and `role="tabpanel"` with proper `aria-selected`, `aria-controls`, and keyboard support.

```html
<div role="tablist" aria-label="Product information">
  <button role="tab" id="tab-1" aria-selected="true"
          aria-controls="panel-1">Description</button>
  <button role="tab" id="tab-2" aria-selected="false"
          aria-controls="panel-2" tabindex="-1">Reviews</button>
</div>
<div role="tabpanel" id="panel-1" aria-labelledby="tab-1">
  <!-- Panel content -->
</div>
<div role="tabpanel" id="panel-2" aria-labelledby="tab-2" hidden>
  <!-- Panel content -->
</div>
```

Arrow keys should move focus between tabs; the active tab receives `tabindex="0"` while inactive tabs use `tabindex="-1"`.

---

## Live regions and notifications

Use `aria-live` to announce dynamic content changes to screen readers without moving focus.

```html
<!-- Status updates (polite — waits for pause in speech) -->
<div aria-live="polite" aria-atomic="true" class="status">
  <!-- Content updates announced to screen readers -->
</div>

<!-- Urgent alerts (assertive — interrupts) -->
<div role="alert" aria-live="assertive">
  <!-- Interrupts current announcement -->
</div>
```

```javascript
function showNotification(message, type = 'polite') {
  const container = document.getElementById(`${type}-announcer`);
  container.textContent = '';
  requestAnimationFrame(() => {
    container.textContent = message;
  });
}
```

Clear the container before writing to ensure the same message triggers a new announcement.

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
