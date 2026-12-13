# Test builds (TestFlight and Google Play internal testing)

Everything in the app is ready for test builds. What's left needs Reehan's own accounts, in
this order. Each step names what to send back, if anything. Never commit keys or the Firebase
files: they are listed in `.gitignore`.

## 1. Accounts

| Account | Cost | Used for |
| --- | --- | --- |
| Expo (expo.dev) | Free plan is enough to start | Building the iOS and Android apps in the cloud (EAS Build), push notifications |
| Apple Developer Program | USD 99 a year | TestFlight and the App Store |
| Google Play Console | USD 25 once | Internal testing and Google Play |
| Firebase (Blaze plan) | Pay as you go; small tests usually cost nothing | Sign-in, data, photos, matching and chat functions |
| Meta for Developers | Free | Login with Facebook |

## 2. Firebase project

1. Create the project, then turn on Authentication with Google, Facebook and Phone.
2. Turn on Firestore and Storage, and switch the project to the Blaze plan. Set a budget alert,
   for example USD 5.
3. Add an iOS app (bundle id `com.reyva.app`) and an Android app (package `com.reyva.app`).
   Download `GoogleService-Info.plist` and `google-services.json` and put them in `firebase/`.
4. Deploy the rules, indexes and functions:
   `npx firebase deploy --only firestore,storage,functions --project <project-id>`.
5. Team pages (Firebase Hosting): `npx firebase deploy --only hosting --project <project-id>`.
   ID review is at `/`, the Discover admin at `/admin/`. Add Google accounts from `functions/`
   with a service account key: `GOOGLE_APPLICATION_CREDENTIALS=key.json npm run admin -- add
   someone@example.com` (Discover admins) or `npm run reviewer -- add …` (ID reviewers). They
   sign out and in again on the page for it to apply.

## 3. Expo project

1. `npx eas-cli login`, then `npx eas-cli init`. This prints the project id.
2. Set `EAS_PROJECT_ID` to that id when building, along with the sign-in values listed at the
   top of `app.config.ts`: `GOOGLE_IOS_URL_SCHEME`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`,
   `FACEBOOK_APP_ID` and `FACEBOOK_CLIENT_TOKEN`. On expo.dev, add them under the
   project's Environment variables, so cloud builds see them.
3. Upload `firebase/GoogleService-Info.plist` and `firebase/google-services.json` as EAS
   file environment variables (they are not in git).

## 4. Push notifications

- **iOS:** `npx eas-cli credentials` → iOS → Push Notifications: let EAS create the Apple
  push key.
- **Android:** in Firebase → Project settings → Service accounts, generate a private key, then
  upload it on expo.dev → Credentials → Android → FCM V1 service account key.

## 5. Build and send to testers

| Goal | Command |
| --- | --- |
| iPhone: TestFlight | `npx eas-cli build -p ios --profile production`, then `npx eas-cli submit -p ios` |
| Android: Play internal testing | `npx eas-cli build -p android --profile production`, then `npx eas-cli submit -p android` (the first upload must be done by hand in Play Console) |
| Android APK to share directly | `npx eas-cli build -p android --profile preview` |
| Development build (for testing changes quickly) | `npx eas-cli build --profile development` |

Version numbers go up by themselves on every production build.

## Before the stores review it

- Final Terms & Conditions and Privacy Policy text, plus a public Privacy Policy web page.
- A way for the Reyva team to review reports within 24 hours (Firestore `reports`).
- Screenshots and the store descriptions.
