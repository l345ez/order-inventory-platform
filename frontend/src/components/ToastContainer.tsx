import React from "react";
import { useToast } from "../context/ToastContext";
import { CloseIcon } from "./Icons";

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast-item toast-${toast.type}`}>
          <span>{toast.message}</span>
          <button
            type="button"
            className="btn-ghost"
            style={{ border: "none", cursor: "pointer", padding: "2px", display: "inline-flex" }}
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
          >
            <CloseIcon size={13} />
          </button>
        </div>
      ))}
    </div>
  );
};
