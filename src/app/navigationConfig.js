import { Home, GraduationCap, LayoutDashboard, CalendarDays, CalendarCheck, Award, User, Wallet, Megaphone, ClipboardList, ClipboardCheck, Plane, BookOpenCheck, School, Phone, Users } from 'lucide-react-native';
import { TeacherHomeScreen } from '../features/teacher/TeacherHomeScreen';
import { ClassesScreen } from '../features/teacher/ClassesScreens';
import { TeacherAttendanceScreen } from '../features/teacher/AttendanceScreens';
import { TeacherHomeworkScreen } from '../features/teacher/TeacherHomeworkScreens';
import { StaffHomeScreen } from '../features/staff/StaffHomeScreen';
import { AdminHomeScreen } from '../features/admin/AdminHomeScreens';
import { FeeDashboardScreen } from '../features/admin/AdminFeeScreens';
import { StudentsScreen } from '../features/admin/AdminPeopleScreens';
import { ADMIN_MENU } from '../features/admin/menu';
import { StudentHomeScreen } from '../features/student/StudentHomeScreen';
import { TimetableScreen } from '../features/student/TimetableScreen';
import { HomeworkListScreen } from '../features/student/HomeworkScreens';
import { ResultsScreen as StudentResultsScreen } from '../features/student/ResultsScreens';
import { AttendanceScreen } from '../features/student/AttendanceScreen';
import { ParentHomeScreen } from '../features/parent/ParentHomeScreen';
import { FeesScreen } from '../features/parent/FeesScreens';
import { MessagesScreen } from '../features/parent/MessagesScreen';

/**
 * Bottom tabs per role (DESIGNAPP.md 10.4). `show(auth)` hides a tab whose module or permission
 * the school/member does not have; this is presentation only, the API enforces access.
 * `links` are secondary destinations listed on the Profile tab.
 * `notificationRoutes` say which screen a notification of each kind opens.
 */
const tab = (name, title, icon, component, show = () => true, options) => ({ name, title, icon, component, show, options });
/** Home screens that draw their own WelcomeHeader hide the stack header. */
const OWN_HEADER = { headerShown: false };

export const roleConfig = {
  admin: {
    // Home holds the full admin menu; the most used areas are also tabs.
    tabs: [
      tab('Home', 'Home', Home, AdminHomeScreen, undefined, OWN_HEADER),
      tab('Fees', 'Fee dashboard', Wallet, FeeDashboardScreen, (a) => a.can('fees.read')),
      tab('Attendance', 'Attendance', CalendarCheck, TeacherAttendanceScreen, (a) => a.canAny('attendance.update', 'attendance.reports')),
      tab('Students', 'Students', GraduationCap, StudentsScreen, (a) => a.can('students.read')),
    ],
    links: (a) => [
      ...ADMIN_MENU.filter((m) => !['Fees', 'Attendance', 'Students'].includes(m.route) && m.show(a)).map((m) => ({ label: m.label, icon: m.key === 'dashboard' ? LayoutDashboard : m.icon, route: m.route })),
      a.canAny('attendance.update', 'attendance.reports') && { label: 'Student leave requests', icon: ClipboardList, route: 'LeaveReview' },
      a.can('communication.read') && { label: 'Notices', icon: Megaphone, route: 'Notices' },
      a.can('hr.self') && { label: 'My leave', icon: Plane, route: 'MyLeave' },
    ],
    notificationRoutes: { notices: ['Notices'], fees: ['Main', { screen: 'Fees' }], attendance: ['Main', { screen: 'Attendance' }] },
  },
  student: {
    tabs: [
      tab('Home', 'Home', Home, StudentHomeScreen, undefined, OWN_HEADER),
      tab('Timetable', 'Timetable', CalendarDays, TimetableScreen, (a) => a.can('timetable.read')),
      tab('Homework', 'Homework', BookOpenCheck, HomeworkListScreen, (a) => a.can('homework.read')),
      tab('Results', 'Results', Award, StudentResultsScreen, (a) => a.can('exams.read')),
    ],
    links: (a) => [
      a.can('attendance.read') && { label: 'Attendance', icon: CalendarCheck, route: 'Attendance' },
      a.can('exams.read') && { label: 'Exam schedule', icon: School, route: 'ExamSchedule' },
      a.can('communication.read') && { label: 'Announcements', icon: Megaphone, route: 'Notices' },
      a.can('school.read') && { label: 'Contact school', icon: Phone, route: 'ContactSchool' },
    ],
    notificationRoutes: { attendance: ['Attendance'], results: ['Main', { screen: 'Results' }], notices: ['Notices'] },
  },
  parent: {
    tabs: [
      tab('Home', 'Home', Home, ParentHomeScreen, undefined, OWN_HEADER),
      tab('Attendance', 'Attendance', CalendarCheck, AttendanceScreen, (a) => a.can('attendance.read')),
      tab('Fees', 'Fees', Wallet, FeesScreen, (a) => a.can('fees.read')),
      tab('Messages', 'Messages', Megaphone, MessagesScreen, (a) => a.can('communication.read')),
    ],
    links: (a) => [
      a.can('exams.read') && { label: 'Results', icon: Award, route: 'FamilyResults' },
      a.can('homework.read') && { label: 'Homework', icon: BookOpenCheck, route: 'FamilyHomework' },
      a.can('timetable.read') && { label: 'Timetable', icon: CalendarDays, route: 'FamilyTimetable' },
      a.can('exams.read') && { label: 'Exam schedule', icon: School, route: 'ExamSchedule' },
      a.can('attendance.read') && { label: 'Leave requests', icon: Plane, route: 'Leave' },
      a.can('school.read') && { label: 'Contact school', icon: Phone, route: 'ContactSchool' },
    ],
    notificationRoutes: { attendance: ['Main', { screen: 'Attendance' }], fees: ['Main', { screen: 'Fees' }], results: ['FamilyResults'], notices: ['Main', { screen: 'Messages' }] },
  },
  teacher: {
    tabs: [
      tab('Home', 'Home', Home, TeacherHomeScreen, undefined, OWN_HEADER),
      tab('Classes', 'Classes', Users, ClassesScreen, (a) => a.can('academics.read')),
      tab('Attendance', 'Attendance', CalendarCheck, TeacherAttendanceScreen, (a) => a.canAny('attendance.mark', 'attendance.update')),
      tab('Homework', 'Homework', BookOpenCheck, TeacherHomeworkScreen, (a) => a.can('homework.read')),
    ],
    links: (a) => [
      a.canAny('exams.marks', 'exams.update') && { label: 'Marks entry', icon: ClipboardCheck, route: 'Marks' },
      a.can('timetable.read') && { label: 'Timetable', icon: CalendarDays, route: 'TeacherTimetable' },
      a.can('communication.read') && { label: 'Notices', icon: Megaphone, route: 'Notices' },
      a.canAny('attendance.mark', 'attendance.update') && { label: 'Student leave requests', icon: ClipboardList, route: 'LeaveReview' },
      a.can('hr.self') && { label: 'My leave', icon: Plane, route: 'MyLeave' },
    ],
    notificationRoutes: { notices: ['Notices'] },
  },
  staff: {
    tabs: [tab('Home', 'Home', Home, StaffHomeScreen, undefined, OWN_HEADER)],
    links: (a) => [
      a.can('communication.read') && { label: 'Notices', icon: Megaphone, route: 'Notices' },
      a.can('hr.self') && { label: 'My leave', icon: Plane, route: 'MyLeave' },
    ],
    notificationRoutes: { notices: ['Notices'] },
  },
};

export const PROFILE_TAB = { name: 'Profile', title: 'Profile', icon: User };
