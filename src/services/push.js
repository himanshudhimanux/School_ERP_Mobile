import { PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps } from '@react-native-firebase/app';
import { deleteToken, getInitialNotification, getMessaging, getToken, onMessage, onNotificationOpenedApp, onTokenRefresh, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import { api } from '../api/client';

/**
 * Push notifications through Firebase Cloud Messaging.
 *
 * Firebase is only configured when android/app/google-services.json was present at build time.
 * Without it every function here is a no-op, so the app works the same with or without push; the
 * in-app inbox always has every notification. The server decides who gets what: the app only
 * registers this device for the signed-in user and removes it on sign-out.
 */
const TOKEN_KEY = 'school-erp:push-token';

export function pushAvailable() {
  try {
    return getApps().length > 0;
  } catch {
    return false;
  }
}

const messaging = () => getMessaging();

/** Android 13+ asks the user; older versions allow notifications by default. */
async function askPermission() {
  if (Platform.OS !== 'android' || Platform.Version < 33) return true;
  const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  return r === PermissionsAndroid.RESULTS.GRANTED;
}

let refreshSub = null;

/**
 * Registers this device for the signed-in user (POST /devices). Safe to call on every start:
 * the server keeps one row per token. Returns 'unavailable' | 'denied' | 'registered' | 'failed'.
 */
export async function registerPush() {
  if (!pushAvailable()) return 'unavailable';
  try {
    if (!(await askPermission())) return 'denied';
    const token = await getToken(messaging());
    if (!token) return 'failed';
    await api.post('/devices', { token, platform: 'android' });
    await AsyncStorage.setItem(TOKEN_KEY, token);
    refreshSub?.();
    refreshSub = onTokenRefresh(messaging(), async (next) => {
      try {
        await api.post('/devices', { token: next, platform: 'android' });
        await AsyncStorage.setItem(TOKEN_KEY, next);
      } catch {
        /* retried on the next start */
      }
    });
    return 'registered';
  } catch {
    return 'failed';
  }
}

/**
 * Called on sign-out while the session is still valid: the server forgets this device for the
 * user, and the local token is deleted so the next person to sign in gets a fresh one.
 */
export async function unregisterPush() {
  refreshSub?.();
  refreshSub = null;
  const token = await AsyncStorage.getItem(TOKEN_KEY).catch(() => null);
  if (token) {
    await api.del('/devices', { token }).catch(() => {});
    await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
  }
  if (pushAvailable()) await deleteToken(messaging()).catch(() => {});
}

/**
 * Listens for taps on notifications (app in the background or closed) and for messages that
 * arrive while the app is open. Returns an unsubscribe function.
 */
export function listenForPush({ onOpen, onForeground }) {
  if (!pushAvailable()) return () => {};
  const m = messaging();
  getInitialNotification(m)
    .then((msg) => msg && onOpen(msg.data || {}))
    .catch(() => {});
  const offOpen = onNotificationOpenedApp(m, (msg) => onOpen(msg.data || {}));
  const offMsg = onMessage(m, (msg) => onForeground({ title: msg.notification?.title, body: msg.notification?.body, data: msg.data || {} }));
  return () => {
    offOpen();
    offMsg();
  };
}

/**
 * Must run at startup (index.js), outside React. Messages with a `notification` part are shown
 * by Android itself when the app is in the background; nothing else is done here.
 */
export function setupBackgroundPush() {
  if (!pushAvailable()) return;
  setBackgroundMessageHandler(messaging(), async () => {});
}
