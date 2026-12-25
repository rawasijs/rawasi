import { createContext, useContext } from 'react';

export type ShowToast = (message: string, undo?: () => void) => void;

export const ToastContext = createContext<ShowToast>(() => undefined);

/**
 * Shows a short message at the bottom of the screen. With `undo`, it stays longer and offers to take
 * back what it says: for what one press did, never the only way back.
 */
export const useToast = () => useContext(ToastContext);
