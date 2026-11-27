import React from "react";
import { LogOut, AlertTriangle } from "lucide-react";

/**
 * Custom mobile-friendly confirmation modal replacing browser window.confirm().
 */
export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger", // "danger" | "primary"
  icon: CustomIcon = null,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  const Icon = CustomIcon || (variant === "danger" ? LogOut : AlertTriangle);

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        className="modal-card confirm-modal-card"
        onClick={(e) => e.stopPropagation()}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
      >
        <div className={`confirm-modal-icon ${variant === "danger" ? "danger" : "primary"}`}>
          <Icon size={26} />
        </div>
        <h2 id="confirm-modal-title" className="confirm-modal-title">
          {title}
        </h2>
        {message && <p className="confirm-modal-msg">{message}</p>}
        <div className="confirm-modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1 }}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${variant === "danger" ? "btn-danger-solid" : "btn-primary"}`}
            style={{ flex: 1 }}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
