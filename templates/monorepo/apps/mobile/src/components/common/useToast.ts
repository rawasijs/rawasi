import { createContext, useContext } from 'react';

export const ToastContext = createContext<(message: string) => void>(() => undefined);

/** Says what just happened in a short line at the bottom (see `ToastProvider`). */
export const useToast = () => useContext(ToastContext);
