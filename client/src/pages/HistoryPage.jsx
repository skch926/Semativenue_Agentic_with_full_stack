import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, FileClock, FileText, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Button from "../components/common/Button";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { Alert, EmptyState, InlineLoading, PageHeading } from "../components/common/Feedback";
import { errorMessage } from "../services/apiClient";
import { deletePaper, getHistory } from "../services/papersService";
import { formatDate } from "../utils/validation";

export default function HistoryPage() {
  const location = useLocation();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState("desc");
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [notice, setNotice] = useState(location.state?.notice || "");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try { setHistory(await getHistory({ page, limit: 10, order, q: search })); }
    catch (requestError) { setError(errorMessage(requestError, "Could not load your paper history.")); }
    finally { setLoading(false); }
  }, [page, order, search]);

  useEffect(() => { load(); }, [load]);

  const confirmDelete = async () => {
    if (!deleting?.paper?._id) return;
    setDeleteBusy(true);
    setError("");
    try {
      await deletePaper(deleting.paper._id);
      setDeleting(null);
      setNotice("Paper and its analysis history were deleted.");
      await load();
    } catch (requestError) { setError(errorMessage(requestError, "Could not delete this paper.")); }
    finally { setDeleteBusy(false); }
  };

  const submitSearch = (event) => { event.preventDefault(); setPage(1); setSearch(query.trim()); };
  const items = history?.items || [];
  const pagination = history?.pagination;

  return (
    <div className="page-stack">
      <PageHeading eyebrow="YOUR LIBRARY" title="Paper history" description="Search and revisit the papers you have analyzed." action={<Link className="button button-primary" to="/analyze"><FileText size={17} /> New analysis</Link>} />
      {error ? <Alert>{error}</Alert> : null}
      {notice ? <Alert tone="success" onDismiss={() => setNotice("")}>{notice}</Alert> : null}
      <section className="surface history-surface">
        <div className="history-toolbar"><form className="search-form" onSubmit={submitSearch}><Search size={17} /><input aria-label="Search paper history" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search titles or arXiv IDs" /><button type="submit">Search</button></form><button className="sort-button" onClick={() => { setPage(1); setOrder(order === "desc" ? "asc" : "desc"); }}>{order === "desc" ? <ArrowDown size={15} /> : <ArrowUp size={15} />} Newest first</button></div>
        {loading ? <InlineLoading label="Loading paper history" /> : items.length ? <>
          <div className="history-table-wrap"><table className="history-table"><thead><tr><th>Paper</th><th>Status</th><th>Recommendations</th><th>Analyzed</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{items.map((item) => <tr key={item.id}>
            <td><Link className="paper-cell" to={item.paper?._id ? `/papers/${item.paper._id}` : "#"} onClick={(event) => { if (!item.paper?._id) event.preventDefault(); }}><span className="table-file-icon"><FileText size={17} /></span><span><strong>{item.paper?.title || "Untitled paper"}</strong><small>{item.paper?.inputType === "arxiv" ? `arXiv · ${item.paper?.arxivId || "ID unavailable"}` : item.paper?.originalFile?.originalName || "PDF upload"}</small></span></Link></td>
            <td><span className={`status-badge status-${item.status}`}>{item.status}</span></td>
            <td>{item.recommendationCount}</td>
            <td className="date-cell">{formatDate(item.createdAt)}</td>
            <td><button className="icon-button delete-icon" aria-label={`Delete ${item.paper?.title || "paper"}`} title="Delete paper and all related analyses" onClick={() => setDeleting(item)}><Trash2 size={16} /></button></td>
          </tr>)}</tbody></table></div>
          <div className="pagination"><span>{pagination?.total || 0} analysis records</span><div><button className="icon-button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={17} /></button><span>Page {pagination?.page || page} of {Math.max(1, pagination?.totalPages || 1)}</span><button className="icon-button" aria-label="Next page" disabled={page >= (pagination?.totalPages || 1)} onClick={() => setPage((current) => current + 1)}><ChevronRight size={17} /></button></div></div>
        </> : <EmptyState icon={FileClock} title={search ? "No papers match that search" : "No papers in your history yet"}>{search ? "Try a different title or arXiv identifier." : "Your completed and in-progress analyses will appear here."}{!search ? <span className="empty-action"><Link className="text-link" to="/analyze">Analyze your first paper <ChevronRight size={15} /></Link></span> : null}</EmptyState>}
      </section>
      {deleting ? <ConfirmDialog title="Delete this paper?" busy={deleteBusy} onCancel={() => setDeleting(null)} onConfirm={confirmDelete}>This removes the paper, its analyses, saved recommendations, and any uploaded PDF from your account.</ConfirmDialog> : null}
    </div>
  );
}
