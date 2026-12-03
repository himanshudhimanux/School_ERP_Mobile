import { Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from './auth/AuthContext';
import { LoadingView, Row, Screen, Card } from './components/ui';
import { colors } from './theme';
import { LoginScreen, ForgotPasswordScreen, SelectSchoolScreen } from './screens/auth';
import { NotificationsScreen, NoticesScreen, ProfileScreen, StaffHome } from './screens/common';
import { FamilyProvider, FamilyHome, FeesScreen, PayScreen, ReceiptScreen, FamilyAttendanceScreen, ResultsScreen, ReportCardScreen, FamilyTimetableScreen, LeaveScreen } from './screens/family';
import { TeacherHome, AttendanceSectionsScreen, MarkAttendanceScreen, TeacherTimetableScreen, LeaveReviewScreen } from './screens/teacher';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: colors.primary, background: colors.bg, card: colors.surface, text: colors.text, border: colors.border } };

/** Text-only tab label with a small active indicator (no icon font dependency). */
const tabOptions = {
  tabBarIcon: ({ focused }) => <View style={{ width: 18, height: 3, borderRadius: 2, backgroundColor: focused ? colors.primary : 'transparent' }} />,
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.muted,
  tabBarLabelStyle: { fontSize: 13, fontWeight: '600', marginBottom: 4 },
  tabBarStyle: { height: 60 },
  headerTitleStyle: { fontWeight: '700' },
};

function MoreScreen({ navigation }) {
  const auth = useAuth();
  const family = !auth.isStaff;
  const links = [
    family && auth.can('timetable.read') && ['Timetable', 'FamilyTimetable'],
    family && auth.can('attendance.read') && ['Leave requests', 'Leave'],
    !family && auth.canAny('attendance.mark', 'attendance.update') && ['Leave requests to review', 'LeaveReview'],
    auth.can('communication.read') && ['Notice board', 'Notices'],
    ['Notifications', 'Notifications'],
    ['My account', 'Profile'],
  ].filter(Boolean);
  return (
    <Screen>
      <Card>
        {links.map(([label, route]) => <Row key={route} title={label} onPress={() => navigation.navigate(route)} right={<Text style={{ color: colors.muted, fontSize: 18 }}>›</Text>} />)}
      </Card>
    </Screen>
  );
}

function FamilyTabs() {
  const auth = useAuth();
  return (
    <Tabs.Navigator screenOptions={tabOptions}>
      <Tabs.Screen name="Home" component={FamilyHome} options={{ title: auth.tenant?.school?.name || 'Home', tabBarLabel: 'Home' }} />
      {auth.isParent && auth.can('fees.read') && <Tabs.Screen name="Fees" component={FeesScreen} />}
      {auth.can('attendance.read') && <Tabs.Screen name="Attendance" component={FamilyAttendanceScreen} />}
      {auth.can('exams.read') && <Tabs.Screen name="Results" component={ResultsScreen} />}
      <Tabs.Screen name="More" component={MoreScreen} />
    </Tabs.Navigator>
  );
}

function TeacherTabs() {
  const auth = useAuth();
  return (
    <Tabs.Navigator screenOptions={tabOptions}>
      <Tabs.Screen name="Home" component={TeacherHome} options={{ title: auth.tenant?.school?.name || 'Home', tabBarLabel: 'Home' }} />
      {auth.canAny('attendance.mark', 'attendance.update') && <Tabs.Screen name="Attendance" component={AttendanceSectionsScreen} />}
      {auth.can('timetable.read') && <Tabs.Screen name="Timetable" component={TeacherTimetableScreen} />}
      <Tabs.Screen name="More" component={MoreScreen} />
    </Tabs.Navigator>
  );
}

function StaffTabs() {
  return (
    <Tabs.Navigator screenOptions={tabOptions}>
      <Tabs.Screen name="Home" component={StaffHome} />
      <Tabs.Screen name="More" component={MoreScreen} />
    </Tabs.Navigator>
  );
}

function AppStack() {
  const auth = useAuth();
  const Main = !auth.isStaff ? FamilyTabs : auth.isTeacher ? TeacherTabs : StaffTabs;
  const stack = (
    <Stack.Navigator screenOptions={{ headerTitleStyle: { fontWeight: '700' } }}>
      <Stack.Screen name="Main" component={Main} options={{ headerShown: false }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Notices" component={NoticesScreen} options={{ title: 'Notice board' }} />
      <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'My account' }} />
      <Stack.Screen name="Pay" component={PayScreen} options={{ title: 'Secure payment' }} />
      <Stack.Screen name="Receipt" component={ReceiptScreen} options={{ title: 'Receipt' }} />
      <Stack.Screen name="ReportCard" component={ReportCardScreen} options={{ title: 'Report card' }} />
      <Stack.Screen name="FamilyTimetable" component={FamilyTimetableScreen} options={{ title: 'Timetable' }} />
      <Stack.Screen name="Leave" component={LeaveScreen} options={{ title: 'Leave requests' }} />
      <Stack.Screen name="MarkAttendance" component={MarkAttendanceScreen} options={({ route }) => ({ title: route.params?.title || 'Mark attendance' })} />
      <Stack.Screen name="LeaveReview" component={LeaveReviewScreen} options={{ title: 'Leave requests' }} />
    </Stack.Navigator>
  );
  return auth.isStaff ? stack : <FamilyProvider>{stack}</FamilyProvider>;
}

export default function RootNavigator() {
  const auth = useAuth();
  if (auth.status === 'loading') return <LoadingView />;
  return (
    <NavigationContainer theme={theme}>
      {auth.status !== 'authenticated' ? (
        <Stack.Navigator>
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Reset password' }} />
        </Stack.Navigator>
      ) : !auth.tenant ? (
        <Stack.Navigator>
          <Stack.Screen name="SelectSchool" component={SelectSchoolScreen} options={{ headerShown: false }} />
        </Stack.Navigator>
      ) : (
        <AppStack key={auth.tenant.schoolId} />
      )}
    </NavigationContainer>
  );
}
