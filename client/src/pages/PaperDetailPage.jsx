import { ArrowLeft, CalendarDays, FileText, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import Button from "../components/common/Button";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { Alert, InlineLoading } from "../components/common/Feedback";
import AnalysisResult from "../components/papers/AnalysisResult";
import { errorMessage } from "../services/apiClient";
import { deletePaper, getPaper } from "../services/papersService";
import { getRecommendations } from "../services/recommendationsService";
import { formatDate } from "../utils/validation";

export default function PaperDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const [savedIds, setSavedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.justAnalyzed ? "Analysis complete. Your results are ready." : "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([getPaper(id), getRecommendations()])
      .then(([paperResult, recommendationsResult]) => {
        if (!active) return;
        if (paperResult.status === "fulfilled") setRecord(paperResult.value);
        else setError(errorMessage(paperResult.reason, "Could not load this paper."));
        if (recommendationsResult.status === "fulfilled") {
          setSavedIds(recommendationsResult.value.map((item) => String(item.recommendationId)));
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const removePaper = async () => {
    setDeleteBusy(true);
    setError("");
    try {
      await deletePaper(id);
      navigate("/history", { replace: true, state: { notice: "Paper and its related records were deleted." } });
    } catch (requestError) { setError(errorMessage(requestError, "Could not delete this paper.")); }
    finally { setDeleteBusy(false); setConfirmDelete(false); }
  };

  if (loading) return <InlineLoading label="Loading analysis results" />;
  if (error && !record) return <div className="page-stack"><Alert>{error}</Alert><Link className="text-link" to="/history"><ArrowLeft size={15} /> Back to history</Link></div>;
  if (!record) return null;

  const { paper, analyses = [] } = record;
  const latestFromNavigation = location.state?.analysis;
  const latest = latestFromNavigation || analyses[0];
  const paperType = paper.inputType === "arxiv" ? "ARXIV PAPER" : "PDF UPLOAD";
  return (
    <div className="page-stack">
      <Link className="back-link" to="/history"><ArrowLeft size={16} /> Paper history</Link>
      {error ? <Alert>{error}</Alert> : null}
      {notice ? <Alert tone="success" onDismiss={() => setNotice("")}>{notice}</Alert> : null}
      <section className="paper-detail-head surface">
        <div className="paper-title-mark"><FileText size={22} /></div>
        <div className="paper-title-content"><div className="eyebrow">{paperType}</div><h1>{paper.title || "Untitled paper"}</h1><div className="paper-meta"><span><CalendarDays size={14} /> Added {formatDate(paper.createdAt)}</span>{paper.arxivId ? <span>arXiv:{paper.arxivId}</span> : null}</div></div>
        <Button variant="quiet" icon={Trash2} onClick={() => setConfirmDelete(true)}>Delete paper</Button>
      </section>
      {latest?.status === "failed" ? <Alert>{latest.error?.message || "This analysis could not be completed."}</Alert> : null}
      {latest?.status === "processing" ? <div className="surface processing-banner"><span className="status-pulse" />This analysis is still processing.</div> : null}
      {latest?.status === "completed" ? <AnalysisResult analysis={latest} savedIds={savedIds} onSavedChange={(venueId) => setSavedIds((current) => [...current, String(venueId)])} /> : null}
      {!latest ? <div className="empty-inline">No analysis result is available for this paper.</div> : null}
      {analyses.length > 1 ? <section className="surface prior-analyses"><div className="eyebrow">ANALYSIS HISTORY</div><h2>Previous runs</h2><div className="prior-list">{analyses.slice(1).map((analysis) => <div key={analysis._id} className="prior-row"><span className={`status-badge status-${analysis.status}`}>{analysis.status}</span><span>{analysis.rankedConferences?.length || 0} recommendations</span><span>{formatDate(analysis.createdAt)}</span></div>)}</div></section> : null}
      {confirmDelete ? <ConfirmDialog title="Delete this paper?" busy={deleteBusy} onCancel={() => setConfirmDelete(false)} onConfirm={removePaper}>This deletes the paper and all its analyses, saved recommendations, and any uploaded PDF.</ConfirmDialog> : null}
    </div>
  );
}
