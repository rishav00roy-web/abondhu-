# Abondhu Android app

A small Android app (package `com.abondhu.app`) that opens **https://abondhu.com** full screen. It is a
*Trusted Web Activity* (TWA), the way Google recommends for turning a website into an Android app: the
app is a thin shell and the phone's Chrome shows the live site inside it, without the address bar.

## How it works

- **The site is the app.** Every change merged to `main` and deployed to abondhu.com shows up in the
  app straight away. No app update is needed for new pages, prices, text or fixes.
- **Full screen, no address bar.** The app says it belongs to `https://abondhu.com`
  (`res/values/strings.xml`), and the site says it trusts the app's signing key
  (`src/app/.well-known/assetlinks.json/route.ts`). When both match, Chrome hides its bar.
  If they don't match (wrong key), the app still works but shows a small address bar.
- **Logins** (Google, email code) work as on the website, because it is real Chrome, not a WebView.
- **abondhu.com links** (for example from WhatsApp) open in the app once it is installed.
- It needs Chrome (or another browser that supports TWAs, like Edge or Samsung Internet) on the phone.
  Almost every Android phone has Chrome. Android 5.0 or newer.

## Building

GitHub builds it: `.github/workflows/android.yml` runs on every push that changes `android/`, and can be
started by hand (Actions → Android app → Run workflow).

- **Signed build** (needs the two secrets below): `abondhu.apk` (to install directly) and `abondhu.aab`
  (for Google Play), both in the run's artifacts. On `main` the APK is also published as a GitHub
  release; the newest is always at
  https://github.com/rishav00roy-web/abondhu-/releases/latest/download/abondhu.apk
- **Without the secrets**: only `abondhu-test.apk`, signed with a throwaway debug key. Fine for a quick
  look, but it shows the address bar and can't be updated by later signed builds (uninstall it first).

### Signing key (GitHub secrets)

Settings → Secrets and variables → Actions → New repository secret:

| Name | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | the keystore file, base64-encoded (one long line) |
| `ANDROID_KEYSTORE_PASSWORD` | the keystore password (also the key password; key alias `abondhu`) |

Keep a copy of the keystore and password somewhere safe outside GitHub (secrets can't be read back).
**Every update must be signed with the same key**: phones refuse to install an update signed with a
different one. Never commit the keystore (`android/.gitignore` blocks `*.keystore` and `*.jks`).

Its SHA-256 fingerprint (also in the site's assetlinks.json):
`00:09:C3:ED:39:8E:4B:B4:90:B2:E6:C3:19:49:8D:E2:5D:0A:9E:FC:29:BD:5B:D5:7C:39:2A:7B:A8:EE:32:EC`

## Installing the APK

On the phone: download `abondhu.apk`, open it, allow "Install unknown apps" for the browser or file
manager when asked, then Install. Updates install over the old version the same way.

## Google Play (later)

1. Create a Google Play developer account (one-time fee) and a new app.
2. Upload `abondhu.aab` from a signed build. With Play App Signing (the default), Google re-signs the app.
3. Copy the **App signing key certificate** SHA-256 from Play Console → Test and release → App integrity,
   and add it as a second fingerprint in `src/app/.well-known/assetlinks.json/route.ts`. Otherwise the
   Play version shows the address bar.
4. Each new upload needs a higher version code; builds use the workflow run number, so that is automatic.

## Changing the app itself

Only needed for the shell, not the content: name and start address (`res/values/strings.xml`), colours
(`res/values/colors.xml`, same as the site's `theme_color`), icons (`res/mipmap-*`, made from
`public/icons/icon-512.png`) and the splash image (`res/drawable-xxxhdpi/splash.png`).
