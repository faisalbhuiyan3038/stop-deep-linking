> Source: https://www.maazzindani.com/fix/android-deep-link-intent-filter-not-opening-app/

Android Deep Link Not Opening the App: Causes, Fixes
Skip to content
Advertisement
Advertisement
Maaz Zindani
Maaz Zindani
Work Work Products I designed, built and still run in production. All projects
ProjectsSaaS platforms, mobile apps and APIs
ExperienceRoles, teams and what I owned
TechnologiesThe stack I work in, layer by layer
ProcessHow a project runs, week by week My own product TaxiDex My own multi-tenant taxi dispatch SaaS: API, dispatcher portal, driver and passenger apps, and the servers underneath. 1,000+ API routes 3,000+ automated tests Read the case
Services Services Remote engineering for teams worldwide, from the first build to a rescue. All services
Full-Stack Product DevelopmentDatabase, API, portal, apps and deploys
Technical Leadership for IT ProjectsArchitecture, reviews and a team that ships
Mobile App DevelopmentFlutter apps, from first commit to the stores
MVP Development for StartupsA first version real users can pay for
Backend and DevOpsAPIs, servers, CI and monitoring
AI IntegrationLLM features that are safe in production
App Modernization and RescueTake over, stabilise and upgrade old apps
Remote Software EngineerA senior engineer inside your team
Monthly plansWork with me month by month
Freelance, by technologyOne senior engineer for your stack
Help for ownersWhen an app, site or developer lets you down
App Cost CalculatorA cost range in two minutes
Fixes Fixes Step-by-step fixes for production errors: the check, the fix and the proof it worked. 3854 fixes and counting All fixes
Servers612 fixes
Mobile apps624 fixes
Web apps752 fixes
Databases501 fixes
Email39 fixes
Payments10 fixes
AI81 fixes
Back end1127 fixes
Security108 fixes Often read
nginx 502 Bad Gateway in front of a Node.js app
pub get fails with version solving failed after an SDK or package change
FATAL ERROR: heap out of memory during a webpack or npm build
php artisan says it could not open the input file
MySQL fails with Error writing file ... (errno 28) Build guides Search all fixes Ctrl K
Tools Tools Free calculators, converters and text tools. Most run in your browser, so what you type stays on your device. 880 free tools All free tools
PDF tools22 free tools
Image tools34 free tools
Audio and video14 free tools
Writing tools57 free tools
Developer tools101 free tools
Finance calculators70 free tools
Math and study58 free tools
Generators114 free tools
Everyday tools40 free tools
Health and fitness55 free tools
Business and sellers30 free tools
Date and time68 free tools
Home and DIY36 free tools
Social media14 free tools
Unit and size converters20 free tools
SEO and webmaster16 free tools
Fun tools38 free tools
Auto and travel15 free tools
Family, pets and kitchen61 free tools
Design and colour12 free tools
Security and privacy5 free tools Popular tools
Change Image DPI
Circle Crop
Crop Image
Flip Image
Resize Image to KB Search all tools Ctrl K
Blog
About
Start a project →
Available for new projects
Email
LinkedIn
GitHub Ctrl K Start a project → 
Search the site esc
Loading the index… ↑ ↓ move ↵ open esc close 4862 pages
Fixes Flutter and app store releases
A deep link or app link opens the browser, a chooser, or nothing instead of your app
Updated 2026-11-28
Applies to Android 12 (API 31) to Android 16, Android Gradle Plugin 8.x, adb from current platform-tools
By Maaz Zindani, Senior Software Engineer
Your error Tapping the link opens Chrome instead of the app 2 more lines it can show
Advertisement
Fix it fast
Most common cause, 1 of 4
The intent filter is missing the BROWSABLE or DEFAULT category
Complete the filter.
Fix Copy
```
<intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="https"
          android:host="www.example.com"
          android:pathPrefix="/gizmos" />
</intent-filter>
```
Did this fix it? Yes No, other causes
Full steps for this cause: check, fix, verify
Short answer
A deep link only reaches your app if the intent filter is complete and, for http or https links on Android 12 and up, the domain is verified. Test the link with adb first. Then check four things: the BROWSABLE and DEFAULT categories, the data tags, domain verification, and the assetlinks.json file.
On this page ( 9 sections)
Fix it fast
Which cause do you have?
What you see
The intent filter is missing the BROWSABLE or DEFAULT category
Several data tags in one filter match more than you meant
An http or https link is not a verified App Link (Android 12 and up)
The assetlinks.json file cannot be fetched or does not match
Stop it coming back
Sources
Which cause do you have?
Fire the link at your package from the command line. If this opens your activity, the intent filter works and the problem is how the link is sent or verified.
Run this first Copy
```
adb shell am start -W -a android.intent.action.VIEW \
  -d "https://www.example.com/gizmos/1" com.example.app
```
Then find the line you see in this list and open its fix:
1 The intent filter is missing the BROWSABLE or DEFAULT category adb with your package fails, or links tapped in a browser never offer your app
2 Several data tags in one filter match more than you meant Your app opens for links you did not plan for, or another host or scheme combination is wrongly accepted
3 An http or https link is not a verified App Link (Android 12 and up) The link opens in the default browser, although the same filter worked before Android 12
4 The assetlinks.json file cannot be fetched or does not match get-app-links shows legacy_failure, none, or an error code for a host
Advertisement
What does the error look like?
Tapping the link opens Chrome instead of the app
The disambiguation dialog shows other apps, or nothing happens
Domain verification state: legacy_failure
Cause 1 of 4
The intent filter is missing the BROWSABLE or DEFAULT category
You see adb with your package fails, or links tapped in a browser never offer your app
Check
Open the activity in the manifest. The filter needs the VIEW action plus both categories. Without BROWSABLE a browser link cannot resolve to the app. Without DEFAULT the activity starts only when the intent names the component.
Check Copy
```
grep -n -B3 -A12 "intent-filter" app/src/main/AndroidManifest.xml
```
Fix
Complete the filter. The scheme is the minimum data attribute.
Fix Copy
```
<intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="https"
          android:host="www.example.com"
          android:pathPrefix="/gizmos" />
</intent-filter>
```
Verify
Reinstall and repeat the adb command from the first step.
Verify Copy
```
./gradlew installDebug
```
Confirmed by developer.android.com
Did this fix it? Yes No, next cause
Advertisement
Cause 2 of 4
Several data tags in one filter match more than you meant
You see Your app opens for links you did not plan for, or another host or scheme combination is wrongly accepted
Check
Data tags in one filter are merged, so two data tags with different schemes and hosts allow every combination of them.
Check Copy
```
grep -n "<data" app/src/main/AndroidManifest.xml
```
Fix
Use one intent filter per unique scheme and host pair.
Fix Copy
```
<intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="example" android:host="gizmos" />
</intent-filter>
```
Verify
Run the adb command for each URL you expect to work, and one you expect to be refused.
Verify Copy
```
adb shell am start -W -a android.intent.action.VIEW -d "example://gizmos" com.example.app
```
Confirmed by developer.android.com
Did this fix it? Yes No, next cause
Advertisement
Cause 3 of 4
An http or https link is not a verified App Link (Android 12 and up)
You see The link opens in the default browser, although the same filter worked before Android 12
Check
Since Android 12 a generic web intent reaches your app only if your app is approved for that domain. Print the verification state for your package.
Check Copy
```
adb shell pm get-app-links com.example.app
```
Fix
Add android:autoVerify="true" to the filter and publish a valid Digital Asset Links file for every host in it. Then re-run verification.
Fix Copy
```
<intent-filter android:autoVerify="true">
    ...
</intent-filter>

adb shell pm set-app-links --package com.example.app 0 all
adb shell pm verify-app-links --re-verify com.example.app
```
Verify
Wait a few minutes, then read the state again. The host must show verified.
Verify Copy
```
adb shell pm get-app-links com.example.app
```
Confirmed by developer.android.com
Did this fix it? Yes No, next cause
Advertisement
Cause 4 of 4
The assetlinks.json file cannot be fetched or does not match
You see get-app-links shows legacy_failure, none, or an error code for a host
Check
Android requests the file from the exact host in your filter. Fetch it yourself and compare it with your app.
Check Copy
```
curl -i https://www.example.com/.well-known/assetlinks.json
```
Fix
Serve the file at https://HOST/.well-known/assetlinks.json for every host in your filters, then reinstall the app so verification runs again. On Android 15 and up the system re-verifies in the background and changes can take up to seven days to reach devices.
Fix Copy
```
adb uninstall com.example.app
./gradlew installDebug
```
Verify
Read the verification state after a few minutes.
Verify Copy
```
adb shell pm get-app-links com.example.app
```
Confirmed by developer.android.com
Did this fix it? Yes No
How do I stop it coming back?
Test every link type with adb before you test it from a browser or a chat app.
Keep one intent filter per scheme and host so nothing is accepted by accident.
Check get-app-links in your release checklist, on a device that runs Android 12 or newer.
Do not rely on a custom scheme alone for links on your own domain. Verified App Links are the supported route.
Sources
Android: Create deep links to app content
Android: Verify Android App Links
Advertisement
Which stack is behind this page?
Android
Projects of mine on the same stack: QistLock, Nuclear Home Video.
Related fixes
Manifest merger failed because a component with an intent filter has no android:exported INSTALL_FAILED_VERIFICATION_FAILURE (older Android Studio versions)
Flutter Deep Link Not Working on Cold Start A deep link plugin never receives the first link
Manifest Merger Failed with Multiple Errors Manifest merger failed with multiple errors, see logs
Flutter url_launcher does nothing or canLaunchUrl returns false Exception: Could not launch https://example.com
A Google Play internal app sharing link does not install the app Internal app sharing link opens the Play Store but there is no Install button
READ/WRITE_EXTERNAL_STORAGE is declared but the app still cannot reach files WRITE_EXTERNAL_STORAGE is granted but has no effect
Other Android errors in mobile apps
Explained for app owners
My app links stopped working after Firebase shut down Dynamic Links Your links broke because Firebase switched off Dynamic Links on August 25, 2025, and every link it served, on page.link or on your own domain, now ends in a 404 error.
Read next in other sections
Links Open the Browser Instead of My App For owners: Otherwise Android sends it to the browser.
My Android app links will not verify and keep opening the browser For owners: Android verifies each web address your app declares by requesting a Digital Asset Links file at /.well-known/assetlinks.json on that host.
On this page
Fix it fast
Which cause do you have?
What you see
The intent filter is missing the BROWSABLE or DEFAULT category
Several data tags in one filter match more than you meant
An http or https link is not a verified App Link (Android 12 and up)
The assetlinks.json file cannot be fetched or does not match
Stop it coming back
Sources
Still broken?
If adb opens your activity and verification shows verified but the link still goes elsewhere, the user may have set another app as the default for that link in system settings.
Ask me to fix it Mobile App Development
Next step
Want this handled for good?
I look after servers, apps and releases end to end. Tell me what keeps breaking.
Start a project → Email me
Advertisement
Advertisement
Visit our sponsor
Maaz Zindani
Senior Software Engineer. Working remotely with teams worldwide.
Available for new projects, direct or C2C
Work
Projects
Technologies
Experience
Services
Monthly plans
Freelance
More
About
Facts
Privacy
Process
Help for owners
Buyer guides
Build guides
Blog
App Cost Calculator
Free tools
Fixes
Servers612**
Mobileapps624 **
Webapps752 **
Databases501**
Email39**
Payments10**
AI81**
Backend1127 **
Security108**
Contact
Start a project
Email
LinkedIn
GitHub
M a a z Z i n d a n i
© 2026 Maaz Zindani About Contact Privacy Terms Disclaimer Do Not Sell or Share My Personal Information Back to top