# Couple Widget frontend

This Expo app opens the Module 01 Login screen at `/`. Create Account is at `/create-account`. For the authentication integration checkpoint and design previews, see the [workspace guide](../docs/AI-WORKSPACE.md#module-01-authentication-frontend-checkpoint).

## Local development

Use Node.js and npm. The Phase 00.2 baseline uses Node.js 24.13.1, npm 11.8.0, Expo 58.1.4, Expo Router 58.1.1, React Native 0.88.2, React 19.3.0, TypeScript 6.0.3, and Reanimated 4.7.1.

Run these commands in `frontend/`. On Windows PowerShell, `npm.cmd` works with execution policies that block `npm.ps1`. Use `npm` on macOS or Linux.

| Command | Purpose |
| --- | --- |
| `npm.cmd ci` | Install the locked dependencies on a fresh setup. |
| `npm.cmd run web -- --localhost` | Start a loopback-only web development server. |
| `npm.cmd start` | Start Metro for a device or emulator on the local network. |
| `npm.cmd run lint` | Run the installed Expo ESLint preset on active source. |
| `npm.cmd run typecheck` | Check TypeScript without emitting files. |
| `npx.cmd --no-install expo config --type public` | Inspect the resolved public Expo config. |

The first Expo start generates typed-route declarations in `.expo/`. Set `EXPO_OFFLINE=1` in the shell if you want Expo CLI to skip its network checks during a local startup.

The workspace uses the approved ESLint 9 release with Expo's SDK 58 preset. npm reports that ESLint 9 is out of support.

Android native builds require a local JDK and Android SDK. iOS native builds require macOS with Xcode. There is no automated test runner configured for this phase. [Expo local development](https://docs.expo.dev/guides/local-app-development/)

## Temporary development identity

| Setting | Value |
| --- | --- |
| Display name | Couple Widget |
| Slug and scheme | `couple-widget` |
| Android package and iOS bundle identifier | `local.couplewidget.dev` |
| Version | `1.0.0` |

The identity, icons, system fonts, and neutral theme are temporary. Changing a native identifier later can create a separate app installation and data sandbox. Changing the URL scheme can invalidate development deep links.

## Environment and starter archive

Create Account on web defaults to `http://localhost:5000`. For Expo Go on a physical device, set `EXPO_PUBLIC_API_URL=http://<API-computer-LAN-IPv4>:5000` in `frontend/.env.local`, connect the device and computer to the same network, and reload the app. Set the same variable if web uses a different API address. Expo embeds `EXPO_PUBLIC_` values in the client bundle, so keep secrets out of them. See the [registration integration notes](../docs/AI-WORKSPACE.md#module-01-create-account-integration) and [Expo environment variables](https://docs.expo.dev/guides/environment-variables/).

The original demo routes, components, theme, demo assets, and reset script are under [archive/expo-starter](archive/expo-starter/). Their paths match their original paths under `frontend/`. To restore a specific demo file later, copy it from the archive and review its original imports and route effects first. The active project uses the Expo Router root at `src/app` and excludes the archive from lint and type checking.
