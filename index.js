/**
 * @format
 */

import {AppRegistry} from 'react-native';
import App from './App';
import {name as appName} from './app.json';
import {setupBackgroundPush} from './src/services/push';

// Firebase needs its background handler registered before the app component.
setupBackgroundPush();

AppRegistry.registerComponent(appName, () => App);
