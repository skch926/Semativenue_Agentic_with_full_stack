import { Activity, ArrowRight, Award, BookOpenCheck, FileClock, FileText, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, EmptyState, InlineLoading, PageHeading, StatCard } from "../components/common/Feedback";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../services/apiClient";
import { getDashboardStats } from "../services/dashboardService";
import { formatDate } from "../utils/validation";

function statusLabel(status) {
  return status === "completed" ? "Complete" : status === "failed" ? "Needs attention" : "Processing";
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getDashboardStats()
      .then((result) => { if (active) setStats(result); })
      .catch((requestError) => { if (active) setError(errorMessage(requestError, "Could not load your dashboard.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const recent = stats?.recentActivity || [];
  return (
    <div className="page-stack">
      <PageHeading eyebrow="YOUR RESEARCH, AT A GLANCE" title={`Good to see you, ${user?.name?.split(" ")[0] || "researcher"}.`} description="A clear overview of your papers, completed analyses and saved venue ideas." action={<Link to="/analyze" className="button button-primary"><Sparkles size={17} /> Start an analysis</Link>} />
      {error ? <Alert>{error}</Alert> : null}
      {loading ? <InlineLoading label="Loading your research activity" /> : stats ? <>
        <div className="stats-grid">
          <StatCard icon={FileText} label="Papers analyzed" value={stats.totalPapersAnalyzed} note="Distinct papers with completed analysis" tint="mint" />
          <StatCard icon={Activity} label="Completed analyses" value={stats.totalAnalysesCompleted} note="Results ready in your workspace" tint="blue" />
          <StatCard icon={BookOpenCheck} label="Saved venues" value={stats.totalSavedRecommendations} note="Recommendations kept for later" tint="amber" />
        </div>
        <div className="dashboard-grid">
          <section className="surface activity-panel">
            <div className="panel-heading"><div><div className="eyebrow">RECENT ACTIVITY</div><h2>Your latest paper work</h2></div><Link className="subtle-link" to="/history">View history <ArrowRight size={15} /></Link></div>
            {recent.length ? <div className="activity-list">{recent.map((item) => <Link key={item.analysisId} className="activity-row" to={item.paperId ? `/papers/${item.paperId}` : "/history"}>
              <span className={`activity-icon activity-${item.status}`}><FileText size={17} /></span>
              <span className="activity-main"><strong>{item.paperTitle}</strong><small>{formatDate(item.createdAt)} <span>·</span> {item.recommendationCount} {item.recommendationCount === 1 ? "venue" : "venues"}</small></span>
              <span className={`status-badge status-${item.status}`}>{statusLabel(item.status)}</span>
              <ArrowRight className="activity-arrow" size={16} />
            </Link>)}</div> : <EmptyState icon={FileClock} title="Your activity will show up here">Run an analysis to start building your research history.</EmptyState>}
          </section>
          <aside className="surface quick-panel">
            <div className="eyebrow">QUICK START</div><h2>Have a paper ready?</h2><p>Upload a PDF or paste an arXiv ID to see ranked venue suggestions.</p>
            <div className="quick-steps"><div><span>01</span><p>Choose a PDF or arXiv paper</p></div><div><span>02</span><p>Review ranked recommendations</p></div><div><span>03</span><p>Save venues worth exploring</p></div></div>
            <Link to="/analyze" className="button button-dark button-full">Analyze a paper <ArrowRight size={16} /></Link>
          </aside>
        </div>
      </> : null}
      {!loading && !stats && !error ? <Alert>Dashboard data was unavailable.</Alert> : null}
    </div>
  );
}
