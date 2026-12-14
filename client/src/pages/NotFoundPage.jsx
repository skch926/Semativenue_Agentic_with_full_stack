import { ArrowLeft, Compass } from "lucide-react";
import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return <div className="not-found"><span className="empty-icon"><Compass size={24} /></span><div className="eyebrow">404 · PAGE NOT FOUND</div><h1>This page isn’t in your workspace.</h1><Link className="button button-primary" to="/dashboard"><ArrowLeft size={16} /> Back to overview</Link></div>;
}
