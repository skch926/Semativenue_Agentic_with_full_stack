import { ArrowRight, Sparkles } from "lucide-react";
import PasswordInput from "../components/common/PasswordInput";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../services/apiClient";
import Button from "../components/common/Button";
import { Alert } from "../components/common/Feedback";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const notice = location.state?.notice;

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(form);
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to sign in."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-form-wrap">
      <div className="auth-mobile-brand"><span className="brand-mark"><Sparkles size={17} /></span> SemantiVenue</div>
      <div className="auth-form-heading"><div className="eyebrow">WELCOME BACK</div><h2>Sign in to your workspace</h2><p>Pick up where your research left off.</p></div>
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {error ? <Alert>{error}</Alert> : null}
      <form className="form-stack" onSubmit={submit}>
        <label className="field"><span>Email address</span><input type="email" name="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@university.edu" required /></label>
        <label className="field"><span>Password</span><PasswordInput name="password" autoComplete="current-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Enter your password" required /></label>
        <Button type="submit" className="auth-submit" icon={ArrowRight} loading={busy}>Sign in</Button>
      </form>
      <div className="auth-switch">New to SemantiVenue? <Link to="/register">Create an account</Link></div>
      <div className="auth-terms">By continuing, you agree to use this workspace responsibly and keep your account credentials private.</div>
    </div>
  );
}
