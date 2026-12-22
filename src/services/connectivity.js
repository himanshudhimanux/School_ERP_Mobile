/**
 * Whether the API was reachable on the last request. The API client reports every result here,
 * so the offline banner reflects real server reachability without an extra native module.
 */
let online = true;
const listeners = new Set();

export function reportReachable(ok) {
  if (ok === online) return;
  online = ok;
  listeners.forEach((fn) => fn(online));
}

export const isOnline = () => online;

export function subscribeConnectivity(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
