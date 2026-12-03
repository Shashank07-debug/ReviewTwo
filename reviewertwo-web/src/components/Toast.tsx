import { useCallback, useState, type ReactNode } from "react";
import { ToastContext, type ToastTone } from "../utils/toastContext";
import { IconAlert, IconCheck, IconInfo, IconX } from "./Icons";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, tone: ToastTone = "info") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, tone }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss]
  );

  function renderIcon(tone: ToastTone) {
    if (tone === "success") return <IconCheck size={15} />;
    if (tone === "error" || tone === "warning") return <IconAlert size={15} />;
    return <IconInfo size={15} />;
  }

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      {toasts.length > 0 && (
        <div className="toast-region" aria-live="polite" aria-label="Notifications">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast toast--${toast.tone}`} role="status">
              <span className="icon-box">{renderIcon(toast.tone)}</span>
              <span className="toast__msg">{toast.message}</span>
              <button
                type="button"
                className="toast__close"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
              >
                <IconX size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}
