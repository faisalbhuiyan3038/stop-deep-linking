> Source: https://stackoverflow.com/questions/71065861/force-android-app-link-to-open-in-browser

react native - Force Android App Link to open in browser - Stack Overflow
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
Force Android App Link to open in browser
Ask Question
Asked 4 years, 9 months ago
Modified 3 years, 11 months ago
Viewed 5k times
This question shows research effort; it is useful and clear
1
This question does not show any research effort; it is unclear or not useful
Save this question. 
Show activity on this post.
We have a React Native app which shows our mobile website and adds some extra features.
Since Android 12 App links (like domain.com) always open our app: https://developer.android.com/training/app-links
This behaviour is not always desirable, for example in this scenario:
Customer is logged in and starts an order via their browser
Customer needs to pay via an app from their bank
After payment, the customer is redirected back to our website (domain.com/returnUrl)
Now the app is opened, instead of the browser, so the customer isn't logged-in and isn't allowed to view the page.
In this case, after payment started from the browser, we would like to redirect the customer back to the browser instead of the app.
Is there a way to open a link in the browser (ie. via domain.com/returnUrl?force-browser) instead of the app?
Related: Android App link - Open a url from app in browser without triggering App Link
react-native
android-app-links
Share
Share a link to this question https://stackoverflow.com/q/71065861
Copy link CC BY-SA 4.0
Short permalink to this question
Improve this question
Follow
Follow this question to receive notifications
asked Feb 10, 2022 at 13:19
user1255553
970 2 2 gold badges 15 15 silver badges 28 28 bronze badges
Add a comment |
3 Answers 3
Sorted by: Reset to default
Highest score (default)
Trending (recent votes count more)
Date modified (newest first)
Date created (oldest first)
This answer is useful
2
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
Based on this answer, I've created a RN Native Module and instead of using await Linking.openURL(url) you can just use the Native Module's exposed method to open Android App links.
I've followed the official RN tutorial to make an Android Native Module.
So in summary, first you will have to create a Java class file inside android/app/src/main/java/com/your-app-name/folder . I've named the module DefaultBrowserModule so the path is src/main/java/com/your-app-name/DefaultBrowserModule.java . Here's how it looks like:
```
Use with AICopypackage com.your-app-name;

import android.content.Intent;
import android.net.Uri;

import androidx.annotation.NonNull;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

public class DefaultBrowserModule extends ReactContextBaseJavaModule {
    private ReactApplicationContext _context;

    DefaultBrowserModule(ReactApplicationContext context) {
        super(context);
        this._context = context;
    }

    @NonNull
    @Override
    public String getName() {
        return "DefaultBrowserModule";
    }

    // This is the method that we're exposing
    @ReactMethod
    public void openUrl(String url) {
        Intent defaultBrowser = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_BROWSER);
        defaultBrowser.setData(Uri.parse(url));
        // Through ReactApplicationContext's current activty, start a new activity
        this._context.getCurrentActivity().startActivity(defaultBrowser);
    }
}
```
After that we'll have to register the module with React Native. That can be done by adding a new Java class file to the android/app/src/main/java/com/your-app-name/ folder. I've named mine DefaultBrowserPackage : src/main/java/com/your-app-name/DefaultBrowserPackage.java :
```
Use with AICopypackage com.your-app-name;

import androidx.annotation.NonNull;

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.uimanager.ViewManager;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class DefaultBrowserPackage implements ReactPackage {
    @NonNull
    @Override
    public List<NativeModule> createNativeModules(@NonNull ReactApplicationContext reactContext) {
        List<NativeModule> modules = new ArrayList<>();
        modules.add(new DefaultBrowserModule(reactContext));
        return modules;
    }

    @NonNull
    @Override
    public List<ViewManager> createViewManagers(@NonNull ReactApplicationContext reactContext) {
        return Collections.emptyList();
    }
}
```
The last step is to register the DefaultBrowserPackage inside of MainApplication.java ( android/app/src/main/java/com/your-app-name/MainApplication.java ). Locate ReactNativeHost's getPackages() method and add your package to the packages list
```
Use with AICopy@Override
protected List<ReactPackage> getPackages() {
  @SuppressWarnings("UnnecessaryLocalVariable")
  List<ReactPackage> packages = new PackageList(this).getPackages();
  // below DefaultBrowserPackage is added to the list of packages returned
  packages.add(new DefaultBrowserPackage());
  return packages;
}
```
Now we are ready to use it inside of JS. So wherever you want to use it, you can do it like this:
```
Use with AICopyimport { Linking, NativeModules, Platform } from 'react-native';

// DefaultBrowserModule should be equal to the return value of the getName() method
// inside of the src/main/java/com/your-app-name/DefaultBrowserModule.java class
const { DefaultBrowserModule } = NativeModules;

export const openUrl = async (url) => {
  if (Platform.OS === 'android') {
    DefaultBrowserModule.openUrl(url);
  } else {
    await Linking.openURL(url);
  }
};

// And then use it like this
await openUrl('https://my-app-link-domain.com');
```
Share
Share a link to this answer https://stackoverflow.com/a/72392915
Copy link CC BY-SA 4.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
edited Nov 30, 2022 at 13:35
answered May 26, 2022 at 13:49
Kapobajza
2,469 18 18 silver badges 22 22 bronze badges
10 Comments
Add a comment 
Mohsin
Mohsin Nov 30, 2022 at 10:33
After following all the steps shared above, I am getting this error. Possible Unhandled Promise Rejection (id: 0): TypeError: Cannot read property 'openUrl' of null
2022-11-30T10:33:28.303Z+00:00
0
Reply
Copy link 
Mohsin
Mohsin Nov 30, 2022 at 10:34
DefaultBrowserModule is null.
2022-11-30T10:34:16.693Z+00:00
0
Reply
Copy link 
Kapobajza
Kapobajza Nov 30, 2022 at 11:24
@Mohsin which version of RN do you use?
2022-11-30T11:24:48.717Z+00:00
0
Reply
Copy link 
Mohsin
Mohsin Nov 30, 2022 at 12:17
packages.add(new DefaultBrowserPackage()); was missing in Main Application.java. Please add these lines in your answer too.
2022-11-30T12:17:42.08Z+00:00
0
Reply
Copy link 
Mohsin
Mohsin Nov 30, 2022 at 12:21
One more thing, this thing works only with devices having chrome installed in them, if chrome browser is not installed, the app crashes with error no activity found to handle intent (act=android.intent.action.Main) android.intent.category.app_browser. I am trying that on amazon device.
2022-11-30T12:21:13.09Z+00:00
0
Reply
Copy link
Add a comment
This answer is useful
1
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
The best possible solution for that can be using android:pathPattern in android manifest. Basically you have to provide path pattern (a sort regex) to match the valid links.
Documentation for that can be found here. https://developer.android.com/guide/topics/manifest/data-element
Share
Share a link to this answer https://stackoverflow.com/a/74656127
Copy link CC BY-SA 4.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
answered Dec 2, 2022 at 12:54
Mohsin
463 1 1 gold badge 8 8 silver badges 24 24 bronze badges
1 Comment
Add a comment 
hlidka
hlidka Jun 30, 2023 at 0:25
Great solution. I could limit the deep lining just by adding an android:pathPrefix data element.
2023-06-30T00:25:47.333Z+00:00
0
Reply
Copy link
This answer is useful
0
This answer is not useful
Save this answer.
Loading when this answer was accepted… 
Show activity on this post.
Deep and universal linking happens on the operating level and it's hard to control the behavior of other app linking I think it should security breach as some apps try to override the deep link behaviors of another app.
Try to create your simple page with your custom URL https://my-domain.com which redirect to tour target URL without opening associated app.
Share
Share a link to this answer https://stackoverflow.com/a/71067172
Copy link CC BY-SA 4.0
Short permalink to this answer
Improve this answer
Follow
Follow this answer to receive notifications
answered Feb 10, 2022 at 14:44
BYIRINGIRO Emmanuel
5,147 1 1 gold badge 13 13 silver badges 17 17 bronze badges
2 Comments
Add a comment 
user1255553
user1255553 Feb 10, 2022 at 16:22
I'm afraid that doesn't work. Using a redirect (301) from https://my-redirect.com -> https://my-domain.com the link is still opened via the app instead of the browser.
2022-02-10T16:22:06.477Z+00:00
1
Reply
Copy link 
BYIRINGIRO Emmanuel
BYIRINGIRO Emmanuel Feb 10, 2022 at 16:36
The goal is to open a link in a browser then after a few seconds redirect to that original domain. There's no interference with device deep linking
2022-02-10T16:36:19.433Z+00:00
0
Reply
Copy link
Your Answer
Reminder: Answers generated by AI tools are not allowed due to Stack Overflow's artificial intelligence policy
Thanks for contributing an answer to Stack Overflow!
Please be sure to answer the question. Provide details and share your research!
But avoid …
Asking for help, clarification, or responding to other answers.
Making statements based on opinion; back them up with references or personal experience.
To learn more, see our tips on writing great answers.
Draft saved
Draft discarded
Sign up or log in
Sign up using Google
Sign up using Email and Password
Submit
Post as a guest
Name
Email
Required, but never shown
Post Your Answer Discard
By clicking “Post Your Answer”, you agree to our terms of service and acknowledge you have read our privacy policy.
Start asking to get answers
Find the answer to your question by asking.
Ask question
Explore related questions
react-native
android-app-links
See similar questions with these tags.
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
36
Android App link - Open a url from app in browser without triggering App Link
1
How do I open the deep link in mobile browser rather than mobile app in react native
Related
98
React Native - open links in browser
152
Open Url in default web browser
2
App linking not working. How to open app from web browser?
3
React Native Expo - Open my app from android browser when clicking a link
21
React-native open link in browser and return to app
1
Dynamic Links (Android App Links) not to prompt "open with" Android 6.0+
36
Android App link - Open a url from app in browser without triggering App Link
2
open link in specific browser(like IE) instead of default browser from react-native app?
1
How to open intent:// link in browser from webview on react native?
0
Setup app links on a react mobile application
Hot Network Questions
Emphasizing adverb instead of subject
Can laptop fans with the same A-Power part number have different specifications?
Can 浄 connote catharsis or emotional restoration?
Are there examples of battles fought by the Ancient Greeks where one side lost or suffered significant setback due to battlefield looting?
Transformation (of a trapezoid-like cube?) not working how I want
A cute geometry puzzle
Forest: box around tree with attached nodes
How to fix a case where an Intel B580 won't output BIOS but only prints the Windows Login Screen?
bare dirt for lawn in GA
Snow falling in LA on Christmas Eve near the end of a family drama as everyone walks out to admire it
If faith cannot be quantified, why did Jesus compare people's faith?
Each successive attacker is a more sophisticated creature/mutation than the last, adapting to overcome the crew's defenses
How to diplomatically handle increased expectations with no defined process changes to achieve them from (upper) management?
Filling in harmonies in popular melodies for a beginner
Science fiction story about a ship's AI that spent centuries rebuilding a destroyed spaceship and trying to resurrect its crew
How can I reconnect vertical blind vanes to the stems, most cheaply and easily?
Why would healing potions cause pain?
How does Nehemiah say the wall was finished in fifty two days in Nehemiah 6:15?
How do you find out how flexible or strict a workplace is when looking for a job?
Why is the Lindelöf property stated in terms of subcovers instead of open refinements?
What is it called when you have a near anagram with an extra letter added to it?
How much memory a program takes up in ZX Basic
Skylights removed and roof patched - insulating inside advice
Are Causal Inference estimations orthogonal to Statistical Learning prediction?
Question feed
Subscribe to RSS
Question feed
To subscribe to this RSS feed, copy and paste this URL into your RSS reader. https://stackoverflow.com/feeds/question/71065861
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