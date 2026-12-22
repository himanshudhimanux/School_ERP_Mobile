import { useEffect, useRef } from 'react';
import { Alert } from 'react-native';

/**
 * Asks before leaving a screen with unsaved changes (back button, gesture or header back).
 * Call `release()` right before navigating away after a successful save.
 */
export function useUnsavedGuard(navigation, dirty, message = 'Your changes have not been saved.') {
  const released = useRef(false);
  useEffect(() => {
    released.current = false;
    return navigation.addListener('beforeRemove', (e) => {
      if (!dirty || released.current) return;
      e.preventDefault();
      Alert.alert('Discard changes?', message, [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => navigation.dispatch(e.data.action) },
      ]);
    });
  }, [navigation, dirty, message]);
  return { release: () => { released.current = true; } };
}
