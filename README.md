# Focus

A focus and productivity ecosystem built around one real-time **focus session** that every device follows: a web app, a browser extension that blocks websites, and (planned) an Android app that blocks apps.

| Package | Purpose |
|---|---|
| `apps/web` | Vue 3 + Tailwind web app (timer, tasks, habits, blocklists, settings) |
| `apps/extension` | WXT (Manifest V3) extension that blocks websites during a focus phase |
| `packages/core` | Framework-free domain logic: session state machine, habits, tasks, blocklists |
| `packages/firebase` | Firestore access (live session, batched transitions, profile, progress) |
| `packages/i18n` | `en` and `pt-BR` messages shared by every app |
| `packages/ui-tokens` | Color themes (including colorblind-friendly ones) and text-size scales |
| `packages/ui` | Shared accessible Vue components and preferences |
| `infra/firebase` | Firestore security rules, emulator config and rules tests |

## Requirements

Node 22 or newer, pnpm 10, and a JRE 21 (the Firestore emulator needs `java` on `PATH`).

```bash
pnpm install
pnpm --filter @focus/ui-tokens build   # generates the theme CSS used by the apps
```

## Develop

```bash
pnpm --filter @focus/firebase-infra emulators   # Firestore + Auth emulators
pnpm --filter @focus/web dev                    # http://localhost:5173
pnpm --filter @focus/extension dev              # opens a browser with the extension loaded
```

Both apps read the root `.env*` files: `.env.development` targets the emulators; for a real project copy `.env.example` to `.env` and fill it in.

## Verify

```bash
pnpm i18n:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm --filter @focus/web e2e         # Playwright, includes axe checks in every theme
pnpm --filter @focus/extension e2e   # loads the built extension in Chromium and blocks a site
```

If an e2e run fails with `fetch failed`, a previous run left emulator processes behind: stop them (`pkill -f "firebase-tools|cloud-firestore-emulator"`) and retry.

## Set up the Firebase project

Required once per Firebase project; without it the apps sign in but every session update is rejected.

1. In the Firebase console open **Build > Firestore Database > Create database** (production mode). Without a database, writes fail with `PERMISSION_DENIED: Permission denied on the service`.
2. Enable **Authentication > Sign-in method** for Email/Password and Google.
3. Log in and deploy the security rules and indexes (the project id is in `infra/firebase/.firebaserc`):

```bash
cd infra/firebase && pnpm exec firebase login && pnpm run deploy:firestore
```

## Try the browser extension

`pnpm --filter @focus/extension build` produces `apps/extension/.output/chrome-mv3` against your real Firebase project (`.env`); `build:firefox` produces `firefox-mv3`. The `dev` scripts use the emulators instead.

- **Chrome, Edge, Brave:** open `chrome://extensions`, enable *Developer mode*, choose *Load unpacked* and select the `chrome-mv3` folder.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, choose *Load Temporary Add-on* and select `firefox-mv3/manifest.json` (temporary add-ons are removed when Firefox restarts).

Pin the extension, open its popup and sign in with your email and password, then start a session with a blocklist that contains a site (for example `example.com`). Visiting the site shows the block page; pausing releases it. In *Mindful pause* mode the page counts down before letting you in. A session started with a password lock asks for that password before the popup can pause or stop it.

**Always-blocked websites.** The *Blocklists* page (in the web app and on the phone) has an *Always blocked websites* section: the extension blocks these sites at all times, with no focus session, either strictly or with a mindful pause. An optional password protects the list: removing a site, loosening the mode, changing the password, or signing out of the extension asks for it. The list is stored in `users/{uid}/settings/standing`, so redeploy the Firestore rules before using it. Websites inside the phone's own browser are not covered; that needs the extension on a desktop browser.

## Deploy the web app to Cloudflare Pages

1. Push the repository to GitHub and open **Workers & Pages → Create → Pages → Connect to Git** in the Cloudflare dashboard.
2. Build command: `pnpm install --frozen-lockfile && pnpm --filter @focus/ui-tokens build && pnpm --filter @focus/web build`
3. Build output directory: `apps/web/dist`. Set `NODE_VERSION` to `24` and the root directory to the repository root.
4. Add the `VITE_FIREBASE_*` variables from `apps/web/.env.example` (these are public client settings, not secrets).
5. In the Firebase console add the `*.pages.dev` domain under **Authentication → Settings → Authorized domains**.
6. Deploy the rules as described in **Set up the Firebase project**.

`apps/web/public/_redirects` makes deep links fall back to `index.html`.

## Deploy the web app to Vercel

`vercel.json` at the repository root already sets the install and build commands, the output folder (`apps/web/dist`), the single-page fallback and cache headers.

1. Import the GitHub repository in Vercel and keep the root directory at the repository root. Under *Settings > General* set the Node.js version to 24.x.
2. Add the `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_APP_ID` environment variables (public client settings, as in `.env.example`), with `VITE_USE_EMULATOR` set to `false`.
3. In the Firebase console add your `*.vercel.app` domain (and any custom domain) under **Authentication > Settings > Authorized domains**.
4. Deploy the rules as described in **Set up the Firebase project**.

## Android app (sideloaded APK)

`apps/web` is wrapped with Capacitor; the Kotlin plugin in `packages/capacitor-focus-blocker` detects the foreground app (usage access by default, optional accessibility service), shows the strict or mindful block screen, and follows the shared session with the native Firestore SDK from a foreground service.

1. Install the Android SDK (Android Studio or the command-line tools) and JDK 21, and export `ANDROID_HOME` (or create `apps/web/android/local.properties` with `sdk.dir=...`).
2. Create an Android app with id `app.focus.mobile` in the Firebase console and save its `google-services.json` at `apps/web/android/app/google-services.json` (git-ignored). Enable Email/Password and Google sign-in. Google sign-in only works for builds whose signing certificate is registered: add the SHA-1 of the debug keystore (`keytool -list -v -keystore ~/.android/debug.keystore -storepass android`) and of the release keystore under **Project settings > Your apps > SHA certificate fingerprints**, then download `google-services.json` again.
3. Put the Firebase web settings and the optional release keystore details in `.env` (see `.env.example`).
4. `pnpm --filter @focus/web android:debug` builds `apps/web/android/app/build/outputs/apk/debug/app-debug.apk`; `android:release` builds the signed release APK. Install it with `adb install` or by opening the file on the phone.
5. In the app open **Android > App blocking** and grant each access. On Android 13 or newer, sideloaded apps also need **App info > Allow restricted settings** before the accessibility service can be enabled.

**Banking apps refuse to open (for example Nubank).** Banking apps treat any enabled accessibility service as a possible remote-control malware and refuse to run while one is on. Focus therefore detects apps with **Usage access** and only uses the accessibility service if you turn it on yourself. Grant *Usage access* and *Display over other apps*, then switch the *Accessibility service* off in the phone settings (the app warns you while it is on). Blocking keeps working through the usage-access detector, with up to about a second of extra delay. It can also be less reliable than the accessibility service. If a bank still refuses to run, remove it from your blocklists and Conscious pause apps, and add it under **Allowed during a phone lock** if needed. Some banks also object to overlay permissions: the last resort is to disable app blocking and revoke Focus's **Display over other apps**, without which blocking cannot work. The exact cause and compatibility vary by bank and device. See Android's [usage events documentation](https://developer.android.com/reference/android/app/usage/UsageStatsManager) and [accessibility service guidance](https://developer.android.com/guide/topics/ui/accessibility/views/service).

**Phone lock.** On the timer, *Lock with a password* starts a session that blocks either your blocklist apps or every app except calls, messages, the clock and the extras you pick under **Android > Allowed during a phone lock**. The password is typed at the start of each lock; only a salted PBKDF2 hash is stored in the session. Pausing or stopping from the web app or the extension needs it, and on the phone the lock screen offers *Unlock with password* (this opens the phone for that session only). Settings stays reachable, so the lock is friction rather than tamper-proof. Deploy the updated Firestore rules before using it (`cd infra/firebase && pnpm run deploy:firestore`).

**Conscious pause apps.** Under **Android > Conscious pause apps** pick apps that always ask you to stop and breathe before opening, even without a focus session; choosing *Continue* lets you in for five minutes.

The pure blocking rules are unit tested without the Android SDK: `pnpm --filter @focus/capacitor-focus-blocker test`.

**Session duration.** The timer lets you choose a duration for the next focus session without changing your saved defaults. Pomodoro breaks and cycles still follow the settings.

## Conventions

Releases use Semantic Release with [Conventional Commits](https://www.conventionalcommits.org/); pull request titles must follow the same format (for example `feat(extension): add mindful pause`). One root version is synced into the extension manifest and the Android build.
