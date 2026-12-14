import { ArrowUpRight, BookmarkCheck, FileText, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../components/common/Button";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { Alert, EmptyState, InlineLoading, PageHeading } from "../components/common/Feedback";
import { errorMessage } from "../services/apiClient";
import { deleteRecommendation, getRecommendations } from "../services/recommendationsService";
import { formatDate } from "../utils/validation";

export default function RecommendationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try { setItems(await getRecommendations()); }
    catch (requestError) { setError(errorMessage(requestError, "Could not load saved venues.")); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async () => {
    setBusy(true);
    try {
      await deleteRecommendation(deleting.id);
      setItems((current) => current.filter((item) => item.id !== deleting.id));
      setDeleting(null);
    } catch (requestError) { setError(errorMessage(requestError, "Could not remove this saved venue.")); }
    finally { setBusy(false); }
  };

  return (
    <div className="page-stack">
      <PageHeading eyebrow="YOUR SHORTLIST" title="Saved venues" description="Recommendations you chose to keep for submission planning." action={<Link to="/history" className="text-link">Browse paper history <ArrowUpRight size={15} /></Link>} />
      {error ? <Alert>{error}</Alert> : null}
      {loading ? <InlineLoading label="Loading saved venues" /> : items.length ? <div className="saved-grid">{items.map((item) => <article key={item.id} className="surface saved-card">
        <div className="saved-card-top"><span className="saved-card-icon"><BookmarkCheck size={18} /></span><span className="saved-date">Saved {formatDate(item.savedAt)}</span><button className="icon-button delete-icon" aria-label={`Remove ${item.conference?.name || "saved venue"}`} onClick={() => setDeleting(item)}><Trash2 size={16} /></button></div>
        <div className="eyebrow">CONFERENCE RECOMMENDATION</div><h2>{item.conference?.name || "Unnamed venue"}</h2>
        {typeof item.conference?.score === "number" ? <div className="saved-score"><span>Model score</span><strong>{item.conference.score.toFixed(3)}</strong></div> : null}
        {item.conference?.description ? <p className="saved-description">{item.conference.description}</p> : null}
        <div className="saved-card-footer"><span><FileText size={14} />{item.paper?.title || "Paper unavailable"}</span>{item.paper?._id ? <Link to={`/papers/${item.paper._id}`} className="text-link">View paper <ArrowUpRight size={14} /></Link> : null}</div>
      </article>)}</div> : <div className="surface"><EmptyState icon={BookmarkCheck} title="No saved venues yet">Save promising recommendations from an analysis to collect them here.</EmptyState></div>}
      {deleting ? <ConfirmDialog title="Remove this saved venue?" confirmLabel="Remove venue" busy={busy} onCancel={() => setDeleting(null)} onConfirm={remove}>This removes the saved recommendation from your shortlist. The analysis result will remain in your paper history.</ConfirmDialog> : null}
    </div>
  );
}
