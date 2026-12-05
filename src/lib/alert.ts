import { Alert as NativeAlert, Platform } from 'react-native';

type AlertButton = { text?: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void };

/**
 * Drop-in replacement for React Native's Alert. On the web, React Native's Alert does
 * nothing for buttons, so this uses the browser's own alert and confirm windows instead.
 */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    if (Platform.OS !== 'web') {
      return NativeAlert.alert(title, message, buttons as any);
    }
    const text = [title, message].filter(Boolean).join('\n\n');
    const actions = (buttons ?? []).filter((b) => b.onPress);
    const hasCancel = (buttons ?? []).some((b) => b.style === 'cancel');
    const action = actions.find((b) => b.style !== 'cancel') ?? actions[0];

    if (hasCancel && action) {
      if (window.confirm(text)) action.onPress?.();
      return;
    }
    window.alert(text);
    action?.onPress?.();
  },
};
