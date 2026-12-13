# My AI Girlfriend — Setup, Firebase, Gemini API & Mobile APK Build Guide

## 1. Architecture Overview
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 (responsive mobile-first thumb navigation & desktop layout, light/dark modes).
- **Backend Proxy**: Node.js + Express (`server.ts`) hosting all `@google/genai` SDK calls safely server-side (`GEMINI_API_KEY` never leaves the server).
- **Database & Auth**: Firebase Authentication (Google, Email/Password, Phone OTP) + Cloud Firestore (`firebase-applet-config.json`, `firestore.rules`).

---

## 2. Firebase Configuration Instructions
1. **Project**: Provisioned under Firebase project `green-journal-3g33w` (database `ai-studio-22b13837-c9e7-4fe4-b0cf-df0586ea14f1`).
2. **Google Sign-In**: Enabled automatically for this app.
3. **Email/Password & Phone OTP**:
   - Visit Firebase Console -> **Authentication** -> **Sign-in method**.
   - Enable **Email/Password** (and Passwordless/Reset flows).
   - Enable **Phone** and configure reCAPTCHA / test phone numbers as needed.
4. **Security Rules**:
   - Rules are defined in `firestore.rules` and verified with `@firebase/eslint-plugin-security-rules`.
   - Every collection (`/users/{uid}`, `/users/{uid}/private/contact`, `/users/{uid}/memories`, `/users/{uid}/messages`, `/users/{uid}/assistantItems`) is strictly owner-only (`request.auth.uid == userId`).

---

## 3. Gemini API Integration Instructions
1. Set `GEMINI_API_KEY` in the **Settings > Secrets** panel (or `.env` for local runs).
2. Server endpoints in `server.ts`:
   - `POST /api/companion/chat` -> `gemini-4-hydrogen` (structured emotional tone, memory extraction, multilingual Urdu/Pashto/Hindi/English responses, and permission-gated Mobile Assistant actions).
   - `POST /api/companion/tts` -> `gemini-3.8-flash-lite-tts` (`v1beta`, `responseModalities: ["AUDIO"]`, female voices `Kore` / `Zephyr`, WAV output).
   - `POST /api/companion/transcribe` -> `gemini-3.5-transcribe` (multilingual speech transcription fallback).
   - `POST /api/companion/search` -> `gemini-4-hydrogen` with `googleSearch` grounding.

---

## 4. Packaging as Android APK & iOS App (Capacitor)
Because this app uses a server-side Express API for Gemini calls, deploy the backend to Cloud Run / Node hosting (`npm run build && npm start`) and point Capacitor to your hosted URL, or bundle static assets with API proxy URL:

```bash
# 1. Build the production web bundle
npm run build

# 2. Install Capacitor CLI & Android/iOS platforms
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap init "My AI Girlfriend" "com.example.myaigirlfriend" --web-dir=dist

# 3. Add Android and sync web assets
npx cap add android
npx cap sync android

# 4. Build Debug or Release APK via Gradle
cd android
./gradlew assembleDebug
# Output APK: android/app/build/outputs/apk/debug/app-debug.apk

# Release APK (signed with your keystore):
./gradlew assembleRelease
```

For iOS:
```bash
npx cap add ios
npx cap sync ios
npx cap open ios
```
In Android `AndroidManifest.xml` and iOS `Info.plist`, ensure `RECORD_AUDIO`, `CAMERA`, and `INTERNET` permissions are declared for voice and video calls.
