import { createContext, useContext } from "react";

export type ToastTone = "success" | "error" | "warning" | "info";

export interface ToastContextValue {
  pushToast: (message: string, tone?: ToastTone) => void;
}

export const ToastContext = createContext<ToastContextValue>({
  pushToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}
