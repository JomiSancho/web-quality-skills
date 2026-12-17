# Browser implementation examples

Use [feature detection](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Testing/Feature_detection) with the project's browser support list. Treat each alternative as a separate snippet.

## Feature detection

```javascript
// ❌ Browser detection (brittle)
if (navigator.userAgent.includes('Chrome')) {
  // Chrome-specific code
}

// ✅ Feature detection
if ('IntersectionObserver' in window) {
  // Use IntersectionObserver
} else {
  // Fallback
}
```

```css
@supports (display: grid) {
  .container {
    display: grid;
  }
}

@supports not (display: grid) {
  .container {
    display: flex;
  }
}
```

## Deprecated APIs

```javascript
// ❌ document.write (blocks parsing)
document.write('<script src="..."></script>');

// ✅ Dynamic script loading
const script = document.createElement('script');
script.src = '...';
document.head.appendChild(script);

// ❌ Synchronous XHR (blocks main thread)
const xhr = new XMLHttpRequest();
xhr.open('GET', url, false); // false = synchronous

// ✅ Async fetch
const response = await fetch(url);

// ❌ Application Cache (deprecated)
// Remove the obsolete manifest attribute from the html element.

// ✅ Service Workers
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js');
}
```

## Loading

An early synchronous script delays parsing. CSS imports can delay discovery. Keep required stylesheets in the head.

```html
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/other-styles.css">
<script defer src="/heavy-library.js"></script>
```

## Cleanup

Keep a reference to the original handler, or use an [abort signal](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener) for a group of listeners.

```javascript
function mount(handler) {
  window.addEventListener('resize', handler);
  return () => window.removeEventListener('resize', handler);
}
```

```javascript
function mount(handler) {
  const controller = new AbortController();
  window.addEventListener('resize', handler, {signal: controller.signal});
  return () => controller.abort();
}
```

## Production configuration

```javascript
// ❌ Source maps exposed in production
// webpack.config.js
module.exports = {
  devtool: 'source-map', // Exposes source code
};
```

```javascript
// Hidden source maps (uploaded to error tracker)
module.exports = {
  devtool: 'hidden-source-map',
};
```

```javascript
// Or no source maps in production
module.exports = {
  devtool: process.env.NODE_ENV === 'production' ? false : 'source-map',
};
```

**Strip `sourcesContent` from production maps** when uploading to your error tracker. By default, bundlers embed the full original source inside the `.map` file — anyone who obtains the map (including via a misconfigured upload step) gets your unminified code. Configure your bundler to omit `sourcesContent`, or use a Sentry/Bugsnag CLI flag that does so when uploading.

Vite `build.sourcemap: 'hidden'` and Webpack hidden maps suppress the reference comment. The map files still exist. Upload privately if required, exclude them from the public artifact and check the deployment manifest.
