import { Award, BookmarkPlus, Check, FileText } from "lucide-react";
import { useState } from "react";
import { errorMessage } from "../../services/apiClient";
import { saveRecommendation } from "../../services/recommendationsService";
import Button from "../common/Button";
import { Alert } from "../common/Feedback";

function Score({ value }) {
  if (typeof value !== "number" || !Number.isFinite(value)) return <span className="score-empty">No score returned</span>;
  // Current analyses use a 0–1 match score (higher = better). Older analyses
  // stored scores on a different, negative scale; show only their number.
  const onUnitScale = value >= 0 && value <= 1;
  const width = `${Math.max(4, value * 100)}%`;
  return (
    <div className="score-wrap" title={onUnitScale ? "Match score from 0 to 1 (higher is better)" : "Score from an older analysis (different scale)"}>
      <span className="score-number">{value.toFixed(3)}</span>
      {onUnitScale ? <span className="score-track"><span style={{ width }} /></span> : null}
    </div>
  );
}

function VenueCard({ venue, index, saved, onSavedChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const handleSave = async () => {
    setBusy(true);
    setError("");
    try {
      await saveRecommendation(venue._id);
      onSavedChange(venue._id);
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not save this venue."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <article className="venue-card">
      <div className="venue-rank">{String(index + 1).padStart(2, "0")}</div>
      <div className="venue-content">
        <div className="venue-heading"><div><span className="venue-kicker">RECOMMENDATION {index + 1}</span><h3>{venue.name || "Unnamed venue"}</h3></div><Score value={venue.score} /></div>
        {venue.description ? <p className="venue-description">{venue.description}</p> : null}
        {error ? <Alert>{error}</Alert> : null}
        <div className="venue-footer">
          <span className="venue-source"><FileText size={14} /> AI-ranked venue</span>
          {saved ? <span className="saved-indicator"><Check size={15} /> Saved</span> : <Button variant="quiet" size="sm" icon={BookmarkPlus} loading={busy} onClick={handleSave}>Save venue</Button>}
        </div>
      </div>
    </article>
  );
}

export default function AnalysisResult({ analysis, savedIds = [], onSavedChange = () => {} }) {
  if (!analysis) return null;
  const ranked = Array.isArray(analysis.rankedConferences) ? analysis.rankedConferences : [];
  const savedSet = new Set(savedIds.map(String));
  return (
    <div className="result-section">
      <div className="section-title-row"><div><div className="eyebrow">ANALYSIS OUTPUT</div><h2>Venue recommendations</h2></div><span className="result-count"><Award size={15} />{ranked.length} ranked</span></div>
      {ranked.length ? <div className="venue-list">{ranked.map((venue, index) => <VenueCard key={venue._id || `${venue.name}-${index}`} venue={venue} index={index} saved={savedSet.has(String(venue._id))} onSavedChange={onSavedChange} />)}</div> : <div className="empty-inline">No ranked venues were returned for this analysis.</div>}
      {analysis.explanation ? <section className="explanation-card"><div className="explanation-icon"><FileText size={17} /></div><div><div className="eyebrow">MODEL EXPLANATION</div><p>{analysis.explanation}</p></div></section> : null}
      {analysis.metrics && Object.keys(analysis.metrics).length ? <section className="metrics-row"><div className="eyebrow">RANKING METRICS</div><div className="metrics-grid">{Object.entries(analysis.metrics).map(([name, value]) => <div className="metric-pill" key={name}><span>{name}</span><strong>{typeof value === "number" ? value.toFixed(3) : typeof value === "object" ? JSON.stringify(value) : String(value)}</strong></div>)}</div></section> : null}
    </div>
  );
}
