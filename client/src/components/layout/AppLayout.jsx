import { useState } from "react";
import { BookOpenCheck, ChartNoAxesCombined, ChevronDown, FileClock, FileUp, LogOut, Menu, Settings2, Sparkles, X } from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getInitials } from "../../utils/validation";

const links = [
  { to: "/dashboard", label: "Overview", icon: ChartNoAxesCombined, end: true },
  { to: "/analyze", label: "New analysis", icon: FileUp },
  { to: "/history", label: "Paper history", icon: FileClock },
  { to: "/recommendations", label: "Saved venues", icon: BookOpenCheck },
];

const pageNames = {
  "/dashboard": "Overview",
  "/analyze": "New analysis",
  "/history": "Paper history",
  "/recommendations": "Saved venues",
  "/profile": "Account settings",
};

function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <>
      {open ? <button className="mobile-scrim" aria-label="Close navigation" onClick={onClose} /> : null}
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark"><Sparkles size={19} /></div>
          <span>Semanti<span className="brand-light">Venue</span></span>
          <button className="icon-button sidebar-close" onClick={onClose} aria-label="Close menu"><X size={19} /></button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={onClose} className={({ isActive }) => `nav-link ${isActive ? "nav-active" : ""}`}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {label === "New analysis" ? <span className="nav-plus">+</span> : null}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <div className="tip-icon"><Sparkles size={15} /></div>
            <div><strong>Better venue fit</strong><p>Compare scope and scores before you submit.</p></div>
          </div>
          <button className="profile-mini" onClick={() => { onClose(); navigate("/profile"); }}>
            <span className="avatar">{getInitials(user?.name)}</span>
            <span className="profile-mini-text"><strong>{user?.name || "Researcher"}</strong><small>Research account</small></span>
            <ChevronDown size={15} />
          </button>
          <button className="logout-link" onClick={() => { logout(); navigate("/login", { replace: true }); }}><LogOut size={16} />Sign out</button>
        </div>
      </aside>
    </>
  );
}

export default function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const pageTitle = pageNames[location.pathname] || (location.pathname.startsWith("/papers/") ? "Analysis results" : "Research workspace");
  return (
    <div className="app-shell">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="app-main">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <div className="topbar-title"><span className="topbar-section">Workspace</span><span className="topbar-divider">/</span><strong>{pageTitle}</strong></div>
          <div className="topbar-right"><span className="status-dot" /> <span className="topbar-ready">Workspace ready</span><button className="topbar-avatar" onClick={() => navigate("/profile")} aria-label={`Account settings for ${user?.name}`}>{getInitials(user?.name)}</button></div>
        </header>
        <main className="content-area"><Outlet /></main>
        <footer className="app-footer"><span>SemantiVenue Research Workspace</span><span><Settings2 size={13} /> Your work stays in your account</span></footer>
      </div>
    </div>
  );
}
