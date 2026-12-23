# School ERP: Android app

React Native CLI 0.77, plain JavaScript (no TypeScript), Android only. One app with role-based experiences, following the design baseline in `../DESIGNAPP.md` (blue + white tokens, lucide icons, Roboto).

**Sign-in flow:** splash → sign in → choose a school (if the account has several) → choose a role (only when the server returns more than one, e.g. a teacher who is also a parent) → that role's bottom tabs. The chosen role is remembered per user and school (AsyncStorage) and re-checked against the server's roles every time. Switch role or school from **Profile**.

| Role | Bottom tabs | From Profile → More |
|---|---|---|
| Student | Home · Timetable · Homework · Results · Profile | Attendance, exam schedule, announcements, contact school |
| Parent | Home · Attendance · Fees · Messages (school notices) · Profile | Results, homework, timetable, exam schedule, leave requests, contact school |
| Teacher | Home · Classes · Attendance · Homework · Profile | Marks entry, timetable, notices, student leave requests, my leave |
| Administrator (owner, admin, principal) | Home (menu) · Fee dashboard · Attendance · Students · Profile | Dashboard, payments, collect fee, teachers and staff, academic calendar, HR payroll, subscription, student leave requests, notices, my leave |
| Office staff (accountant, staff) | Home (fees today, notices; points to the web app) · Profile | Notices, my leave |

Tabs hide themselves when the school's plan or the member's permissions don't include that module. The redesign is delivered in milestones. All four milestones are done: 1 (design system, sign-in, role selection, shell, notifications, profile), 2 (student), 3 (parent) and 4 (teacher and office staff).

**Student:** Home answers “what do I need to do today?” (identity card, today’s attendance/classes/pending homework, the next classes, three homework items, upcoming exams, latest announcements). Timetable is a day-by-day timeline with breaks, free periods and the current/next class highlighted. Homework lists pending (due today or later) and past items with a detail screen; there is no online submission because the backend has none. Results show the exam selector and subject-wise marks exactly as the server published them; the client never computes grades or pass/fail. Attendance shows the server's summary, a month calendar (status letters as well as colour) and day remarks.

**Parent:** Home answers “how is my child doing, and what needs my attention?” (child card with switcher, today's attendance, attendance %, fees due, pending homework, overdue/next-due reminder, latest result, the child's next classes, announcements, recent alerts). The child switcher lists only children the server links to the parent; the last choice is remembered on the device and re-checked against that list. Switching child clears every child-specific screen's data before loading the new child's, so two children's data never mix. Fees show the server's totals, pending fees to select for online payment, all fees with fee-head detail, and payment history with receipts; a payment is shown as successful only after the server verifies it. Messages is read-only (the backend has school notices, not chat) with a link to the school's contact details. Leave requests use day steppers (no invalid ranges), show a request reference, the status and the school's remark.

**Administrator:** owners, school admins and principals sign in to a menu of ten areas: Dashboard, Fee dashboard, Attendance, Payments, Collect fee, Students, Teachers and staff, Academic calendar, HR payroll and Subscription. Each area appears only when the member's permissions include it (a principal, for example, has no fee collection, payroll or subscription). Dashboard: active students and staff, today's attendance and classes submitted, pending leave requests, fee collection, outstanding and overdue, and the next 30 days of the calendar. Collect fee: find the student, choose invoices and amounts (never more than the balance), method and reference, review, record; the receipt comes from the server, and a retry sends the same idempotency key, so a payment is never recorded twice. If the balance changed meanwhile (`BALANCE_CHANGED`) the latest balances are reloaded. Attendance uses the same register screens as teachers, for every class. Students and staff are searchable lists with detail pages (parents with a call button, fee and attendance summary; employment record and teaching load). Calendar, payroll and subscription are read-only on the phone; setting them up stays on the web app.

**Teacher:** Home answers “what classes and tasks do I have today?” (profile summary, today's periods with class, room and student count, permission-aware quick actions, attendance not yet submitted, exams open for marks entry, latest notices). Classes lists the teacher's sections (class teacher and subject assignments) with a student list and a basic student page (roll and admission number, attendance summary; no parent contacts). Attendance: pick a date (never in the future) and a class, set each student with large labelled buttons, “Mark all present” keeps exceptions already chosen, review the counts and exceptions, then submit. Leaving with unsaved changes asks first, saving can't be sent twice, and the save carries the register version that was loaded, so if someone else saved in the meantime the app says so instead of overwriting (`ATTENDANCE_CHANGED`). Homework: upcoming / past due / cancelled lists, create and edit (class and subject from the teacher's assignments; class teachers can use every subject of their class), cancel with a reason, delete. Marks entry: exam → your classes and papers with progress → per-student marks with a numeric keyboard, Present/Absent/Exempt, the maximum shown and enforced, a review step, and the server's confirmed “X of Y entered”; grades are never calculated on the phone. Timetable shows free periods when all the teacher's classes share one bell schedule. My leave (also for office staff) shows the balance, applies for leave and lists requests with their decision.

## Code layout
- `src/theme/`: colour, type, spacing and radius tokens.
- `src/components/common/`: shared, presentation-only components: AppScreen, AppButton, AppTextInput, StatusChip, InfoCard, StatCard, ListRow, EmptyState, ErrorState, SkeletonLoader, FilterChips, SearchInput, WelcomeHeader, BottomSheet, DayStepper, OfflineBanner.
- `src/app/`: `AppNavigator.js` (auth → school → role → tabs) and `navigationConfig.js` (tabs per role).
- `src/features/`: screens by role: `auth/`, `shared/` (notifications, profile, announcements, contact school), `family/FamilyContext.js` (selected child, child switcher), `student/` (also used by parents for timetable, homework, results and attendance), `parent/` (home, fees and payment, messages, leave), `teacher/` (home, classes, attendance, homework, marks, timetable; pure helpers in `teaching.js`), `staff/` (office home, my leave), `admin/` (administrator menu in `menu.js`, dashboard, fees and fee collection, students, staff, calendar, payroll, subscription).
- `src/app/useUnsavedGuard.js`: asks before leaving a form with unsaved changes.
- `src/services/connectivity.js`: the offline banner shows when the API can't be reached.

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
npm test         # unit tests: API client tokens, formatting, timetable helpers, data reset on child switch, attendance/marks helpers
cd android && ./gradlew assembleDebug   # debug APK
```

## Not included yet
- **Push notifications (FCM):** the backend can send push (Phase 11: `POST /devices` registers a token, set `FCM_SERVICE_ACCOUNT` on the server). The app does not register for push yet: that needs `@react-native-firebase/messaging` and your Firebase project’s `google-services.json`, without which the Android build fails. Alerts already reach the app through the in-app inbox.
- **Homework submissions and attachments:** teachers set homework (backend `/homework`); students and parents read it (`/portal/homework`). Uploading work is not supported yet.
- **Teacher messaging:** teachers read school notices only. Teachers can draft announcements on the web, but sending needs `communication.send`, which the teacher role doesn't have, and there is no parent chat in the backend.
- **Date picker:** dates are chosen with previous/next-day steppers; there is no calendar picker library in the app.
- **Release signing:** create a keystore and configure `android/app/build.gradle` before publishing to Play Store. The template signs release builds with the debug key.
