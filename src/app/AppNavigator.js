import { useCallback, useEffect, useRef, useState } from 'react';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '../auth/AuthContext';
import { FullScreenLoader } from '../components/common';
import { colors, type } from '../theme';
import { SignInScreen, ForgotPasswordScreen, SelectSchoolScreen, SelectRoleScreen, StartupOfflineScreen } from '../features/auth/AuthScreens';
import { NotificationsScreen } from '../features/shared/NotificationsScreen';
import { ProfileScreen, ChangePasswordScreen } from '../features/shared/ProfileScreens';
import { MarkAttendanceScreen, LeaveReviewScreen } from '../features/teacher/AttendanceScreens';
import { ClassDetailScreen, StudentDetailScreen } from '../features/teacher/ClassesScreens';
import { HomeworkFormScreen, TeacherHomeworkDetailScreen } from '../features/teacher/TeacherHomeworkScreens';
import { MarksEntryScreen, MarksExamsScreen, MarksSectionsScreen } from '../features/teacher/MarksScreens';
import { TeacherTimetableScreen } from '../features/teacher/TeacherTimetableScreen';
import { MyLeaveScreen } from '../features/staff/MyLeaveScreen';
import { FamilyProvider } from '../features/family/FamilyContext';
import { HomeworkDetailScreen, HomeworkListScreen } from '../features/student/HomeworkScreens';
import { ExamScheduleScreen, ResultsScreen } from '../features/student/ResultsScreens';
import { TimetableScreen } from '../features/student/TimetableScreen';
import { PayScreen, ReceiptScreen } from '../features/parent/FeesScreens';
import { LeaveScreen } from '../features/parent/LeaveScreen';
import { ContactSchoolScreen } from '../features/shared/ContactSchoolScreen';
import { AttendanceScreen } from '../features/student/AttendanceScreen';
import { AnnouncementsScreen } from '../features/shared/AnnouncementsScreen';
import { AdminDashboardScreen } from '../features/admin/AdminHomeScreens';
import { CollectFeeScreen, PaymentsScreen } from '../features/admin/AdminFeeScreens';
import { AdminStudentDetailScreen, ParentDetailScreen, ParentsScreen, StaffDetailScreen, StaffScreen } from '../features/admin/AdminPeopleScreens';
import { ReportsScreen } from '../features/admin/AdminReportsScreen';
import { CalendarScreen, PayrollRunScreen, PayrollScreen, SubscriptionScreen } from '../features/admin/AdminOfficeScreens';
import { roleConfig, PROFILE_TAB } from './navigationConfig';
import { PushBanner } from './PushBanner';
import { api } from '../api/client';
import { listenForPush, registerPush } from '../services/push';
import { pushTarget } from '../services/notificationRouting';

const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef();
const Tabs = createBottomTabNavigator();

const navTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: colors.accent, background: colors.background, card: colors.surface, text: colors.textPrimary, border: colors.border, notification: colors.danger },
};

/** Standard stack header: white bar, bold title, back action. */
export const headerOptions = {
  headerStyle: { backgroundColor: colors.surface },
  headerTitleStyle: { ...type.sectionTitle, fontSize: 18, fontWeight: '700' },
  headerTintColor: colors.primary,
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.background },
};

/** Profile tab with the role's secondary destinations. */
function ProfileTab(props) {
  const auth = useAuth();
  return <ProfileScreen {...props} links={roleConfig[auth.experience].links(auth).filter(Boolean)} />;
}

function RoleTabs() {
  const auth = useAuth();
  const tabs = roleConfig[auth.experience].tabs.filter((t) => t.show(auth));
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => {
        const t = [...tabs, PROFILE_TAB].find((x) => x.name === route.name);
        const Icon = t.icon;
        return {
          ...headerOptions,
          title: t.title,
          tabBarIcon: ({ color, focused }) => <Icon size={22} color={color} strokeWidth={focused ? 2.4 : 2} />,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
          tabBarStyle: { minHeight: 64, paddingTop: 6, borderTopColor: colors.border, backgroundColor: colors.surface },
          tabBarItemStyle: { minHeight: 48 },
          tabBarAccessibilityLabel: t.title,
        };
      }}
    >
      {tabs.map((t) => <Tabs.Screen key={t.name} name={t.name} component={t.component} options={{ ...(t.name === 'Home' ? { title: auth.tenant?.school?.name || 'Home', tabBarLabel: 'Home' } : null), ...t.options }} />)}
      <Tabs.Screen name={PROFILE_TAB.name} component={ProfileTab} />
    </Tabs.Navigator>
  );
}

function RoleStack() {
  const auth = useAuth();
  const cfg = roleConfig[auth.experience];
  const family = auth.experience === 'parent' || auth.experience === 'student';
  const stack = (
    <Stack.Navigator screenOptions={headerOptions}>
      <Stack.Screen name="Main" component={RoleTabs} options={{ headerShown: false }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} initialParams={{ routes: cfg.notificationRoutes }} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: 'Change password' }} />
      <Stack.Screen name="Notices" component={AnnouncementsScreen} options={{ title: family ? 'Announcements' : 'Notices' }} />
      {family && (
        <>
          <Stack.Screen name="ContactSchool" component={ContactSchoolScreen} options={{ title: 'Contact school' }} />
          <Stack.Screen name="HomeworkDetail" component={HomeworkDetailScreen} options={{ title: 'Homework' }} />
          <Stack.Screen name="ExamSchedule" component={ExamScheduleScreen} options={{ title: 'Exam schedule' }} />
        </>
      )}
      {auth.experience === 'parent' && (
        <>
          <Stack.Screen name="Pay" component={PayScreen} options={{ title: 'Secure payment' }} />
          <Stack.Screen name="Receipt" component={ReceiptScreen} options={{ title: 'Receipt' }} />
          <Stack.Screen name="FamilyResults" component={ResultsScreen} options={{ title: 'Results' }} />
          <Stack.Screen name="FamilyHomework" component={HomeworkListScreen} options={{ title: 'Homework' }} />
          <Stack.Screen name="FamilyTimetable" component={TimetableScreen} options={{ title: 'Timetable' }} />
          <Stack.Screen name="Leave" component={LeaveScreen} options={{ title: 'Leave requests' }} />
        </>
      )}
      {auth.experience === 'student' && (
        <Stack.Screen name="Attendance" component={AttendanceScreen} options={{ title: 'Attendance' }} />
      )}
      {auth.experience === 'teacher' && (
        <>
          <Stack.Screen name="MarkAttendance" component={MarkAttendanceScreen} options={({ route }) => ({ title: route.params?.title || 'Mark attendance' })} />
          <Stack.Screen name="LeaveReview" component={LeaveReviewScreen} options={{ title: 'Student leave requests' }} />
          <Stack.Screen name="ClassDetail" component={ClassDetailScreen} options={({ route }) => ({ title: route.params?.title || 'Class' })} />
          <Stack.Screen name="StudentDetail" component={StudentDetailScreen} options={{ title: 'Student' }} />
          <Stack.Screen name="TeacherHomeworkDetail" component={TeacherHomeworkDetailScreen} options={{ title: 'Homework' }} />
          <Stack.Screen name="HomeworkForm" component={HomeworkFormScreen} options={({ route }) => ({ title: route.params?.id ? 'Edit homework' : 'Add homework' })} />
          <Stack.Screen name="Marks" component={MarksExamsScreen} options={{ title: 'Marks entry' }} />
          <Stack.Screen name="MarksSections" component={MarksSectionsScreen} options={({ route }) => ({ title: route.params?.title || 'Marks entry' })} />
          <Stack.Screen name="MarksEntry" component={MarksEntryScreen} options={({ route }) => ({ title: route.params?.title || 'Enter marks' })} />
          <Stack.Screen name="TeacherTimetable" component={TeacherTimetableScreen} options={{ title: 'My timetable' }} />
        </>
      )}
      {auth.experience === 'admin' && (
        <>
          <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} options={{ title: 'Dashboard' }} />
          <Stack.Screen name="Payments" component={PaymentsScreen} options={{ title: 'Payments' }} />
          <Stack.Screen name="CollectFee" component={CollectFeeScreen} options={{ title: 'Collect fee' }} />
          <Stack.Screen name="Receipt" component={ReceiptScreen} options={{ title: 'Receipt' }} />
          <Stack.Screen name="AdminStudentDetail" component={AdminStudentDetailScreen} options={({ route }) => ({ title: route.params?.title || 'Student' })} />
          <Stack.Screen name="Parents" component={ParentsScreen} options={{ title: 'Parents' }} />
          <Stack.Screen name="ParentDetail" component={ParentDetailScreen} options={({ route }) => ({ title: route.params?.title || 'Parent' })} />
          <Stack.Screen name="Reports" component={ReportsScreen} options={{ title: 'Reports and analytics' }} />
          <Stack.Screen name="Staff" component={StaffScreen} options={{ title: 'Teachers and staff' }} />
          <Stack.Screen name="StaffDetail" component={StaffDetailScreen} options={({ route }) => ({ title: route.params?.title || 'Staff member' })} />
          <Stack.Screen name="Calendar" component={CalendarScreen} options={{ title: 'Academic calendar' }} />
          <Stack.Screen name="Payroll" component={PayrollScreen} options={{ title: 'HR payroll' }} />
          <Stack.Screen name="PayrollRun" component={PayrollRunScreen} options={({ route }) => ({ title: route.params?.title || 'Payroll' })} />
          <Stack.Screen name="Subscription" component={SubscriptionScreen} options={{ title: 'Subscription' }} />
          <Stack.Screen name="MarkAttendance" component={MarkAttendanceScreen} options={({ route }) => ({ title: route.params?.title || 'Mark attendance' })} />
          <Stack.Screen name="LeaveReview" component={LeaveReviewScreen} options={{ title: 'Student leave requests' }} />
        </>
      )}
      {(auth.experience === 'teacher' || auth.experience === 'staff' || auth.experience === 'admin') && <Stack.Screen name="MyLeave" component={MyLeaveScreen} options={{ title: 'My leave' }} />}
    </Stack.Navigator>
  );
  return family ? <FamilyProvider>{stack}</FamilyProvider> : stack;
}

/**
 * Splash → sign in → school → role → role navigation. Each step is decided from the server's
 * session data; a stored role is only a preference.
 */
/**
 * Push notifications: register this device once per signed-in user, and open tapped
 * notifications once the role's screens are mounted (a tap can arrive before sign-in finishes,
 * so it waits). Messages arriving while the app is open show a banner instead.
 */
function usePush(auth) {
  const [pending, setPending] = useState(null);
  const [banner, setBanner] = useState(null);
  const registeredFor = useRef(null);
  const userId = auth.status === 'authenticated' ? auth.user?.id || auth.user?._id || auth.user?.email : null;

  useEffect(() => {
    if (!userId || registeredFor.current === userId) return;
    registeredFor.current = userId;
    registerPush();
  }, [userId]);
  useEffect(() => {
    if (!userId) registeredFor.current = null;
  }, [userId]);

  useEffect(() => listenForPush({ onOpen: setPending, onForeground: setBanner }), []);

  const ready = Boolean(auth.tenant && auth.experience && auth.experienceReady);
  useEffect(() => {
    if (!pending || !ready) return undefined;
    let tries = 0;
    let timer;
    const go = () => {
      const root = navigationRef.isReady() ? navigationRef.getRootState() : null;
      if (!root?.routeNames?.includes('Main')) {
        if (tries++ < 20) timer = setTimeout(go, 150);
        return;
      }
      const t = pushTarget(pending, { schoolId: auth.tenant.schoolId, routes: roleConfig[auth.experience]?.notificationRoutes });
      setPending(null);
      if (!t) return;
      api.post(`/portal/notifications/${t.notificationId}/read`).catch(() => {});
      navigationRef.navigate(...t.navigate);
    };
    go();
    return () => clearTimeout(timer);
  }, [pending, ready, auth.tenant, auth.experience]);

  const closeBanner = useCallback(() => setBanner(null), []);
  const openBanner = useCallback(() => {
    setPending(banner?.data || null);
    setBanner(null);
  }, [banner]);
  return { banner: ready ? banner : null, closeBanner, openBanner };
}

export default function AppNavigator() {
  const auth = useAuth();
  const push = usePush(auth);
  if (auth.status === 'loading') return <FullScreenLoader />;
  if (auth.status === 'offline') return <StartupOfflineScreen />;
  let content;
  if (auth.status !== 'authenticated') {
    content = (
      <Stack.Navigator screenOptions={{ ...headerOptions, headerShown: false }}>
        <Stack.Screen name="SignIn" component={SignInScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      </Stack.Navigator>
    );
  } else if (!auth.tenant) {
    content = <Stack.Navigator screenOptions={{ headerShown: false }}><Stack.Screen name="SelectSchool" component={SelectSchoolScreen} /></Stack.Navigator>;
  } else if (!auth.experienceReady) {
    return <FullScreenLoader />;
  } else if (!auth.experience) {
    content = auth.experiences.length ? (
      <Stack.Navigator screenOptions={{ headerShown: false }}><Stack.Screen name="SelectRole" component={SelectRoleScreen} /></Stack.Navigator>
    ) : (
      <Stack.Navigator screenOptions={{ headerShown: false }}><Stack.Screen name="SelectSchool" component={SelectSchoolScreen} /></Stack.Navigator>
    );
  } else {
    content = <RoleStack key={`${auth.tenant.schoolId}:${auth.experience}`} />;
  }
  return (
    <>
      <NavigationContainer ref={navigationRef} theme={navTheme}>{content}</NavigationContainer>
      <PushBanner message={push.banner} onOpen={push.openBanner} onClose={push.closeBanner} />
    </>
  );
}
