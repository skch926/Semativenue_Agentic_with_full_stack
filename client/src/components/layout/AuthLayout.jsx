import { ArrowUpRight, BookOpen, Fingerprint, Sparkles } from "lucide-react";
import { Outlet } from "react-router-dom";

export default function AuthLayout() {
  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="auth-brand"><span className="brand-mark"><Sparkles size={19} /></span><span>Semanti<span className="brand-light">Venue</span></span></div>
        <div className="auth-story-copy">
          <div className="auth-overline"><span /> RESEARCH, BETTER PLACED</div>
          <h1>Find the right<br /><em>room for your research.</em></h1>
          <p>Compare conference fit with semantic recommendations grounded in your paper’s content and scope.</p>
          <div className="auth-values">
            <div><span className="value-icon"><BookOpen size={17} /></span><div><strong>Designed for researchers</strong><small>One focused workspace from paper to venue.</small></div></div>
            <div><span className="value-icon"><Fingerprint size={17} /></span><div><strong>Your work, in your account</strong><small>Secure sign-in and private analysis history.</small></div></div>
          </div>
          <div className="auth-orbit" aria-hidden="true"><div className="orbit-ring orbit-one" /><div className="orbit-ring orbit-two" /><span className="orbit-center"><Sparkles size={23} /></span><span className="orbit-node node-a" /><span className="orbit-node node-b" /><span className="orbit-node node-c" /></div>
        </div>
        <div className="auth-story-footer"><span>SEMANTIC RESEARCH DISCOVERY</span><ArrowUpRight size={15} /></div>
      </section>
      <section className="auth-form-side"><Outlet /></section>
    </main>
  );
}
