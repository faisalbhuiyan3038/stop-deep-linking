# Privacy Policy: Stop Deep Linking

_Last updated: December 2026_

Stop Deep Linking is a browser extension that asks before a website opens an app.

**What it stores.** Your settings, the choices you ask it to remember, a list of apps found not to be installed, and a cache of which websites have an Android app. This is stored only on your device (chrome.storage) and is removed when you uninstall the extension.

**What it sends.** Nothing to the developer or any third party. There are no analytics, ads or tracking. To find out whether a link would open an app, the extension requests that website's public file `/.well-known/assetlinks.json` directly from the website, without cookies. This is the same file Android checks.

**What it reads.** It watches for pages, links and redirects that try to open an app so it can ask you first. It does not read, collect or store page content, form data, passwords or browsing history.

**Contact.** Questions: open an issue at https://github.com/faisalbhuiyan3038/stop-deep-linking/issues
