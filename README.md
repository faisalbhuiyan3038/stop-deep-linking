# Open in App?

_Ask Before Opening Apps & Block App Redirects (formerly Stop Deep Linking)._

A Manifest V3 extension for Chromium browsers on Android that **asks before a website opens an
app**, the way Firefox, Edge and Quetta do (*Open links in apps → Ask before opening*). It covers
custom schemes (`intent://`, `market://`, `fb://` …) and ordinary https links that an app opens
(youtube.com, instagram.com, play.google.com …). There is **no built-in list of sites**: the
extension finds out which sites have an app the same way Android does.

When a site tries to open an app, a bottom sheet asks:

- **Open**: open the app this time
- **Stay in browser**: load the web page instead (for an `intent://`, its `S.browser_fallback_url`)
- **Remember my choice**: per app site (youtube.com), or per site + app for custom schemes

Tapping outside the sheet (or swiping it down) cancels: you stay on the page.
Modes (toolbar popup): **Ask** (default), **Block + notify**, **Block silently**.
`mailto:`, `tel:`, `sms:` still open when *you* tap them, but you're asked if a page fires them by itself.

## How Android decides to open an app

From Chromium's `components/external_intents` (`ExternalNavigationHandler.java`, `RedirectHandler.java`)
and Android's App Links documentation:

1. **Which https links open an app.** Since Android 12, an https link opens an app without asking only
   if the link is *verified*: the site publishes `/.well-known/assetlinks.json` naming the app with
   `delegate_permission/common.handle_all_urls` (Android App Links). A wildcard host (`*.example.com`)
   is verified at the parent domain.
2. **Navigation chains.** Server redirects, and script redirects without a tap, inherit the chain of
   the navigation that started it (`isSameNavigationChain = isRedirect || (isRendererInitiated && !hasUserGesture)`).
3. A chain can open an app **without asking** only if a **tap in the page** started it, less than
   **15 s** ago. A chain the browser started (typed URL, bookmark, an extension loading the URL) never
   opens an https link in an app.
4. The app is chosen when the browser *starts* a navigation or *receives* a redirect, before any
   request to the new URL. So a rule that blocks the request to `youtube.com` is too late; only a
   rule on the redirect **response** (its `Location` header) is early enough.

## What the extension does

**Finding app sites.** Before a page navigates to another site, the extension checks that site's
`assetlinks.json` (and its parent domains, for wildcard App Links), exactly the file Android
verifies. Results are cached (7 days for "has an app", 1 day for "no app"). Lookups start when your
finger touches a link, so they are usually done by the time the tap lands. A lookup that takes longer
than 1.5 s counts as "no app" so navigation never hangs.

**Navigations to sites without an app are not touched.** The page navigates by itself, with its
referrer, `target`, `rel` and history intact; there's no extra page in between. Navigations to sites
that have not been checked yet are held for the moment the lookup takes and then re-issued unchanged.

| Situation | Handling |
|---|---|
| Page navigates to a custom scheme (`location`, links, forms, `window.open`, meta refresh, iframes) | cancelled in the page (Navigation API, click/submit capture, wrapped APIs) → sheet |
| `<iframe src="app://">` in server HTML | `frame-src` CSP added to responses |
| Tap, script redirect, `window.open` or `target=_blank` to a **site with an app** | cancelled in the page → sheet |
| Link or form in a **frame** that navigates the whole page (`target=_top`) | routed through the top page → sheet |
| Server redirect `302 Location: market://…` | `declarativeNetRequest` rule on the redirect response → `ask.html` |
| Server redirect to a site with an app (`short.link → youtube.com`), any tab | response-header rule → `ask.html` |
| Server redirect to a not-yet-checked site within 15 s of a tap (in that tab, or a tab it opened) | response-header rule → `ask.html` checks the site: no app → continues at once |
| **Open** on an App Link | `intent://…;package=<app>;S.browser_fallback_url=<page>`: opens the verified app, or loads the page if the app isn't installed |
| **Open**, but the app turns out not to be installed | Android loads the fallback page; the extension notices and stops asking for that site |
| **Stay in browser** | the extension loads the page into the tab itself (a browser-started chain, so no app can open) |

**A caught redirect continues like the real one.** When `ask.html` goes on to the redirect's target
(no app, or **Stay in browser**), the request carries what the browser's own redirect would have
carried: the original request's `Referer` (re-sent for that tab and URL only, via a one-shot
session rule) and the original link's `#fragment` when the `Location` has none. Cookies the redirect
sets are kept by the browser. Sign-in and verification links (`…/magic-link#token`) rely on these.

Click trackers (`google.com/url?q=`, `l.facebook.com`, link shorteners …) need no special handling:
their redirect is checked like any other hop.

Repeated attempts are quiet: once you said no, the same page can't ask again for the same link
(intent spam loops included). Attempts are counted on the toolbar badge and listed in the popup.

### Settings (toolbar popup)

- **Remembered choices**, **Apps you don't have** (found automatically, removable), **Sites allowed to open apps**
- **Always ask for these sites**: for apps you set to open "supported links" in Android settings, which
  the site itself doesn't announce
- **Never ask for these sites**
- **Sites found to have an app**, with their app package names; "Check all sites again" clears the cache

### Limits

An extension can't ask Android which apps are installed. So:

- A site with a verified app asks once even if you don't have that app. Tap **Open**: you land on the
  page anyway, and the extension remembers the app isn't installed. Or tick **Remember my choice**.
- An app you made the default for a site's links by hand (not verified by the site) isn't detected.
  Add the site under *Always ask for these sites*.
- Sites shared by many apps that each claim a few paths: `google.*` counts as an app site only for `/maps`.
- `top.location = …` from a *script* in a cross-origin frame has no page-level hook. Chrome requires a tap
  for it, and server redirects it causes are still caught.
- A frame the page drives to a custom scheme (`iframe.contentWindow.location = 'app://'`) is blocked
  by the CSP, but Chrome doesn't say which app it was, so there is no prompt for it.
- Redirects produced inside a site's own Service Worker are invisible to extensions.
- After a caught redirect, the next page sees a browser-started request: `Sec-Fetch-Site: none` and an
  empty `document.referrer` (the `Referer` header itself is kept). Extensions can't set these.

## Install

**Desktop (Chrome / Edge / Vivaldi / Brave …):** `chrome://extensions` → Developer mode → *Load unpacked* → pick the `extension/` folder.

**Android (Edge, Kiwi-style browsers, Lemur, Yandex …):** `npm run pack`, copy `dist/open-in-app.zip`
to the phone, then load it from the browser's extensions page (developer mode on).
Don't zip with Windows PowerShell's `Compress-Archive`: it stores paths as `src\guard.js`, which
Android extracts as one file name, so the extension fails to load.

Response-header rules need Chromium 128+. On older versions, pages keep every link to another site in
the browser instead (no redirect can open an app unasked), and still ask for sites with an app.

## Development

`extension/src/common.js` is shared by every part of the extension. Chrome injects a content-script
file only once per frame, so the page-world script gets a generated copy, `src/common.main.js`:
run `npm run sync` after editing `common.js` (tests and `npm run pack` check it).

## Tests

Desktop Chromium can't open Android apps. The tests record every navigation the browser really makes
(Chrome DevTools Protocol: who started it, user gesture, redirects) and run them through
`test/lib/android-model.mjs`, a model of the Android rules above, to see what a phone would do.
Every case starts by **tapping a link**, the way you arrive from search results. The local test
sites publish `assetlinks.json` like real ones (`app.test`, `other-app.test`, `*.wild.test`), or don't
(`web.test`), or answer too slowly (`slow.test`).

```
npm install                      # Playwright's Chromium (branded Chrome ignores --load-extension)
npx playwright install chromium  # or set CHROMIUM_PATH to a Chromium build
npm test                         # 73 cases with the extension: no app may open unasked, the right prompt must show
npm run test:baseline            # same cases without it: proves each one really opens an app on Android
node test/run.mjs --only=applink -v          # some cases, with the navigation trace
node test/run.mjs --browser=edge             # or vivaldi, or a path to any Chromium exe
node test/real-sites.mjs [--baseline]        # vipshort, Play Store, YouTube, Reddit, Instagram … (needs internet)
```
