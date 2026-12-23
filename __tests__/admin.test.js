/* eslint-env jest */
import { experiencesFor } from '../src/auth/AuthContext';
import { adminMenu } from '../src/features/admin/menu';
import { fromMinor, monthLabel, toMinor } from '../src/utils/format';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: (_, name) => name }));

const authWith = (perms) => ({ can: (...p) => p.every((x) => perms.includes(x)), canAny: (...p) => p.some((x) => perms.includes(x)) });

describe('experiencesFor', () => {
  it('gives owners, admins and principals the administrator app', () => {
    expect(experiencesFor({ roles: ['school_owner'] })).toEqual(['admin']);
    expect(experiencesFor({ roles: ['school_admin'] })).toEqual(['admin']);
    expect(experiencesFor({ roles: ['principal'] })).toEqual(['admin']);
  });
  it('keeps teaching and family roles alongside admin', () => {
    expect(experiencesFor({ roles: ['principal', 'teacher', 'parent'] })).toEqual(['admin', 'teacher', 'parent']);
  });
  it('does not add the staff summary for an admin, but keeps it for other office roles', () => {
    expect(experiencesFor({ roles: ['school_admin', 'accountant'] })).toEqual(['admin']);
    expect(experiencesFor({ roles: ['accountant'] })).toEqual(['staff']);
    expect(experiencesFor({ roles: ['staff'], customRoles: [] })).toEqual(['staff']);
    expect(experiencesFor({ roles: ['teacher'] })).toEqual(['teacher']);
  });
});

describe('adminMenu', () => {
  it('lists every area in order when every permission is held', () => {
    const all = authWith(['fees.read', 'fees.collect', 'attendance.update', 'students.read', 'parents.read', 'staff.read', 'calendar.read', 'hr.payroll', 'reports.read', 'subscription.read']);
    expect(adminMenu(all).map((m) => m.label)).toEqual(['Dashboard', 'Fee dashboard', 'Attendance', 'Payments', 'Collect fee', 'Students', 'Parents', 'Teachers and staff', 'Academic calendar', 'HR payroll', 'Reports and analytics', 'Subscription']);
  });
  it('hides areas the member cannot use (a principal has no fee collection, payroll or subscription)', () => {
    const principal = authWith(['fees.read', 'attendance.update', 'students.read', 'parents.read', 'staff.read', 'calendar.read', 'hr.read', 'reports.read']);
    expect(adminMenu(principal).map((m) => m.key)).toEqual(['dashboard', 'fees', 'attendance', 'payments', 'students', 'parents', 'staff', 'calendar', 'reports']);
  });
});

describe('money input', () => {
  it('converts typed amounts to paise and rejects bad input', () => {
    expect(toMinor('1500')).toBe(150000);
    expect(toMinor('1,500.5')).toBe(150050);
    expect(toMinor('0.01')).toBe(1);
    expect(toMinor('12.345')).toBeNull();
    expect(toMinor('abc')).toBeNull();
    expect(toMinor('')).toBeNull();
    expect(toMinor('-5')).toBeNull();
  });
  it('shows paise as an editable amount', () => {
    expect(fromMinor(150000)).toBe('1500');
    expect(fromMinor(150050)).toBe('1500.50');
    expect(fromMinor(null)).toBe('');
  });
  it('formats payroll months', () => {
    expect(monthLabel('2026-12')).toBe('Dec 2026');
  });
});
