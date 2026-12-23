/* eslint-env jest */
import { pushTarget, routeKeyOf } from '../src/services/notificationRouting';

const parentRoutes = { attendance: ['Main', { screen: 'Attendance' }], fees: ['Main', { screen: 'Fees' }], results: ['FamilyResults'], notices: ['Main', { screen: 'Messages' }] };

describe('routeKeyOf', () => {
  it('maps notification types to route keys', () => {
    expect(routeKeyOf('attendance.absent')).toBe('attendance');
    expect(routeKeyOf('fees.reminder')).toBe('fees');
    expect(routeKeyOf('exam.result_published')).toBe('results');
    expect(routeKeyOf('announcement')).toBe('notices');
    expect(routeKeyOf('something.else')).toBeNull();
    expect(routeKeyOf(undefined)).toBeNull();
  });
});

describe('pushTarget', () => {
  it('opens the screen for the type in the same school and marks it read', () => {
    expect(pushTarget({ type: 'fees.reminder', notificationId: 'n1', schoolId: 's1' }, { schoolId: 's1', routes: parentRoutes })).toEqual({ notificationId: 'n1', navigate: ['Main', { screen: 'Fees' }] });
  });
  it('falls back to the inbox when the role has no screen for that type', () => {
    expect(pushTarget({ type: 'fees.reminder', notificationId: 'n2', schoolId: 's1' }, { schoolId: 's1', routes: { notices: ['Notices'] } })).toEqual({ notificationId: 'n2', navigate: ['Notifications'] });
  });
  it('ignores a notification from another school', () => {
    expect(pushTarget({ type: 'attendance.absent', notificationId: 'n3', schoolId: 's2' }, { schoolId: 's1', routes: parentRoutes })).toBeNull();
  });
  it('ignores messages that are not school notifications', () => {
    expect(pushTarget({}, { schoolId: 's1' })).toBeNull();
    expect(pushTarget(null, { schoolId: 's1' })).toBeNull();
  });
  it('accepts older messages without a school id', () => {
    expect(pushTarget({ type: 'announcement', notificationId: 'n4' }, { schoolId: 's1', routes: parentRoutes }).navigate).toEqual(['Main', { screen: 'Messages' }]);
  });
});
