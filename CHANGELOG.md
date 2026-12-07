# Changelog

## 3.0.1

### Fixed
- **Sign-in and verification links broke after a caught redirect.** When the extension stopped a
  server redirect and then went on to its target (site without an app, or **Stay in browser**), the
  next page lost the original link's `#fragment` and the `Referer`. Links such as an emailed
  `…/magic-link#token` then looked invalid or "tampered with". The continuation now carries the
  fragment (inherited when the redirect's `Location` has none, as browsers do) and re-sends the
  original `Referer` for that tab and URL only.

### Known limits
- The page after a caught redirect still sees a browser-started request (`Sec-Fetch-Site: none`,
  empty `document.referrer`); extensions can't set these.

### Tests
- New cases `hop-ctx-web` and `hop-ctx-app` compare cookie, referrer and fragment with and without
  the extension.
- Test harness: resume the extension's service worker after attaching (it stayed paused on recent
  Chromium, so every case with the extension timed out).

## 3.0.0
- Renamed to "Open in App?"; app sites detected from `assetlinks.json`; native "Open in app?" prompt.
