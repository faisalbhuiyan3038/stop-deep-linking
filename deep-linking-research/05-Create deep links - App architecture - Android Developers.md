> Source: https://developer.android.com/training/app-links/create-deeplinks

Create deep links | App architecture | Android Developers
Skip to main content
developer.android.com uses cookies from Google to deliver and enhance the quality of its services and to analyze traffic. Learn more
OK, got it
Essentials
Build AI experiences
Build AI-powered Android apps with Gemini APIs and more.
Get started
Get started
Create your first app. Use Compose for UI and adaptive app development to support multiple device form factors.
Hello, world!
Adaptive apps
Compose for UI
AI-powered IDE
Monetization with Play ↗
Developer Verification
Registered App Stores
Optimize by form factor
Build apps that optimize the user experience on phones, tablets, foldables, cars, XR, and more.
Phones, tablets, foldables
Android for Cars
Android TV
Android XR
Googlebook
ChromeOS
Wear OS
Build by category
Learn to build for your use case by following Google's prescriptive and opinionated guidance.
Games
Camera & media
Social & messaging
Health & fitness
Productivity
Enterprise apps
Get the latest
Stay in touch with the latest releases throughout the year, join our preview programs, and give us your feedback.
Latest updates
Experimental updates
Android Studio preview
Jetpack & Compose libraries
Wear OS releases
Privacy Sandbox ↗
Design & Plan
Excellent Experiences
Build the best experiences for your best users.
Learn more
UI Design
Design a beautiful user interface using Android best practices.
Design for Android
Mobile
Desktop experiences
XR Headsets & XR Glasses
AI Glasses
Widgets
Wear OS
Android TV
Android for Cars
Architecture
Design robust, testable, and maintainable app logic and services.
Introduction
Libraries
Navigation
Modularization
Testing
Kotlin Multiplatform
Quality
Plan for app quality and align with Play store guidelines.
Overview
Core value
User experience
Accessibility
Technical quality
Excellent Experiences
Security
Safeguard users against threats and ensure a secure Android experience.
Overview
Privacy
Permissions
Identity
Fraud prevention
Develop
Build more with agents in Android
Turn prompts into real Android experiences using your favorite agents.
Learn more
Get Android CLI
Core areas
Get the samples and docs for the features you need.
Samples
Multidevice support
User interfaces
Background work
Data and files
Connectivity
All core areas ⤵
Tools and workflow
Use the IDE to write and build your app, or create your own pipeline.
Write and debug code
Build projects
Test your app
Performance
Command-line tools
Gradle plugin API
Android Bench
Build with agents
Device tech
Write code for form factors. Connect devices and share data.
Phones, tablets, foldables
Googlebook
ChromeOS
Android for Cars
Android TV
Android XR
Wear OS
Android Health
Better Together
All devices ⤵
Libraries
Browse API reference documentation with all the details.
Android platform
Jetpack libraries
Compose libraries
Google Play services ↗
Google Play SDK index ↗
Google Play
Play Console
Publish your app or game and grow your business on Google Play.
Learn more ↗
Go to Play Console
Fundamentals
Learn how to engage users, monitize, and secure your app.
Play Monetization
Play Integrity
Android vitals
Play Policies
Play Programs ↗
Games Dev Center
Develop and deliver games. Get tools, downloads, and samples.
Overview
Play Asset Delivery
Play Games Services
Play Games on PC
Level Up guidelines
All Play guides ⤵
Libraries
Browse API reference documentation with all the details.
Play Feature Delivery
Play In-app Updates
Play In-app Reviews
Play Install Referrer
Google Play services ↗
Google Play SDK index ↗
All Play libraries ⤵
Tools & resources
Tools for publishing, promoting, and managing your app.
Android App Bundles
Brand & marketing
Play Console APIs ↗
Blog
the Android Developer's Blog
Read the latest
Explore the authors →
Explore categories
Product News Stay in the loop with the latest updates, feature releases, and behind-the-scenes looks at how we're evolving.
Community Discover stories from our users, spotlight features, and the collaborative projects that bring us all together.
How-tos From quick tips to deep-dive tutorials, these step-by-step guides are designed to help you work smarter and faster.
Case Studies Real-world results from real-world users. Explore how different teams use our tools to achieve their goals.
Events & Programs Get the details on upcoming webinars, workshops, meetups, and special initiatives designed to help you grow.
Documentation Access detailed manuals, API references, and technical specifications to help you build and integrate with confidence.
More /
[x] light Light theme [-] dark Dark theme [-] device Device default
Language
English
Deutsch
Español – América Latina
Français
Indonesia
Italiano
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
Android Studio
Sign in
App architecture
Essentials
More
Design & Plan
More
Develop
More
Google Play
More
Blog
More
Android Studio
Introduction
Guide to app architecture
About app architecture
Architecture recommendations
Learning pathway ⍈
App fundamentals
UI layer libraries
About the UI layer
UI events
State holders and UI state
State production
Lifecycle-aware components
Lifecycles
Handle lifecycles
ViewModel
About ViewModel
Create ViewModels with dependencies
ViewModel Scoping APIs
Saved State module for ViewModel
ViewModel APIs cheat sheet
Save UI states
Coordinate state saving and restoration with SavedStateContainer
Use Kotlin coroutines with lifecycle-aware components
Paging Library
About paging
Load and display paged data
Page from network and database
Transform data streams
Manage and present loading states
Test your Paging implementation
Migrate to Paging 3
Domain layer
Data layer libraries
About the data layer
Offline first
DataStore
WorkManager ⍈
App startup
AppState
Overview
Use Compose State outside the UI
Transform
StateStore
Modularization
About modularization
Common patterns
App resources
About app resources
Handle configuration changes
Localization
Localize your app
Test your app with pseudolocales
Unicode and internationalization support
Language and locale resolution
Per-app language preferences
Resource types
String
Fonts
More resource types
App manifest file
About app manifests
App entry points
Activities
Introduction to activities
The activity lifecycle
Activity state changes
Test your app's activities
Tasks and the back stack
Processes and app lifecycle
Parcelables and bundles
Recents screen
Activity security
Add app shortcuts ⍈
App navigation
Principles of navigation
Navigation component
Overview
Navigation controller
Design your navigation graph
Overview
Dialog destinations
Activity destinations
Nested graphs
Deep links
New destination types
Type safety
Encapsulate your code
Global actions
Fragments and the Kotlin DSL
Use the Navigation editor
Use your navigation graph
Navigate to a destination
Navigate with options
Safe args
Pass data between destinations
Animate transitions between destinations
Conditional navigation
Interact programmatically with the Navigation component
The back stack
Overview
Dialogs and the back stack
Circular navigation and the back stack
Multiple back stacks
Integrations
Navigate with feature modules
Multi-module projects
Connect UI components to NavController
Migrate to the Navigation component
Test navigation
Test fragment navigation
Test Compose navigation
Custom back navigation
Custom back navigation
Predictive back gesture
Add support for predictive back animations
Add support for predictive back animations in Views
Navigation Event
Overview
Set up development environment
Handle back gestures and animations
Set up a dispatcher
Responsive design
Handling configuration changes
Design for different form factors
Swipe between views
Swipe views using ViewPager2
Swipe views using ViewPager
Navigation 3
Overview
Get started
Understand and implement the basics
Save and manage navigation state
Return results
Configure metadata
Modularize navigation code
Support deep links
Overview
Create deep link matchers
Overview
Match URI deep links
Create custom matchers
Create custom layouts using Scenes
Overview
Modify scenes with scene decorators
Animate between destinations
Apply logic or wrappers to destinations
Migrate from Navigation 2
Fragments
About fragments
Create a fragment
Fragment manager
Fragment transactions
Animate transitions between fragments
Fragment lifecycle
Saving state with fragments
Communicate with fragments
Working with the app bar
Displaying dialogs with DialogFragment
Debug your fragments
Test your fragments
Deep links
About deep links
Create deep links
Implement App Links
About App Links
Add intent filters
Configure website associations
Verify App Links
Test App Links
Troubleshoot
App Links FAQ
Developer tools
Interact with other apps
About interacting with other apps
About intents and intent filters
About common intents
Google Maps intents for Android
Send users to another app
Get a result from an activity
Allow other apps to start your activity
Limit loading in on-device Android containers
Package visibility
About package visibility
Know which packages are visible automatically
Declare package visibility needs
Fulfill common use cases
Test package visibility
Dependency injection
About dependency injection
Manual dependency injection
Dependency injection with Hilt
Hilt in multi-module apps
Use Hilt with other Jetpack libraries
Hilt testing guide
Hilt and Dagger annotations cheat sheet
Dagger
Dagger basics
Using Dagger in Android apps
Using Dagger in multi-module apps
Build AI experiences
Get started
Get started
Hello, world!
Adaptive apps
Compose for UI
AI-powered IDE
Monetization with Play ↗
Developer Verification
Registered App Stores
Optimize by form factor
Phones, tablets, foldables
Android for Cars
Android TV
Android XR
Googlebook
ChromeOS
Wear OS
Build by category
Games
Camera & media
Social & messaging
Health & fitness
Productivity
Enterprise apps
Get the latest
Latest updates
Experimental updates
Android Studio preview
Jetpack & Compose libraries
Wear OS releases
Privacy Sandbox ↗
Excellent Experiences
Learn more
UI Design
Design for Android
Mobile
Desktop experiences
XR Headsets & XR Glasses
AI Glasses
Widgets
Wear OS
Android TV
Android for Cars
Architecture
Introduction
Libraries
Navigation
Modularization
Testing
Kotlin Multiplatform
Quality
Overview
Core value
User experience
Accessibility
Technical quality
Excellent Experiences
Security
Overview
Privacy
Permissions
Identity
Fraud prevention
Build more with agents in Android
Learn more
Get Android CLI
Core areas
Samples
Multidevice support
User interfaces
Background work
Data and files
Connectivity
All core areas ⤵
Tools and workflow
Write and debug code
Build projects
Test your app
Performance
Command-line tools
Gradle plugin API
Android Bench
Build with agents
Device tech
Phones, tablets, foldables
Googlebook
ChromeOS
Android for Cars
Android TV
Android XR
Wear OS
Android Health
Better Together
All devices ⤵
Libraries
Android platform
Jetpack libraries
Compose libraries
Google Play services ↗
Google Play SDK index ↗
Play Console
Learn more ↗
Go to Play Console
Fundamentals
Play Monetization
Play Integrity
Android vitals
Play Policies
Play Programs ↗
Games Dev Center
Overview
Play Asset Delivery
Play Games Services
Play Games on PC
Level Up guidelines
All Play guides ⤵
Libraries
Play Feature Delivery
Play In-app Updates
Play In-app Reviews
Play Install Referrer
Google Play services ↗
Google Play SDK index ↗
All Play libraries ⤵
Tools & resources
Android App Bundles
Brand & marketing
Play Console APIs ↗
the Android Developer's Blog
Read the latest
Explore the authors →
Explore categories
Product News
Community
How-tos
Case Studies
Events & Programs
Documentation
On this page
How deep linking works
Types of deep links
Add intent filters for incoming links
Read data from incoming intents
Test your deep links
Android Developers
Design & Plan
App architecture
Was this helpful?
Create deep links Stay organized with collections Save and categorize content based on your preferences. Dismiss Got it
On this page
How deep linking works
Types of deep links
Add intent filters for incoming links
Read data from incoming intents
Test your deep links
Deep linking lets you bring users directly into your app from web browsers, notifications, social media, ads, and other sources. Deep links provide direct app-to-app and web-to-app transitions that can help you increase engagement through contextual, targeted content.
This guide explains how deep linking works and how to create and test deep links to your content.
For deep links that reference your own website or domains, we recommend using App Links, which provides a seamless, trusted experience for your users.
How deep linking works
Deep linking is a general system capability of Android, supported on all versions, on all devices. It takes advantage of Android's Intents system to route deep links to interested apps. Apps that want to handle a specific deep link URI declare a matching Intent filter in their app manifest files.
At runtime, when the user taps a link, Android triggers an intent and attempts to route it to an app. Because multiple apps can declare intent filters that match a given URI, Android takes these actions, in this order, to route the intent:
Open the user's default app that can handle the URI, if one was designated.
Open the only available app that can handle the URI.
Allow the user to select an app from a disambiguation dialog.
This means that, even though your intent filters match a given URI, there is no guarantee that the system will route the deep link intent to your app. The user has a key role in managing which app handles the intent, which gives them control and offers choice. For more control over deep links to your own website and domains, try using App Links.
Android's disambiguation dialog lets the user see all of the installed apps that have registered to handle a deep link intent. The user can also select an app as the default for this type of link. Once the user sets a default, the system no longer shows the dialog for that specific intent, and the chosen app will open automatically. 
Figure 1. The disambiguation dialog
The behavior of the disambiguation dialog has evolved across Android versions. For example, on Android 12 and higher, web links that are not verified App Links will generally open in a web browser by default, whereas on previous versions, a disambiguation dialog might have appeared if an app could handle the web link.
Note: Starting in Android 12 (API level 31), a generic web intent resolves to an activity in your app only if your app is approved for the specific domain contained in that web intent. If your app isn't approved for the domain, the web intent resolves to the user's default browser app instead.
Types of deep links
There are three types of deep links you can support on Android:
Custom deep links: These are deep links that use a custom URI scheme (such as example://products/123 ) to take a user directly to a specific piece of content within an app. They are powerful for internal navigation or links from sources you control, but they are not standard web links and can still trigger the disambiguation dialog if another app registers the same custom scheme.
Web links: These are deep links that use the standard http and https schemes. They are more versatile because they are standard URLs, but on Android 12 and higher they will almost always trigger the disambiguation dialog, meaning that they are likely to be handled by the user's web browser by default, rather than being routed to your app.
App Links: Available since Android 6.0 (API level 23), these are verified web links. Through a process of website association, you can prove to the Android system that you own the domain. Once verified, the system automatically routes links for that domain directly to your app, skipping the disambiguation dialog entirely. This creates a trusted and seamless experience for your users.
Add intent filters for incoming links
To create a link to your app content, add an intent filter that contains these elements and attribute values in your manifest:
<action>
Specify the ACTION_VIEW intent action so that the intent filter can be reached from Google Search.
<data>
Add one or more <data> tags, each of which represents a URI format that resolves to the activity. At minimum, the <data> tag must include the android:scheme attribute.
You can add more attributes to further refine the type of URI that the activity accepts. For example, you might have multiple activities that accept similar URIs, but which differ based on the path. In this case, use the android:path attribute or its pathPattern or pathPrefix variants to differentiate which activity the system should open for different URI paths.
<category>
Include the BROWSABLE category. It is required in order for the intent filter to be accessible from a web browser. Without it, clicking a link in a browser cannot resolve to your app.
Also include the DEFAULT category. This allows your app to respond to implicit intents. Without this, the activity can be started only if the intent specifies your app component name.
The following XML snippet shows how you might specify an intent filter in your manifest for deep linking. The URIs "example://gizmos" and "http://www.example.com/gizmos" both resolve to this activity.
```
<activity
    android:name="com.example.android.GizmosActivity"
    android:label="@string/title_gizmos" >
    <intent-filter android:label="@string/filter_view_http_gizmos">
        <action android:name="android.intent.action.VIEW" />
        <category android:name="android.intent.category.DEFAULT" />
        <category android:name="android.intent.category.BROWSABLE" />
        <!-- Accepts URIs that begin with "http://www.example.com/gizmos" -->
        <data android:scheme="http"
              android:host="www.example.com"
              android:pathPrefix="/gizmos" />
        <!-- note that the leading "/" is required for pathPrefix-->
    </intent-filter>
    <intent-filter android:label="@string/filter_view_example_gizmos">
        <action android:name="android.intent.action.VIEW" />
        <category android:name="android.intent.category.DEFAULT" />
        <category android:name="android.intent.category.BROWSABLE" />
        <!-- Accepts URIs that begin with "example://gizmos" -->
        <data android:scheme="example"
              android:host="gizmos" />
    </intent-filter>
</activity>
```
Notice that the two intent filters only differ by the <data> element. Although it's possible to include multiple <data> elements in the same filter, it's important that you create separate filters when your intention is to declare unique URLs (such as a specific combination of scheme and host ), because multiple <data> elements in the same intent filter are actually merged together to account for all variations of their combined attributes. For example, consider the following:
```
<intent-filter>
  ...
  <data android:scheme="https" android:host="www.example.com" />
  <data android:scheme="app" android:host="open.my.app" />
</intent-filter>
```
It might seem as though this supports only https://www.example.com and app://open.my.app . However, it actually supports those two, plus these: app://www.example.com and https://open.my.app .
Caution: If multiple activities contain intent filters that resolve to the same verified Android App Link, then there's no guarantee as to which activity handles the link.
Once you've added intent filters with URIs for activity content to your app manifest, Android is able to route any Intent that has matching URIs to your app at runtime.
To learn more about defining intent filters, see Allow Other Apps to Start Your Activity.
Read data from incoming intents
Once the system starts your activity through an intent filter, you can use data provided by the Intent to determine what you need to render. Call the getData() and getAction() methods to retrieve the data and action associated with the incoming Intent . You can call these methods at any time during the lifecycle of the activity, but you should generally do so during early callbacks such as onCreate() or onStart .
Here's a snippet that shows how to retrieve data from an Intent :
Kotlin Java More
```
override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(R.layout.main)

    val action: String? = intent?.action
    val data: Uri? = intent?.data
}
```
```
@Override
public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    setContentView(R.layout.main);

    Intent intent = getIntent();
    String action = intent.getAction();
    Uri data = intent.getData();
}
```
Follow these best practices to improve the user's experience:
The deep link should take users directly to the content, without any prompts, interstitial pages, or logins. Make sure that users can see the app content even if they never previously opened the application. It is okay to prompt users on subsequent interactions or when they open the app from the Launcher.
Follow the design guidance described in Navigation with Back and Up so that your app matches users' expectations for backward navigation after they enter your app through a deep link.
Test your deep links
You can use the Android Debug Bridge with the activity manager (am) tool to test that the intent filter URIs you specified for deep linking resolve to the correct app activity. You can run the adb command against a device or an emulator.
The general syntax for testing an intent filter URI with adb is:
```
$ adb shell am start
        -W -a android.intent.action.VIEW
        -d <URI> <PACKAGE>
```
For example, the following command tries to view a target app activity that is associated with the specified URI.
```
$ adb shell am start
        -W -a android.intent.action.VIEW
        -d "example://gizmos" com.example.android
```
Note: When defining a collection of primitive types in a route, such as @Serializable data class Product(val colors: List) , the automatically generated deep link URL format is basePath?colors={value} . If you attempt to specify a URI with multiple query params (for example, basepath?colors=red&colors=blue ), you must escape the ampersand (for example, basepath?colors=red\&colors=blue ).
Starting in Android 17, you can also use the --debug-link flag with am start to diagnose how the system resolves a URL and inspect matching intent filters or Dynamic App Link rules. For more information, see Diagnose link resolution with the debug-link flag.
The manifest declaration and intent handler you set define the connection between your app and a website and what to do with incoming links. However, in order to have the system treat your app as the default handler for a set of URIs, you must also request that the system verify this connection. Verify App Links explains how to implement this verification.
To learn more about intents and app links, see the following resources:
Intents and Intent Filters
Allow Other Apps to Start Your Activity
Add Android App Links with Android Studio
Was this helpful?
No recommendations at this time.
Try signing in to your Google account.
Content and code samples on this page are subject to the licenses described in the Content License. Java and OpenJDK are trademarks or registered trademarks of Oracle and/or its affiliates.
Last updated 2026-11-19 UTC.
X X Follow @AndroidDev on X
YouTube YouTube Check out Android Developers on YouTube
LinkedIn LinkedIn Connect with the Android Developers community on LinkedIn
More Android
Android
Android for Enterprise
Security
Source
News
Blog
Podcasts
Discover
Gaming
Machine Learning
Health & Fitness
Camera & Media
Privacy
5G
Android Devices
Large screens
Wear OS
ChromeOS devices
Android for cars
Android TV
Releases
Android 17
Android 16
Android 15
Android 14
Android 13
Android 12
Android 11
Documentation and Downloads
Android Studio guide
Developers guides
API reference
Download Studio
Android NDK
Support
Report platform bug
Report documentation bug
Google Play support
Join research studies
Android
Chrome
Firebase
Google Cloud Platform
All products
Privacy
License
Brand guidelines
Manage cookies
Get news and tips by email Subscribe
Language
English
Deutsch
Español – América Latina
Français
Indonesia
Italiano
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