import { Alert, Platform } from 'react-native';

/**
 * Asks before something that cannot be taken back (signing a device out): the phone's own alert,
 * with the action in red. The web preview has no such alert, so there it goes ahead.
 */
export function confirmThen(
  question: { title: string; action: string; cancel: string },
  onConfirm: () => void,
) {
  if (Platform.OS === 'web') return onConfirm();
  Alert.alert(question.title, undefined, [
    { text: question.cancel, style: 'cancel' },
    { text: question.action, style: 'destructive', onPress: onConfirm },
  ]);
}
