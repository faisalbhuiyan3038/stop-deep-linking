> Source: https://developer.android.com/training/app-links

About deep links | App architecture | Android Developers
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
Android 15 update
In this guide
Android Developers
Design & Plan
App architecture
Was this helpful?
About deep links Stay organized with collections Save and categorize content based on your preferences. Dismiss Got it
On this page
Android 15 update
In this guide
Android deep links let you bring users directly into your app content from links they have tapped, such as from web browsing, search, notifications and more.
Android supports two general types of app linking to meet different needs:
Deep linking is a standard Android platform capability that takes advantage of the intents system to route deep links to your app. Through intents, you can register to handle several types of deep links, from custom URIs to standard web schemes and domains. Deep links are powerful and useful for navigation, but they are subject to the system disambiguation dialog. Deep links are available on all Android versions.
Android App Links is an enhanced deep linking capability that verifies deep links to your own website by establishing a trusted association between your app and your website. After they are verified, deep links to your website can immediately open corresponding content in your app, without requiring the user to select your app from a disambiguation dialog. App Links is supported on Android 6 and later, on devices that have Google services. For deep links to your website, App Links is a recommended approach.
Android 15 update
With Android 15, App Links are even more powerful with the introduction of Dynamic App Links. With the new dynamic capabilities, you can refine your app's deep link behaviors on the fly, with fine-grained control over URL matching, and without needing to release a new version of your app.
In this guide
This guide explains how to create and test deep links, then covers how to implement App Links to deliver the best user experience for deep links to your website or domain.
You should already be familiar with the following guides:
Manifest file structure
Intents and intent filters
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