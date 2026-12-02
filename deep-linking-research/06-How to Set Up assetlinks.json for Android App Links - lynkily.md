> Source: https://lynkily.com/blog/assetlinks-json-android-app-links/

How to Set Up assetlinks.json for Android App Links
🖤 Black Friday — 30% off every paid plan — use code BLACKFRIDAY30 at checkout · ends Dec 2 → ×
lynkily
Products
Products URL ShortenerShort, branded links that build trust and get more clicks. QR Code GeneratorDynamic, designer QR codes you can track and re-point. Link-in-bio PagesOne beautiful page for all your links. AnalyticsGenuine click & scan insights, not vanity numbers. Deep LinksOpen your app, not the web
Features Branded LinksPut your own domain on every short link. UTM CampaignsBuild trackable campaign links in seconds. Deep LinksOpen the app, not just the website.
Solutions
By industry
RetailConnect in-store and online shopping journeys. E-commerceDrive more traffic to your storefront and track every sale source. HospitalityDelight guests with instant, scannable access to everything. Restaurants & CafésMenus, ordering and reviews — one scan away. HealthcareShare trusted information and intake forms securely. EducationShare resources with students in one tap. Media & EntertainmentGrow your audience across every channel. Real EstateTurn signage into qualified leads. EventsFrom badges to booths, make every touchpoint scannable. Financial ServicesShare trusted links your customers can rely on.
All industries →
Docs Pricing Login Get Started
← Blog
How to Set Up assetlinks.json for Android App Links
Assetlinks.Json September 26, 2026
Verified Android App Links let an https link open your app directly instead of the browser. Android verifies the association with a Digital Asset Links file called assetlinks.json on your domain. Here's the exact setup — and an easier path.
The assetlinks.json format
```
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.yourcompany.app",
    "sha256_cert_fingerprints": ["AB:CD:EF:…"]
  }
}]
```
The sha256_cert_fingerprints is your app's signing certificate fingerprint. Get it from keytool -list -v -keystore your.keystore , or from Google Play Console → App integrity (if you use Play App Signing, use the fingerprint Google shows there).
Host it + add the intent filter
Serve it at https://yourdomain.com/.well-known/assetlinks.json over HTTPS as application/json.
Add an autoVerify intent filter to your launch Activity in AndroidManifest.xml :
```
<intent-filter android:autoVerify="true">
  <action android:name="android.intent.action.VIEW" />
  <category android:name="android.intent.category.DEFAULT" />
  <category android:name="android.intent.category.BROWSABLE" />
  <data android:scheme="https" android:host="yourdomain.com" />
</intent-filter>
```
Test it
Use Google's Statement List Tester / the Digital Asset Links API to confirm the file is valid.
Reinstall the app so Android re-runs verification, then tap an https link to your host.
The easier way
Getting the fingerprint, hosting the file and keeping the intent filter correct is where the time goes. lynkily Deep Links hosts your assetlinks.json for you — add your package name and SHA-256 once, connect a domain, and lynkily serves it with the right headers, along with app → store → web routing and deep-link analytics. It hosts your iOS apple-app-site-association the same way.
Background: Universal Links vs App Links and how to create a deep link.
Let lynkily host your App Links — free →
Tools and docs for this topic
Deep Links for apps
Try lynkily free
Shorten links, generate QR codes, and build your link-in-bio page — no signup required.
Shorten a link Build my bio page
Related articles
Apple-App-Site-Association
How to Host apple-app-site-association (AASA) for Universal Links
React Native Deep Linking
React Native Deep Linking: The Complete Guide (iOS & Android, 2026)
Universal Links Vs App Links
Universal Links vs App Links vs URL Schemes: The Difference
lynkily
Create short links, QR codes, and link-in-bio cards — track every click and scan.   
Products
URL Shortener
QR Code Generator
Link-in-bio Pages
Deep Links
Analytics
Features
Branded Links
UTM Campaigns
Click Analytics
Analytics docs
Pricing
Deep Links
Deep Links for apps
Deep Links pricing
vs Branch
vs AppsFlyer
vs Adjust
vs Linkrunner
Email & SMS deep links
Deep Link API
Solutions
Retail
E-commerce
Hospitality
Healthcare
All industries →
Resources
Documentation
API
Blog
Free tools
QR code that never expires
Dynamic QR code generator
Compare: Bitly, Linktree
UTM builder
PDF QR code generator
Deep link comparisons
FAQ
Company
Partner program
Contact
Terms
Privacy
© 2026 lynkily.com. All rights reserved.