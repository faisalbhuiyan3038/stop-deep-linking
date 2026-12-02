> Source: https://developer.chrome.com/docs/android/intents

Android Intents with Chrome | Web on Android | Chrome for Developers
Skip to main content
developer.chrome.com uses cookies from Google to deliver and enhance the quality of its services and to analyze traffic. Learn more
OK, got it
Docs
Build with Chrome
Learn how Chrome works, participate in origin trials, and build with Chrome everywhere.
Web Platform
Isolated Web Apps (IWA)
Capabilities
Automation and testing
ChromeDriver
Extensions
Chrome Web Store
Chromium
Web on Android
Origin trials
Release notes
Productivity
Create the best experience for your users with the web's best tools.
DevTools
Lighthouse
Chrome UX Report
Accessibility
Modern Web Guidance
Get things done quicker and neater, with our ready-made libraries.
Workbox
Puppeteer
Experience
Design a beautiful and performant web with Chrome.
AI
Performance
CSS and UI
Identity
Payments
Privacy and security
Ads
Resources
More from Chrome and Google.
All documentation
Baseline open_in_new
web.dev open_in_new
PageSpeed Insights audit open_in_new
Case studies Blog New in Chrome More /
[x] light Light theme [-] dark Dark theme [-] device Device default
Language
English
Deutsch
Español – América Latina
Français
Indonesia
Italiano
Nederlands
Polski
Português – Brasil
Tiếng Việt
Türkçe
Русский
עברית
العربيّة
فارسی
हिंदी
বাংলা
ภาษาไทย
中文 – 简体
中文 – 繁體
日本語
한국어
Sign in
Docs
Web on Android
Web on Android Custom Tabs Trusted Web Activity Android Intents Googlebook More
Docs
More
Web on Android
Custom Tabs
Trusted Web Activity
Android Intents
Googlebook
Case studies
Blog
New in Chrome
Build with Chrome
Web Platform
Isolated Web Apps (IWA)
Capabilities
Automation and testing
ChromeDriver
Extensions
Chrome Web Store
Chromium
Web on Android
Origin trials
Release notes
Productivity
DevTools
Lighthouse
Chrome UX Report
Accessibility
Modern Web Guidance
Workbox
Puppeteer
Experience
AI
Performance
CSS and UI
Identity
Payments
Privacy and security
Ads
Resources
All documentation
Baseline open_in_new
web.dev open_in_new
PageSpeed Insights audit open_in_new
On this page
Examples
Considerations
Home
Docs
Web on Android
Android Intents
Was this helpful?
Android Intents with Chrome Stay organized with collections Save and categorize content based on your preferences. Dismiss Got it
On this page
Examples
Considerations
You can launch apps directly from a web page on an Android device with an Android Intent. You can implement a user gesture to launch the app with a custom scheme or use the intent: syntax.
Construct an intent anchor and embed it within a page, so the user can choose to launch the app. This allows flexibility for how and when apps are launch, which means you can pass information to the app with Intent Extras.
The basic syntax for an intent-based URI is as follows:
```
intent:  
   HOST/URI-path // Optional host  
   #Intent;  
      package=\[string\];  
      action=\[string\];  
      category=\[string\];  
      component=\[string\];  
      scheme=\[string\];  
   end;
```
Refer to the Android source code for parsing details.
When an intent isn't resolved or an external application doesn't launch, the user can be redirected to the fallback URL. You can specify a fallback URL with an Intent Extra:
```
S.browser_fallback_url=[encoded_full_url]
```
Use S.<name> define Intent Extras. This particular extra is backwards-compatible. Chrome removes browser_fallback_url so the target app doesn't see this value.
Chrome won't launch an external application in the following cases:
The intent cannot be resolved. In other words, no app can handle the intent.
A JavaScript timer tried to open an application without a user gesture.
Examples
Here's an intent that launches the Zxing barcode scanner app:
```
intent:  
   //scan/  
   #Intent;  
      package=com.google.zxing.client.android;  
      scheme=zxing;  
   end;
```
To launch the Zxing barcode scanner app, encode your href on the anchor:
```
  <a href="intent://scan/#Intent;scheme=zxing;package=com.google.zxing.client.android;end">
    Take a QR code
  </a>
```
See the Android Zxing Manifest, which defines the package and the host.
When a fallback URL is specified, the full URL looks as follows:
```
   <a href="intent://scan/#Intent;scheme=zxing;package=com.google.zxing.client.android;S.browser_fallback_url=http%3A%2F%2Fzxing.org;end">
    Take a QR code
  </a>
```
Now the URL sends users to zxing.org if the app cannot be found, the link is triggered by JavaScript without user gesture, or other cases where we don't launch an external application.
Considerations
If you invoke an Android Activity with an Intent that contains Extras, you can include these details, too.
Only activities with the category filter, android.intent.category.BROWSABLE can be invoked using this method, as it indicates that the application is safe to open from the Browser.
Chrome won't launch an external app for a given Intent URI if:
The Intent URI is redirected from a typed in URL;
The Intent URI is initiated without user gesture.
Was this helpful?
Except as otherwise noted, the content of this page is licensed under the Creative Commons Attribution 4.0 License, and code samples are licensed under the Apache 2.0 License. For details, see the Google Developers Site Policies. Java is a registered trademark of Oracle and/or its affiliates.
Last updated 2023-12-12 UTC.
Contribute
File a bug
See open issues
Related content
Chromium updates
Case studies
Archive
Podcasts & shows
Follow
@ChromiumDev on X
YouTube
Chrome for Developers on LinkedIn
RSS
Terms
Privacy
Manage cookies
Language
English
Deutsch
Español – América Latina
Français
Indonesia
Italiano
Nederlands
Polski
Português – Brasil
Tiếng Việt
Türkçe
Русский
עברית
العربيّة
فارسی
हिंदी
বাংলা
ภาษาไทย
中文 – 简体
中文 – 繁體
日本語
한국어