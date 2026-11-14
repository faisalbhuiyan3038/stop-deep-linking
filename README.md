# Stop Deep Linking

A Manifest V3 extension for Chromium browsers that stops websites from launching
native apps (`intent://`, `market://`, `fb://`, `snssdk1128://`, `zoomus://` …) — the
"Ask before opening apps" setting that Firefox, Edge and Quetta have, for browsers
that lack it.

When a site tries to open an app you get a prompt instead:

- **Open app**: do it this once
- **Open in browser**: go to the web fallback (`S.browser_fallback_url`, or the https URL inside an `intent://`)
- **Always allow here**: add the site to the allow-list

Modes (in the toolbar popup): **Ask** (default), **Block + notify** (notice disappears after 6 s), **Block silently**.
`mailto:`, `tel:`, `sms:` still work when *you* tap them, but are blocked when a page fires them by itself.

## What it catches

| Technique | How it's stopped |
|---|---|
| `location.href/assign/replace`, `top.location`, meta refresh, form submit, JS click handlers | Navigation API `navigate` event (cancelled) |
| `<a href="app://">` taps, `target=_blank`, `a.click()` | capture-phase click handler |
| `window.open('app://')` | wrapped `window.open` |
| hidden iframes (`src=`, `setAttribute`, `innerHTML`, `appendChild`, `document.write`) | hooks scrub the iframe **before** insertion |
| `<iframe src="app://">` in the server HTML | `frame-src` CSP added to responses (an extra CSP can only tighten a page's policy) |
| HTTP `302 Location: market://…` (common in ad/tracker links) | declarativeNetRequest `responseHeaders` rule → `blocked.html` |
| cross-origin iframes doing any of the above | content scripts run in all frames; the prompt shows in the top page |

## Install

**Desktop (Chrome / Edge / Vivaldi / Brave …):** `chrome://extensions` → Developer mode → *Load unpacked* → pick the `extension/` folder.

**Android (Vivaldi, Edge, Lemur, Yandex …):** build the zip with `npm run pack`, copy `dist/stop-deep-linking.zip`
to the phone, then load it from the browser's extensions page (developer mode on).
Don't zip with Windows PowerShell's `Compress-Archive`: it stores paths as `src\guard.js`, which
Android extracts as one file name, so the extension fails to load.

## https App Links (Google result → YouTube app)

A plain `https://www.youtube.com/...` link opens the YouTube app because Android hands
*page-started, tap-driven* navigations to apps that claim the domain. With
**Keep web links in the browser** on (default), the extension cancels the page's
navigation and has the browser load the URL itself (`chrome.tabs.update` / `tabs.create`),
which Android treats like a typed URL. Click trackers (`google.com/url?q=`, `bing.com/ck/a`,
`l.facebook.com`, DuckDuckGo, Reddit, LinkedIn, YouTube redirects) are unwrapped first.
Same-origin links, POST forms, downloads and in-page navigation are left alone.

If apps still open on your phone, open **popup → Test page** and tap each method with an
installed app's link. Then pick the method that stays in the browser in **popup → Method**.

Other limits:
- Redirect blocking needs Chromium 128 or newer (it uses `responseHeaders` rule conditions). On older versions, the JavaScript-level blocking still works.

## Tests (run in real browsers)

```
npm install
npx playwright install chromium
npm test                                   # Playwright Chromium, phone emulation
node test/run.mjs --browsers=chromium,edge # add --baseline to run WITHOUT the extension
node test/cdp-run.mjs                      # Vivaldi (raw CDP driver); --exe=... for any Chromium
node test/real-sites.mjs [--baseline]      # YouTube, Threads, Google Maps, Facebook, Spotify, ...
node test/search-results.mjs [--baseline]  # tap real DuckDuckGo results, check who loaded them
```

A launch attempt is detected when the browser emits a network request for a non-web scheme.
The `--baseline` runs prove every case really launches an app without the extension.
