import { AlertTriangle } from "lucide-react";
import Button from "./Button";

export default function ConfirmDialog({ title, children, confirmLabel = "Delete paper", busy, onCancel, onConfirm }) {
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <div className="dialog-icon"><AlertTriangle size={21} /></div>
        <h2 id="confirm-title">{title}</h2>
        <p>{children}</p>
        <div className="dialog-actions">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
          <Button variant="danger" onClick={onConfirm} loading={busy}>{confirmLabel}</Button>
        </div>
      </section>
    </div>
  );
}
