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

Keep a persistent live region and associate each message with its input. Revalidate on each submit and also validate on the server. Clear resolved messages when the user corrects a field so an unrelated dialog cannot replay a stale alert when it closes.

```html
<form id="contact" method="post" novalidate>
  <div id="error-summary" role="alert"></div>
  <label for="email">Email</label>
  <input type="email" name="email" id="email" required autocomplete="email"
         aria-describedby="email-error">
  <p id="email-error"></p>
  <label for="name">Name</label>
  <input id="name" name="name" required autocomplete="name" aria-describedby="name-error">
  <p id="name-error"></p>
  <button type="submit">Continue</button>
</form>
<script>
const form = document.querySelector('#contact');
const fields = [...form.querySelectorAll('input[required]')];
const summary = form.querySelector('#error-summary');
function describeErrors(invalid) {
  const labels = invalid.map(field => field.labels[0].textContent);
  summary.textContent = labels.length ? 'Check ' + labels.join(', ') + '.' : '';
}
form.addEventListener('input', ({target}) => {
  if (!fields.includes(target) || target.getAttribute('aria-invalid') !== 'true') return;
  if (!target.validity.valid) return;
  target.setAttribute('aria-invalid', 'false');
  document.getElementById(target.id + '-error').textContent = '';
  describeErrors(fields.filter(field => field.getAttribute('aria-invalid') === 'true'));
});
form.addEventListener('submit', event => {
  const invalid = fields.filter(field => {
    const bad = !field.validity.valid;
    field.setAttribute('aria-invalid', String(bad));
    const message = field.type === 'email' ? 'Enter an email such as name@example.org.' : 'Enter a name.';
    document.getElementById(field.id + '-error').textContent = bad ? message : '';
    return bad;
  });
  describeErrors(invalid);
  if (invalid.length) {
    event.preventDefault();
    invalid[0].focus();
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

See [keyboard tabs and live updates](INTERACTION.md) for additional patterns. Verify [error identification](https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html) and focus in the complete form.
