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

## Deploy the web app to Cloudflare Pages

1. Push the repository to GitHub and open **Workers & Pages → Create → Pages → Connect to Git** in the Cloudflare dashboard.
2. Build command: `pnpm install --frozen-lockfile && pnpm --filter @focus/ui-tokens build && pnpm --filter @focus/web build`
3. Build output directory: `apps/web/dist`. Set `NODE_VERSION` to `24` and the root directory to the repository root.
4. Add the `VITE_FIREBASE_*` variables from `apps/web/.env.example` (these are public client settings, not secrets).
5. In the Firebase console add the `*.pages.dev` domain under **Authentication → Settings → Authorized domains**.
6. Deploy the rules with `firebase deploy --only firestore:rules --config infra/firebase/firebase.json`.

`apps/web/public/_redirects` makes deep links fall back to `index.html`.

## Android app (sideloaded APK)

`apps/web` is wrapped with Capacitor; the Kotlin plugin in `packages/capacitor-focus-blocker` detects the foreground app (accessibility service, usage-access fallback), shows the strict or mindful block screen, and follows the shared session with the native Firestore SDK from a foreground service.

1. Install the Android SDK (Android Studio or the command-line tools) and JDK 21, and export `ANDROID_HOME` (or create `apps/web/android/local.properties` with `sdk.dir=...`).
2. Create an Android app with id `app.focus.mobile` in the Firebase console and save its `google-services.json` at `apps/web/android/app/google-services.json` (git-ignored). Enable Email/Password and Google sign-in.
3. Put the Firebase web settings and the optional release keystore details in `.env` (see `.env.example`).
4. `pnpm --filter @focus/web android:debug` builds `apps/web/android/app/build/outputs/apk/debug/app-debug.apk`; `android:release` builds the signed release APK. Install it with `adb install` or by opening the file on the phone.
5. In the app open **Android > App blocking** and grant each access. On Android 13 or newer, sideloaded apps also need **App info > Allow restricted settings** before the accessibility service can be enabled.

The pure blocking rules are unit tested without the Android SDK: `pnpm --filter @focus/capacitor-focus-blocker test`.

## Conventions

Releases use Semantic Release with [Conventional Commits](https://www.conventionalcommits.org/); pull request titles must follow the same format (for example `feat(extension): add mindful pause`). One root version is synced into the extension manifest and the Android build.
