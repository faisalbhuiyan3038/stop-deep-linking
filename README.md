# Stop Deep Linking

A Manifest V3 extension for Chromium browsers on Android that **asks before a website opens
an app**, like Firefox's *Open links in apps → Ask before opening*. It covers custom schemes
(`intent://`, `market://`, `fb://` …) and ordinary https links that an app claims
(youtube.com, play.google.com, instagram.com …).

When a site tries to open an app you get a prompt:

- **Open app**: open it this time
- **Stay in browser**: load the web version (an intent's `S.browser_fallback_url`, or the https link itself)
- **Remember**: for app sites, remember the choice for that site; for custom schemes, always allow the current site

Modes (toolbar popup): **Ask** (default), **Block + notify**, **Block silently**.
`mailto:`, `tel:`, `sms:` still open when *you* tap them, but you're asked if a page fires them by itself.

## How Android decides to open an app (and why the old version leaked)

From Chromium's `components/external_intents` (`ExternalNavigationHandler.java`, `RedirectHandler.java`):

1. Navigations form a **chain**. Server redirects, and script redirects without a tap, inherit the
   chain of the navigation that started it (`isSameNavigationChain = isRedirect || (isRendererInitiated && !hasUserGesture)`).
2. A chain can open an app **without asking** only if a **tap in the page** started it, less than **15 s** ago.
   A chain started by the browser (typed URL, bookmark, an extension loading the URL) never opens an
   https link in an app, and for custom schemes the browser shows its own prompt.
3. The app is chosen when the browser *starts* a navigation or *receives* a redirect, before any
   request to the new URL. So an extension rule that blocks the request to `youtube.com` is too
   late; only a rule on the redirect **response** (its `Location` header) is early enough.

That is why, for example, a tap on Google's Play Store result opened the Play Store while the old prompt
showed, and why `link.vipshort.in` links (tap → `intent://…;package=…;S.browser_fallback_url=play.google.com…`)
went straight to an app.

## What the extension does

| Situation | Handling |
|---|---|
| Page navigates to a custom scheme (`location`, links, forms, `window.open`, meta refresh, iframes) | cancelled in the page (Navigation API, click/submit capture, wrapped APIs) → prompt |
| `<iframe src="app://">` in server HTML | `frame-src` CSP appended to responses |
| Page navigates to **another site**, tapped or scripted | cancelled in the page; app site → prompt, any other site → loaded via the extension's `go.html` (a browser-started chain, so it stays in the browser) |
| Server redirect `302 Location: market://…` | `declarativeNetRequest` rule on the response header → `ask.html` |
| Server redirect to an app site (`site.com/out → 302 → youtube.com`) | response-header rule → `ask.html` |
| Server redirect to *any* site within 15 s of a tap in that tab | response-header rule for watched tabs → `ask.html` (unknown sites are loaded via `go.html`) |
| Bounced link that redirects onto an app site (shortener → youtube.com) | prompt on arrival; **Open app** uses `intent://…;scheme=https` |

Click trackers (`google.*/url?q=`, Bing, Facebook, YouTube, Reddit, LinkedIn, DuckDuckGo) are unwrapped first.
Same-origin links, POST forms, downloads and in-page navigation are left to the page.

The list of app sites is editable in the popup. Sites not on it never open an app, but you won't be asked about them either.

## Install

**Desktop (Chrome / Edge / Vivaldi / Brave …):** `chrome://extensions` → Developer mode → *Load unpacked* → pick the `extension/` folder.

**Android (Edge, Kiwi-style browsers, Lemur, Yandex, Quetta …):** `npm run pack`, copy `dist/stop-deep-linking.zip`
to the phone, then load it from the browser's extensions page (developer mode on).
Don't zip with Windows PowerShell's `Compress-Archive`: it stores paths as `src\guard.js`, which
Android extracts as one file name, so the extension fails to load.

Response-header rules need Chromium 128+; on older versions the in-page protection still works.

## Tests

Desktop Chromium can't open Android apps. The tests record every navigation the browser really makes
(Chrome DevTools Protocol: who started it, user gesture, redirects) and run them through
`test/lib/android-model.mjs`, a model of the Android rules above, to see what a phone would do.
Every case starts by **tapping a link**, the way you arrive from search results.

```
npm install                      # Playwright's Chromium (branded Chrome ignores --load-extension)
npx playwright install chromium
npm test                         # 57 cases with the extension: no app may open unasked, the right prompt must show
npm run test:baseline            # same cases without it: proves each one really opens an app on Android
node test/run.mjs --only=applink -v          # some cases, with the navigation trace
node test/run.mjs --browser=edge             # or vivaldi, or a path to any Chromium exe
node test/real-sites.mjs [--baseline]        # vipshort, Play Store, YouTube, Reddit, Instagram … (needs internet)
```

The model assumes the apps for `app.test` / `other-app.test` (local test sites), the default app-site
list (real-site test) and every custom scheme are installed.
