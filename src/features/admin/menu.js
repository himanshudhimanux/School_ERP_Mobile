import { BadgeIndianRupee, ChartColumn, UsersRound, CalendarCheck, CalendarDays, CreditCard, GraduationCap, LayoutDashboard, Receipt, Sparkles, Users, Wallet } from 'lucide-react-native';

/**
 * The school administrator's menu, in the order the school asked for (parents and reports added later). Each item is shown only
 * when the member's permissions (role ∩ plan modules, from the server) allow it; the API still
 * checks every request. `route` is a stack screen or a tab of the admin navigator.
 */
export const ADMIN_MENU = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, route: 'AdminDashboard', tone: 'primary', show: () => true },
  { key: 'fees', label: 'Fee dashboard', icon: Wallet, route: 'Fees', tone: 'success', show: (a) => a.can('fees.read') },
  { key: 'attendance', label: 'Attendance', icon: CalendarCheck, route: 'Attendance', tone: 'info', show: (a) => a.canAny('attendance.update', 'attendance.reports') },
  { key: 'payments', label: 'Payments', icon: Receipt, route: 'Payments', tone: 'primary', show: (a) => a.can('fees.read') },
  { key: 'collect', label: 'Collect fee', icon: BadgeIndianRupee, route: 'CollectFee', tone: 'success', show: (a) => a.can('fees.collect') },
  { key: 'students', label: 'Students', icon: GraduationCap, route: 'Students', tone: 'info', show: (a) => a.can('students.read') },
  { key: 'parents', label: 'Parents', icon: UsersRound, route: 'Parents', tone: 'success', show: (a) => a.can('parents.read') },
  { key: 'staff', label: 'Teachers and staff', icon: Users, route: 'Staff', tone: 'primary', show: (a) => a.can('staff.read') },
  { key: 'calendar', label: 'Academic calendar', icon: CalendarDays, route: 'Calendar', tone: 'warning', show: (a) => a.can('calendar.read') },
  { key: 'payroll', label: 'HR payroll', icon: CreditCard, route: 'Payroll', tone: 'primary', show: (a) => a.can('hr.payroll') },
  { key: 'reports', label: 'Reports and analytics', icon: ChartColumn, route: 'Reports', tone: 'info', show: (a) => a.can('reports.read') },
  { key: 'subscription', label: 'Subscription', icon: Sparkles, route: 'Subscription', tone: 'warning', show: (a) => a.can('subscription.read') },
];

export const adminMenu = (auth) => ADMIN_MENU.filter((m) => m.show(auth));
