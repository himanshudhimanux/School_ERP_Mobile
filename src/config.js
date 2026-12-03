/**
 * API base URL.
 * - Android emulator: the host machine's localhost is 10.0.2.2.
 * - A physical phone on the same Wi-Fi: use the computer's LAN IP, e.g. http://192.168.1.20:5000/api/v1
 * - Release builds must use HTTPS (cleartext HTTP is only allowed in debug builds).
 */
export const API_URL = __DEV__ ? 'http://10.0.2.2:5000/api/v1' : 'https://erp.example.com/api/v1';
