# Chrome Web Store: Privacy tab

Copy each block into the field of the same name in the Developer Dashboard → *Privacy* tab.

---

## Single purpose description

> Open in App? asks before a website opens an app. When a page, a link or a redirect tries to leave the browser for an app (intent://, market://, fb:// and other app links, or https links that an Android app claims, such as YouTube or Instagram links), the extension pauses it and shows an "Open in app?" prompt with Open / Stay in browser, like the built-in option in Firefox and Edge for Android. Everything the extension does serves this one purpose.

---

## Permission justifications

### storage

> Saves the user's settings (on/off, Ask/Block mode), the choices they ask it to remember ("always open YouTube in the app", "always allow this site"), the list of apps found not to be installed, and a local cache of which websites have an Android app (so each site is checked at most once a day). All of it stays in chrome.storage on the device.

### declarativeNetRequest

> Some links reach an app through a server redirect (for example a link shortener answering "302 Location: market://…" or "Location: https://youtube.com/…"). Android chooses the app as soon as that redirect arrives, before any page script can react, so the extension uses declarativeNetRequest rules on the redirect response to show its prompt page instead. When the user continues in the browser, a one-time rule re-sends the Referer header the original redirect would have carried, for that tab and page only, so sign-in and verification links keep working. It also adds a frame-src Content-Security-Policy to pages so hidden iframes cannot launch app schemes. The rules never read or change page content.

### webRequest

> Used only to observe (not block or modify) main-frame redirects: the Location header, so the prompt can tell the user which app or site the redirect was going to and offer "Open" for it, and the Referer the original request sent, so continuing in the browser carries the same referrer. Nothing is recorded beyond the most recent redirect per tab, kept in memory/session storage only and never sent anywhere.

### favicon

> Shows the destination site's icon in the "Open in app?" prompt so the user can recognise the app at a glance. Icons come from the browser's own favicon cache.

### Host permission (<all_urls>)

> Any website can try to open an app, so the extension's content script must run on every page to catch those attempts (links, scripts, forms, iframes, popups) before they leave the browser, and its redirect rules must apply to every site. To know whether a link would open an app, the extension fetches that site's public /.well-known/assetlinks.json file (the same file Android uses to verify App Links), without cookies. No page content, browsing history or personal data is read, stored or sent anywhere.

---

## Remote code

**Select:** No, I am not using remote code.

> All JavaScript is included in the extension package. The only thing fetched from the network is a website's public assetlinks.json file, which is parsed as JSON data and never executed.

---

## Data usage

**What user data do you plan to collect from users now or in the future?** Leave every box **unchecked**:

- [ ] Personally identifiable information
- [ ] Health information
- [ ] Financial and payment information
- [ ] Authentication information
- [ ] Personal communications
- [ ] Location
- [ ] Web history
- [ ] User activity
- [ ] Website content

(The extension sees which link a page is trying to open only in order to show the prompt, on the device. It is not collected, stored remotely or transmitted to the developer or anyone else.)

**Certifications.** Tick all three:

- [x] I do not sell or transfer user data to third parties, outside of the approved use cases
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes

---

## Privacy policy URL

The dashboard requires a URL. Use the GitHub page of the policy below, e.g.
`https://github.com/faisalbhuiyan3038/stop-deep-linking/blob/main/store/PRIVACY-POLICY.md`
(after this folder is merged to `main`), or paste the same text on any page you host.
