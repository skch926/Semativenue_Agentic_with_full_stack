import { ArrowRight, CircleAlert, Inbox, LoaderCircle } from "lucide-react";
import { Link } from "react-router-dom";

export function LoadingScreen({ label = "Loading your workspace" }) {
  return <div className="loading-screen"><LoaderCircle className="spin" size={25} /><span>{label}</span></div>;
}

export function InlineLoading({ label = "Loading" }) {
  return <div className="inline-loading"><LoaderCircle className="spin" size={19} /><span>{label}</span></div>;
}

export function Alert({ children, tone = "error", onDismiss }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${tone}`} role={tone === "error" ? "alert" : "status"}>
      {tone === "error" ? <CircleAlert size={18} /> : null}
      <span>{children}</span>
      {onDismiss ? <button type="button" className="alert-dismiss" onClick={onDismiss} aria-label="Dismiss message">×</button> : null}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, children, action, to }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon size={22} /></div>
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
      {action && to ? <Link className="text-link" to={to}>{action}<ArrowRight size={15} /></Link> : null}
    </div>
  );
}

export function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {action ? <div className="page-heading-action">{action}</div> : null}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, note, tint = "mint" }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon stat-${tint}`}><Icon size={19} strokeWidth={1.8} /></div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value ?? "—"}</div>
      <div className="stat-note">{note}</div>
    </article>
  );
}
