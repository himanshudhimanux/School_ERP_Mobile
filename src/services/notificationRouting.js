/**
 * Which screen a notification opens. Pure, so the inbox and push taps share one rule.
 * A notification type such as 'attendance.absent' or 'fees.reminder' maps to a route key; each
 * role's navigationConfig.notificationRoutes maps that key to a screen (or has none).
 */
const ROUTE_KEYS = [
  ['attendance', 'attendance'],
  ['fees', 'fees'],
  ['exam', 'results'],
  ['announcement', 'notices'],
];

export const routeKeyOf = (type) => ROUTE_KEYS.find(([prefix]) => String(type || '').startsWith(prefix))?.[1] || null;

/**
 * What to do when a push notification is tapped: the inbox id to mark read and the navigate()
 * arguments. Returns null for a message from another school (it is not shown in this school's
 * screens); with no screen for its type the inbox opens.
 */
export function pushTarget(data, { schoolId, routes = {} } = {}) {
  if (!data || !data.notificationId) return null;
  if (data.schoolId && schoolId && String(data.schoolId) !== String(schoolId)) return null;
  const target = routes[routeKeyOf(data.type)];
  return { notificationId: String(data.notificationId), navigate: target || ['Notifications'] };
}
