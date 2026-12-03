# School ERP: Android app

React Native CLI 0.77, plain JavaScript (no TypeScript), Android only. One app with role-based navigation:

| Role | Tabs | Also |
|---|---|---|
| Parent | Home (child card, today’s attendance, fee due, notices) · Fees (select invoices, pay online, receipts) · Attendance · Results | Timetable, leave requests, notifications, account |
| Student | Home · Attendance · Results | Timetable, notifications, account |
| Teacher | Home (sections to mark, today’s classes, my classes) · Attendance (mark all present, then exceptions) · Timetable | Leave requests to review, notifications, account |
| Other staff | A short summary that points to the web app | Notifications, account |

Parents with several children switch between them with chips at the top of each screen.

## Run on an emulator or phone

```bash
# 1. backend (from backend/)
npm run dev                         # API on http://localhost:5000
# 2. app (from mobile/)
npm install
npm start                           # Metro bundler
npm run android                     # builds and installs on the running emulator / connected phone
```

The API address is set in `src/config.js`:
- **Emulator:** `http://10.0.2.2:5000/api/v1` (the default for debug builds).
- **Physical phone on the same Wi-Fi:** your computer’s LAN IP, e.g. `http://192.168.1.20:5000/api/v1`. Also run `adb reverse tcp:8081 tcp:8081` for Metro over USB.
- **Release builds** must point to your HTTPS domain. Cleartext HTTP is allowed in debug builds only.

Demo logins (after `npm run seed` in backend/, password `Password@123`): `parent@greenwood.local`, `student@greenwood.local`, `teacher@greenwood.local`.

## Security
- **Login** uses `client: "mobile"`.
- **Refresh token:** stored in the Android Keystore through `react-native-keychain`, readable only on this device after first unlock.
- **Access token:** kept in memory only.
- **Refresh rules:** an expired access token triggers one refresh, then the request is retried. Only one refresh runs at a time, because the API revokes a session if a refresh token is reused.
- **Sign-out** revokes the session on the server and clears the keychain entry.
- **Server checks:** the app shows or hides features from the user’s effective permissions, but the server enforces every rule.

## Online fee payment
The parent selects invoices. The app asks the API to create a Razorpay order, where the server works out the amount. Razorpay Checkout then opens in a WebView, and UPI apps open through Android intents. The result is verified by `/portal/fees/orders/verify` before “Payment successful” is shown. If the phone loses connection after paying, the school’s Razorpay webhook still records the payment exactly once.

## Checks

```bash
npm run lint     # JavaScript-only ESLint config (.eslintrc.js)
npm test         # unit tests: API client token handling, formatting
cd android && ./gradlew assembleDebug   # debug APK
```

## Not included yet
- **Push notifications (FCM):** the backend can send push (Phase 11: `POST /devices` registers a token, set `FCM_SERVICE_ACCOUNT` on the server). The app does not register for push yet: that needs `@react-native-firebase/messaging` and your Firebase project’s `google-services.json`, without which the Android build fails. Alerts already reach the app through the in-app inbox.
- **Homework:** no backend module yet.
- **Release signing:** create a keystore and configure `android/app/build.gradle` before publishing to Play Store. The template signs release builds with the debug key.
