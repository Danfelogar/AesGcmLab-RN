/**
 * @format
 */

import { AppRegistry } from 'react-native';
const { install } = require('react-native-quick-crypto');
install();
import App from './App';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => App);
