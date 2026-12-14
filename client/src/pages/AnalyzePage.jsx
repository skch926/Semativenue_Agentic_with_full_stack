import { ArrowRight, FileText, FileUp, LoaderCircle, UploadCloud, X } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../components/common/Button";
import { Alert, PageHeading } from "../components/common/Feedback";
import { analyzeArxiv, analyzePdf } from "../services/papersService";
import { errorMessage } from "../services/apiClient";
import { formatBytes, validatePdf } from "../utils/validation";

const configuredLimit = Number(import.meta.env.VITE_MAX_UPLOAD_SIZE_BYTES);
const maxUploadBytes = Number.isFinite(configuredLimit) && configuredLimit > 0 ? configuredLimit : 20 * 1024 * 1024;
const arxivPattern = /^(?:\d{4}\.\d{4,5}|[A-Za-z][A-Za-z.-]*\/\d{7})(?:v\d+)?$/;

export default function AnalyzePage() {
  const navigate = useNavigate();
  const fileInput = useRef(null);
  const [mode, setMode] = useState("arxiv");
  const [arxivId, setArxivId] = useState("");
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const chooseFile = (nextFile) => {
    setError("");
    if (!nextFile) return;
    const validation = validatePdf(nextFile, maxUploadBytes);
    if (validation) {
      setFile(null);
      setError(validation);
      return;
    }
    setFile(nextFile);
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (mode === "arxiv" && !arxivPattern.test(arxivId.trim())) {
      setError("Enter a valid arXiv ID, such as 2405.12345.");
      return;
    }
    if (mode === "pdf") {
      const validation = validatePdf(file, maxUploadBytes);
      if (validation) { setError(validation); return; }
    }

    setBusy(true);
    setProgress(0);
    try {
      const result = mode === "arxiv"
        ? await analyzeArxiv(arxivId.trim())
        : await analyzePdf(file, setProgress);
      navigate(`/papers/${result.paper._id}`, { state: { analysis: result.analysis, justAnalyzed: true } });
    } catch (requestError) {
      setError(errorMessage(requestError, "The analysis could not be completed."));
      setBusy(false);
    }
  };

  return (
    <div className="page-stack page-narrow">
      <PageHeading eyebrow="NEW ANALYSIS" title="Find a venue for your paper." description="Share an arXiv identifier or upload a PDF. The AI service will rank venues against your paper’s content." />
      <form className="surface analyze-card" onSubmit={submit}>
        <div className="mode-switch" role="tablist" aria-label="Paper input type">
          <button type="button" role="tab" aria-selected={mode === "arxiv"} className={mode === "arxiv" ? "mode-active" : ""} onClick={() => { setMode("arxiv"); setError(""); }}><FileText size={16} /> arXiv paper</button>
          <button type="button" role="tab" aria-selected={mode === "pdf"} className={mode === "pdf" ? "mode-active" : ""} onClick={() => { setMode("pdf"); setError(""); }}><FileUp size={16} /> PDF upload</button>
        </div>
        {error ? <Alert>{error}</Alert> : null}
        {mode === "arxiv" ? <div className="analyze-input-section">
          <label className="field"><span>arXiv identifier</span><input value={arxivId} onChange={(event) => setArxivId(event.target.value)} placeholder="2405.12345" autoComplete="off" disabled={busy} aria-describedby="arxiv-help" /></label>
          <p id="arxiv-help" className="field-hint">You can include a version suffix, for example 2405.12345v2.</p>
        </div> : <div className="analyze-input-section">
          <input ref={fileInput} className="sr-only" type="file" accept=".pdf,application/pdf,application/octet-stream" onChange={(event) => chooseFile(event.target.files?.[0])} disabled={busy} />
          {file ? <div className="selected-file"><span className="file-icon"><FileText size={19} /></span><span className="selected-file-info"><strong>{file.name}</strong><small>{formatBytes(file.size)} · PDF document</small></span><button type="button" className="icon-button" onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ""; }} aria-label="Remove selected file" disabled={busy}><X size={17} /></button></div> : <button type="button" className={`upload-zone ${dragging ? "upload-zone-drag" : ""}`} onClick={() => fileInput.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files?.[0]); }} disabled={busy}>
            <span className="upload-icon"><UploadCloud size={23} /></span><strong>Drop your PDF here or <span>browse files</span></strong><small>PDF only · Maximum {formatBytes(maxUploadBytes)}</small>
          </button>}
        </div>}
        {busy ? <div className="analysis-progress" role="status"><div className="progress-top"><span><LoaderCircle className="spin" size={16} />{mode === "pdf" && progress >= 100 ? "Upload complete · analyzing paper" : mode === "pdf" ? "Uploading paper" : "Analyzing paper"}</span>{mode === "pdf" ? <strong>{progress}%</strong> : null}</div><div className="progress-track"><span style={{ width: `${mode === "pdf" ? progress : 42}%` }} /></div><small>Analysis can take a few minutes while the model reviews the paper.</small></div> : null}
        <div className="analyze-footer"><div className="privacy-note"><span className="privacy-dot" /> Your analysis is saved to your account history.</div><Button type="submit" icon={ArrowRight} loading={busy} disabled={busy || (mode === "arxiv" ? !arxivId.trim() : !file)}>Analyze paper</Button></div>
      </form>
      <div className="analysis-note"><span className="note-mark">i</span><p>Scores are model ranking scores, not acceptance probabilities. Review the venue scope and explanation before making a submission decision.</p></div>
    </div>
  );
}
