import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { Alert, Platform, type AlertButton } from 'react-native';
import { confirmThen } from './confirm';

const question = { title: 'إخراج الجهاز؟', action: 'أخرِجه', cancel: 'إلغاء' };

describe('confirmThen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('asks with the action in red, and goes ahead only on it', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const go = jest.fn();
    confirmThen(question, go);
    expect(go).not.toHaveBeenCalled();
    const [title, , buttons] = alert.mock.calls[0]!;
    expect(title).toBe('إخراج الجهاز؟');
    const [cancel, action] = buttons as AlertButton[];
    expect(cancel).toMatchObject({ text: 'إلغاء', style: 'cancel' });
    expect(action).toMatchObject({ text: 'أخرِجه', style: 'destructive' });
    action!.onPress!();
    expect(go).toHaveBeenCalledTimes(1);
  });

  it('goes ahead at once in the web preview', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const go = jest.fn();
    confirmThen(question, go);
    expect(go).toHaveBeenCalledTimes(1);
  });
});
