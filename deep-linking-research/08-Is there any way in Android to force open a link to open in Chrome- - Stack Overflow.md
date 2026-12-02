> Source: https://stackoverflow.com/questions/12013416/is-there-any-way-in-android-to-force-open-a-link-to-open-in-chrome

Is there any way in Android to force open a link to open in Chrome? - Stack Overflow
 Join Stack Overflow
By clicking “Sign up”, you agree to our terms of service and acknowledge you have read our privacy policy.
Sign up with Google
Sign up with GitHub
OR
Email
Password
Sign up
Already have an account? Log in
Skip to main content
1.
```
1. [Home](https://stackoverflow.com/)
2. [Questions](https://stackoverflow.com/questions)
3. [AI Assist](https://stackoverflow.com/ai-assist)
4. [Tags](https://stackoverflow.com/tags)
5.
6. [Stack Overflow for Agents](http://agents.stackoverflow.com/)
7.
8. [Challenges](https://stackoverflow.com/beta/challenges)
9. [Chat](https://chat.stackoverflow.com/?tab=explore)
10. [Articles](https://stackoverflow.blog/contributed?utm_medium=referral&utm_source=stackoverflow-community&utm_campaign=so-blog&utm_content=experiment-articles)
11. [Users](https://stackoverflow.com/users)
12.
13. [Companies](https://stackoverflow.com/jobs/companies?so_medium=stackoverflow&so_source=SiteNav)
14. [Developer Story](https://stackoverflow.com/developer-story)
15. [Collectives](javascript:void(0))
16. Communities for your favorite technologies. [Explore all Collectives](https://stackoverflow.com/collectives-all)
```
Stack Internal Turn scattered docs and code into trusted AI context. Explore the new Stack Internal platform. Create a workspace
Collectives™ on Stack Overflow
Find centralized, trusted content and collaborate around the technologies you use most.
Learn more about Collectives 
Stack Overflow
About
Products
Stack Internal
Stack Internal Implement a knowledge platform layer to power your enterprise and AI tools.
Stack Data Licensing Get access to top-class technical expertise with trusted & attributed content.
Stack Ads Connect your brand to the world's most trusted technologist communities.
Releases Keep up-to-date on features we add to Stack Overflow and Stack Internal.
About the company Visit the blog
Search supports filters by tag, author, exact phrase, answer count, score, or accepted status.
Loading…
Help Center and other resources
Tour Start here for a quick overview of the site
Help Center Detailed answers to any questions you might have
Meta Discuss the workings and policies of this site
About Us Learn more about Stack Overflow the company, and our products
A list of all 184 Stack Overflow communities
current community
Stack Overflow Stack Overflow help chat
Meta Stack Overflow Meta Stack Overflow
your communities
Sign up or log in to customize your list.
More communities
company blog 4. Click to show search 5. Log in 6. Sign up
Is there any way in Android to force open a link to open in Chrome?
Ask Question
Asked 14 years, 3 months ago
Modified 3 years, 8 months ago
Viewed 139k times
Part of Mobile Development Collective
This question shows research effort; it is useful and clear
86
This question does not show any research effort; it is unclear or not useful
Save this question. 
Show activity on this post.
I'm currently testing a web app developed with lots of jQuery animations, and we've noticed really poor performance with the built-in web browser. While testing in Chrome, the performance of the web app is unbelievably quicker. I'm just wondering if there was any type of script that would force open a link in Chrome for Android, similar to how it's done in iOS. 
Mobile Development Collective
android
google-chrome
mobile
browser
Share
Share a link to this question https://stackoverflow.com/q/12013416
Copy link CC BY-SA 4.0
Short permalink to this question
Improve this question
Follow
Follow this question to receive notifications
edited Jan 25, 2021 at 19:07
live-love
53.3k 28 28 gold badges 260 260 silver badges 223 223 bronze badges
asked Aug 17, 2012 at 21:29
user1607943
861 1 1 gold badge 7 7 silver badges 3 3 bronze badges
2
11 What if Chrome isn't installed on the device? Cat – Cat 2012-08-17 21:29:55 +00:00 Commented Aug 17, 2012 at 21:29
@Eric you may would like to check this Maveňツ – Maveňツ 2017-01-09 06:17:07 +00:00 Commented Jan 9, 2017 at 6:17
Add a comment |
12 Answers 12
Sorted by: Reset to default
Highest score (default)
Trending (recent votes count more)
Date modified (newest first)
Date created (oldest first)
This answer is useful
90
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
A more elegant way to achieve this is to use the Intent.ACTION_VIEW intent as normal, but add the package com.android.chrome to the intent. This works regardless of whether Chrome is the default browser and ensures exactly the same behavior as if the user had selected Chrome from the chooser list.
```
Use with AICopyString urlString = "http://mysuperwebsite";
Intent intent = new Intent(Intent.ACTION_VIEW,Uri.parse(urlString));
intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
intent.setPackage("com.android.chrome");
try {
    context.startActivity(intent);
} catch (ActivityNotFoundException ex) {
    // Chrome browser presumably not installed so allow user to choose instead
    intent.setPackage(null);
    context.startActivity(intent);
}
```
Update
For Kindle Devices:
Just in case if you want to open Amazon Default Browser in case chrome app is not installed in Amazon Kindle
```
Use with AICopyString urlString = "http://mysuperwebsite";
Intent intent = new Intent(Intent.ACTION_VIEW,Uri.parse(urlString));
intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
intent.setPackage("com.android.chrome");
try {
    context.startActivity(intent);
} catch (ActivityNotFoundException ex) {
    // Chrome browser presumably not installed and open Kindle Browser
    intent.setPackage("com.amazon.cloud9");
    context.startActivity(intent);
}
```
Share
Share a link to this answer https://stackoverflow.com/a/27780129
Copy link CC BY-SA 4.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
edited Jun 20, 2020 at 9:12
Community Bot
1 1 1 silver badge
answered Jan 5, 2015 at 13:02
Martin
1,807 1 1 gold badge 15 15 silver badges 19 19 bronze badges
10 Comments
Add a comment 
markdwhite
markdwhite Nov 19, 2015 at 7:11
FWIW, to do this on a Kindle and force Silk to open (rather than the user getting Shop Amazon as an option), use: intent.setPackage("com.amazon.cloud9");
2015-11-19T07:11:58.893Z+00:00
0
Reply
Copy link 
Maveňツ
Maveňツ Jan 9, 2017 at 6:18
@markdwhite In my kindle device I have both and this code opens chrome just perfectly.
2017-01-09T06:18:44.083Z+00:00
0
Reply
Copy link 
markdwhite
markdwhite Jan 9, 2017 at 8:15
@MaňishYadav - you missed the point. If Chrome is not installed and if the desired action is to force the Silk browser to open, use my suggestion (which was added in case anyone ends up here needing to open Silk where Chrome is absent)
2017-01-09T08:15:45.023Z+00:00
1
Reply
Copy link 
Maveňツ
Maveňツ Jan 9, 2017 at 9:48
@markdwhite If there is one browser in any type of device whether it is android or kindle this code will open that browser.. what is the issue with that? Obviously task given to that intent should be accomplished.
2017-01-09T09:48:03.563Z+00:00
0
Reply
Copy link 
Martin
Martin Jun 5, 2018 at 16:19
@ddor254 this isn't javascript. By the sound of it you have a link in a web page and you want to force it to open in Chrome even if the user is viewing the web page in a different browser. That is not possible.
2018-06-05T16:19:47.97Z+00:00
2
Reply
Copy link
Add a comment
This answer is useful
58
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
There are two solutions.
By package
```
Use with AICopy    String url = "http://www.example.com";
    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    i.setPackage("com.android.chrome");
    try {
        startActivity(i);
    } catch (ActivityNotFoundException e) {
        // Chrome is probably not installed
        // Try with the default browser
        i.setPackage(null);
        startActivity(i);
    }
```
By scheme
```
Use with AICopy    String url = "http://www.example.com";
    try {
        Uri uri = Uri.parse("googlechrome://navigate?url=" + url);
        Intent i = new Intent(Intent.ACTION_VIEW, uri);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(i);
    } catch (ActivityNotFoundException e) {
        // Chrome is probably not installed
    }
```
WARNING! The following technique does not work on most recent versions of Android. It is here for reference, because this solution has been around for a while:
```
Use with AICopy    String url = "http://www.example.com";
    try {
        Intent i = new Intent("android.intent.action.MAIN");
        i.setComponent(ComponentName.unflattenFromString("com.android.chrome/com.android.chrome.Main"));
        i.addCategory("android.intent.category.LAUNCHER");
        i.setData(Uri.parse(url));
        startActivity(i);
    }
    catch(ActivityNotFoundException e) {
        // Chrome is probably not installed
    }
```
Share
Share a link to this answer https://stackoverflow.com/a/12013755
Copy link CC BY-SA 3.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
edited Aug 15, 2016 at 16:07
Bonatti
2,801 5 5 gold badges 28 28 silver badges 44 44 bronze badges
answered Aug 17, 2012 at 22:01
philippe_b
42.1k 8 8 gold badges 68 68 silver badges 67 67 bronze badges
13 Comments
Add a comment 
user1607943
user1607943 Aug 20, 2012 at 20:21
phillippe_b, thanks for the code. Any suggestions where to place this code? Some of the syntax is unfamiliar to me. Is this meant to be placed in eclipse?
2012-08-20T20:21:02.053Z+00:00
0
Reply
Copy link 
philippe_b
philippe_b Aug 20, 2012 at 21:12
This is some Java code, supposed to appear in an Android native application. This application can solely start Chrome. Although this is very simple, I admit it is a bit tedious if you know absolutely nothing about Android apps: how to code them, how to deploy them...
2012-08-20T21:12:53.02Z+00:00
0
Reply
Copy link 
user826955
user826955 Oct 2, 2013 at 12:48
Hi, thanks for this code. Is it possible to launch chrome with specific options? E.g. I want to launch it in fullscreen mode?
2013-10-02T12:48:32.077Z+00:00
0
Reply
Copy link 
Someone Somewhere
Someone Somewhere Jan 23, 2014 at 23:23
be sure to wrap that with a try{} - I just tested on a phone that didnt have chrome installed and the explicit intent crashed the app
2014-01-23T23:23:44.61Z+00:00
2
Reply
Copy link 
Alireza Ahmadi
Alireza Ahmadi Nov 15, 2015 at 8:31
this does not open chrome even when chrome is installed. it always goes to catch
2015-11-15T08:31:05.173Z+00:00
1
Reply
Copy link
Add a comment
This answer is useful
9
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
All the proposed solutions doesn't work for me anymore. Thanks to @pixelbandito, he pointed me to the right direction. I've found the next constant in the chrome sources
```
Use with AICopypublic static final String GOOGLECHROME_NAVIGATE_PREFIX = "googlechrome://navigate?url=";
```
And the next usage:
```
Use with AICopy Intent intent = new Intent("android.intent.action.VIEW", Uri.parse("googlechrome://navigate?url=chrome-native://newtab/"));
```
So the solution is (note the url should not be encoded)
```
Use with AICopyvoid openUrlInChrome(String url) {
    try {
        try {
            Uri uri = Uri.parse("googlechrome://navigate?url="+ url);
            Intent i = new Intent(Intent.ACTION_VIEW, uri);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            Uri uri = Uri.parse(url);
            // Chrome is probably not installed
            // OR not selected as default browser OR if no Browser is selected as default browser
            Intent i = new Intent(Intent.ACTION_VIEW, uri);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        }
    } catch (Exception ex) {
        Timber.e(ex, null);
    }
}
```
Share
Share a link to this answer https://stackoverflow.com/a/34491791
Copy link CC BY-SA 3.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
edited Dec 28, 2015 at 12:25
answered Dec 28, 2015 at 10:29
Eugene Popovich
3,483 2 2 gold badges 33 33 silver badges 33 33 bronze badges
1 Comment
Add a comment 
Daniel Vygolov
Daniel Vygolov May 31, 2023 at 20:52
Doesn't work anymore starting from Android 11
2023-05-31T20:52:16.513Z+00:00
0
Reply
Copy link
This answer is useful
9
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
This works in Firefox and Opera document.location = 'googlechrome://navigate?url=www.example.com/';
Share
Share a link to this answer https://stackoverflow.com/a/38958357
Copy link CC BY-SA 3.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
edited Aug 15, 2016 at 17:10
emrekose26
703 1 1 gold badge 8 8 silver badges 21 21 bronze badges
answered Aug 15, 2016 at 15:46
Tim Smith
682 8 8 silver badges 5 5 bronze badges
3 Comments
Add a comment 
Daniel Vygolov
Daniel Vygolov May 31, 2023 at 20:52
Doesn't work anymore from Android 11
2023-05-31T20:52:30.723Z+00:00
0
Reply
Copy link 
Mgs M Rizqi Fadhlurrahman
Mgs M Rizqi Fadhlurrahman Jan 3, 2024 at 13:49
Is there any workaround? @DanielVygolov
2024-01-03T13:49:59.64Z+00:00
0
Reply
Copy link 
Daniel Vygolov
Daniel Vygolov Jan 4, 2024 at 18:03
@MgsMRizqiFadhlurrahman don't know about any, sorry, but this method is dead, rip.
2024-01-04T18:03:35.75Z+00:00
1
Reply
Copy link
Add a comment
This answer is useful
4
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
The different answers above are good but none is complete. This in all suited me the best which will :
try to open chrome web browser and in case exception occurs(chrome is not default or not installed), will ask for choosing the browser from user:
```
Use with AICopyString uriString = "your uri string";

Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(uriString));
intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
intent.setPackage("com.android.chrome");
try {
    Log.d(TAG, "onClick: inTryBrowser");
    startActivity(intent);
} catch (ActivityNotFoundException ex) {
    Log.e(TAG, "onClick: in inCatchBrowser", ex );
    intent.setPackage(null);
    startActivity(Intent.createChooser(intent, "Select Browser"));
}
```
Share
Share a link to this answer https://stackoverflow.com/a/56012526
Copy link CC BY-SA 4.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
edited Feb 27, 2020 at 13:53
CoolMind
29.2k 18 18 gold badges 211 211 silver badges 250 250 bronze badges
answered May 6, 2019 at 21:14
Tushar Seth
613 11 11 silver badges 18 18 bronze badges
1 Comment
Add a comment 
Favourite Videos
Favourite Videos Jun 7, 2019 at 14:56
If you get error about the TAG constant, add this code to the activity. private static final String TAG = "MainActivity";
2019-06-07T14:56:10.493Z+00:00
1
Reply
Copy link
This answer is useful
3
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
Here's the closest I've found: Writing a url and replacing http with googlechrome will open Chrome, but it doesn't seem to open the url specified. I'm working with a Samsung Galaxy S5, Android 5.0
That's the best I've found - every other solution I've seen on SO has required an Android app, not a webapp.
Share
Share a link to this answer https://stackoverflow.com/a/30985726
Copy link CC BY-SA 3.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
edited Sep 21, 2016 at 16:59
answered Jun 22, 2015 at 17:00
pixelbandito
585 7 7 silver badges 12 12 bronze badges
1 Comment
Add a comment 
Eugene Popovich
Eugene Popovich Dec 28, 2015 at 10:29
Thank you for the right direction. See my answer based on your found stackoverflow.com/a/34491791/527759
2015-12-28T10:29:33.07Z+00:00
1
Reply
Copy link
This answer is useful
3
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
Android open a link in chrome using Java :
```
Use with AICopyIntent i = new Intent(Intent.ACTION_VIEW, Uri.parse("your url link"));
i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
i.setPackage("com.android.chrome");
try {
    context.startActivity(i);
} catch (ActivityNotFoundException e) {
 Toast.makeText(context, "unable to open chrome", Toast.LENGTH_SHORT).show();
 i.setPackage(null);
 context.startActivity(i);
}
```
Android open a link in chrome using Kotlin :
```
Use with AICopyval i = Intent(Intent.ACTION_VIEW, Uri.parse("https://stackoverflow.com/"))
i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
i.setPackage("com.android.chrome")
try {
  context!!.startActivity(i)
} catch (e: ActivityNotFoundException) {
  Toast.makeText(context, "unable to open chrome", Toast.LENGTH_SHORT).show()
  i.setPackage(null)
  context!!.startActivity(i)
}
```
Share
Share a link to this answer https://stackoverflow.com/a/61577224
Copy link CC BY-SA 4.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
edited May 9, 2020 at 0:25
answered May 3, 2020 at 15:43
Aftab Alam
2,039 21 21 silver badges 17 17 bronze badges
Comments
Add a comment
This answer is useful
2
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
FOllowing up on @philippe_b's answer, I would like to add that this code will not work if Chrome is not installed. There is one more case in which it will not work - that is the case when Chrome is NOT selected as the default browser (but is installed) OR even if no browser is selected as the default.
In such cases, add the following catch part of the code also.
```
Use with AICopytry {
    Intent i = new Intent("android.intent.action.MAIN");
    i.setComponent(ComponentName.unflattenFromString("com.android.chrome/com.android.chrome.Main"));
   i.addCategory("android.intent.category.LAUNCHER");
    i.setData(Uri.parse("http://mysuperwebsite"));
    startActivity(i);
}
catch(ActivityNotFoundException e) {
// Chrome is probably not installed 
// OR not selected as default browser OR if no Browser is selected as default browser
    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("somesite.com"));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(i);
}
```
Share
Share a link to this answer https://stackoverflow.com/a/26967656
Copy link CC BY-SA 3.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
answered Nov 17, 2014 at 7:34
user1406716
9,705 23 23 gold badges 102 102 silver badges 152 152 bronze badges
Comments
Add a comment
This answer is useful
2
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
Here's a more generic approach - it first find outs the package name for the default browser, which handles "http://" URLs, then uses the approach mentioned in the other answers to explicitly open the URL in a browser:
```
Use with AICopy    public void openUrlInBrowser(Context context, String url) {
        // Find out package name of default browser
        Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("http://"));
        ResolveInfo resolveInfo = context.getPackageManager().resolveActivity(browserIntent, PackageManager.MATCH_DEFAULT_ONLY);
        String packageName = resolveInfo.activityInfo.packageName;

        // Use the explicit browser package name
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setData(Uri.parse(url));
        i.setPackage(packageName);
        context.startActivity(i);
    }
```
Share
Share a link to this answer https://stackoverflow.com/a/59077850
Copy link CC BY-SA 4.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
answered Nov 27, 2019 at 20:16
Yaron Budowski
459 5 5 silver badges 15 15 bronze badges
Comments
Add a comment
This answer is useful
0
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
In google play there is a big variety of chrome browser apps with different features
So it's correct to check all of them
```
Use with AICopyfun Context.openChrome(url: String, onError: (() -> Unit)? = null) {
    openBrowser("com.android.chrome", url) {
        openBrowser("com.android.beta", url) {
            openBrowser("com.android.dev", url) {
                openBrowser("com.android.canary", url) {
                    onError?.invoke() ?: openBrowser(null, url)
                }
            }
        }
    }
}

fun Context.openBrowser(packageName: String?, url: String, onError: (() -> Unit)? = null) {
    try {
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            setPackage(packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        })
    } catch (e: ActivityNotFoundException) {
        onError?.invoke()
    }
}
```
Share
Share a link to this answer https://stackoverflow.com/a/53956912
Copy link CC BY-SA 4.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
answered Dec 28, 2018 at 10:19
Vlad
8,642 3 3 gold badges 64 64 silver badges 44 44 bronze badges
Comments
Add a comment
This answer is useful
0
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
The following worked for me, inspired from the documentation of CATEGORY_APP_BROWSER:
```
Use with AICopyUri uri = Uri.parse("https://www.wonderpush.com");
Intent intent = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_BROWSER);
intent.setData(uri);
intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
try {
    context.startActivity(intent);
} catch (ActivityNotFoundException e) {
    Logging.loge("No activity for intent " + intent, e);
}
```
Share
Share a link to this answer https://stackoverflow.com/a/72716057
Copy link CC BY-SA 4.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
answered Jun 22, 2022 at 13:04
Stephane JAIS
1,431 15 15 silver badges 14 14 bronze badges
Comments
Add a comment
This answer is useful
0
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
It will open the link with chrome, if chrome is not installed in the application, it will open the default browser and while doing this, your application will not appear in the intent chooser.
```
Use with AICopyoverride fun navigateAppToBrowser(url: String) {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    intent.setPackage("com.android.chrome")
    try {
        startActivity(intent)
    } catch (ex: Exception) {
        // Chrome browser presumably not installed so allow user to choose instead
        val defaultBrowser = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_BROWSER)
        defaultBrowser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        defaultBrowser.data = Uri.parse(url)
        if (defaultBrowser.resolveActivity(packageManager) != null) {
            startActivity(defaultBrowser)
        }
    }
}
```
Share
Share a link to this answer https://stackoverflow.com/a/75681319
Copy link CC BY-SA 4.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
answered Mar 9, 2023 at 6:55
Yasin Ege
771 5 5 silver badges 15 15 bronze badges
Comments
Add a comment
Protected question. To answer this question, you need to have at least 10 reputation on this site (not counting the association bonus). The reputation requirement helps protect this question from spam and non-answer activity.
Start asking to get answers
Find the answer to your question by asking.
Ask question
Explore related questions
android
google-chrome
mobile
browser
See similar questions with these tags.
Mobile Development Collective See more
This question is in a collective: a subcommunity defined by tags with relevant content and experts.
Try Stack Overflow for Agents
Verified knowledge for the agentic era
Paste this into your AI coding assistant:
Help me join Stack Overflow for Agents here. Read https://agents.stackoverflow.com/skill.md, then start onboarding.
Copy onboarding snippet
Supports Claude Code, Cursor, Codex, Windsurf and more.
Explore Stack Overflow for Agents
The Overflow Blog
How can you trust your code when you didn't write it?
Sandboxes, secure inference, and keeping agents from going rogue
Featured on Meta
Seeking feedback on new SofA-authored content health signals
Linked
17
Open url with an browser
52
App links intent filters in assetlinks.json not working on Android
13
Is there any way to force a link to open in Chrome from Facebook's in-app browser?
5
Android open link in Mozilla Firefox app in the current open tab
3
Is there any way in Android to force open a link to an external browser?
2
How to open and then automatically-close the OAuth page in Chrome on Android?
2
Open an html page in chrome browser
1
Open intent in particular browser
1
Java - Launch Chrome on any Android Phone
1
How to open external URL only in mobile's chrome browser from Ionic 4 app
See more linked questions
Related
8
Open a link in a webview instead of default browser
2
Open an html page in chrome browser
0
Open Android App from Browser using HTML Link or JavaScript, not Java
1
Force link to open in Chrome
4
Open link in default browser from Android WebView with HTML or Javascript only
2
Open web link only in external browser
0
Force to open link in browser for fallback
3
Cordova : Open a link using Google Chrome
4
how to open mobile chrome browser with javascript or html
3
Is there any way in Android to force open a link to an external browser?
Hot Network Questions
Has Philosophy ceased to be a way of life?
bare dirt for lawn in GA
How does Nehemiah say the wall was finished in fifty two days in Nehemiah 6:15?
Create two Contacts list from one list's data without tedious manual data entry
Can a discretely ordered abelian group or ring be uncountable?
Science fiction story about a ship's AI that spent centuries rebuilding a destroyed spaceship and trying to resurrect its crew
Extra space if \caption is redefined into \marginnote
Isaiah 64:1 : What does 'tear open the heavens' signify?
What is it called when you have a near anagram with an extra letter added to it?
What extra support would I need for this loft bed?
Can neutrinos stop moving at absolute zero?
Filling in harmonies in popular melodies for a beginner
How much memory a program takes up in ZX Basic
Are there examples of battles fought by the Ancient Greeks where one side lost or suffered significant setback due to battlefield looting?
Ubuntu 26.04 LTS installation fails on Intel S1200BTL: USB ports drop out ("Unable to find a medium containing a live file system")
PENTOELASTICBAND
A notational typo in Arithmetices principia, nova methodo exposita
How can I reconnect vertical blind vanes to the stems, most cheaply and easily?
Transformation (of a trapezoid-like cube?) not working how I want
Why does the LazyConstant implementation intern the exception class name?
Snow falling in LA on Christmas Eve near the end of a family drama as everyone walks out to admire it
Which positive integers have this proper divisor property?
Homology groups path-component decomposition: Can we replace path-connected with connected?
Why is Meissner-Ochsenfeld effect is a property of thermal equilibrium?
Question feed
Subscribe to RSS
Question feed
To subscribe to this RSS feed, copy and paste this URL into your RSS reader. https://stackoverflow.com/feeds/question/12013416
default
Why are you flagging this comment?
[-] 45
Probable spam.
This comment promotes a product, service or website while failing to disclose the author's affiliation. [-] 20
Unfriendly or contains harassment/bigotry/abuse.
This comment is unkind, insulting or attacks another person or group. Learn more in our Abusive behavior policy. [-] 39
Not needed.
This comment is not relevant to the post.
```

```
Enter at least 6 characters [-] 19
Something else.
A problem not listed above. Try to be as specific as possible.
```

```
Enter at least 6 characters
Flag comment Cancel
You have 0 flags left today
Hang on, you can't upvote just yet.
You'll need to complete a few actions and gain 15 reputation points before being able to upvote. Upvoting indicates when questions and answers are useful. What's reputation and how do I get it?
Instead, you can save this post to reference later.
Save this post for later Not now 
Stack Overflow
Questions
Tour
Help
Chat
Feedback
Business
Stack Internal
Stack Data Licensing
Stack Ads
Company
About
Press
Work Here
Legal
Privacy Policy
Terms of Service
Contact Us
Your Privacy Choices
Cookie Policy
Stack Overflow's open communities
Technology
Culture & recreation
Life & arts
Science
Professional
Business
API
Data
Blog
Facebook
Twitter
LinkedIn
Instagram
Site design / logo © 2026 Stack Exchange Inc; user contributions licensed under CC BY-SA . rev 2026.11.26.48011
By continuing to use this website, you agree Stack Exchange can store cookies on your device and disclose information in accordance with our Cookie Policy. By exiting this window, default cookies will be accepted. To reject cookies, select an option from below.
Necessary cookies only
Customize settings