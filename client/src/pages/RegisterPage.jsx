import { ArrowRight, Check } from "lucide-react";
import PasswordInput from "../components/common/PasswordInput";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../services/apiClient";
import { validatePassword } from "../utils/validation";
import Button from "../components/common/Button";
import { Alert } from "../components/common/Feedback";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  // Kept outside `form` so it is never sent to the server.
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const passwordValid = validatePassword(form.password);
  const passwordsMatch = confirmPassword.length > 0 && confirmPassword === form.password;

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!passwordValid) {
      setError("Use 8–72 characters with at least one letter and one number.");
      return;
    }
    if (confirmPassword !== form.password) {
      setError("The two passwords do not match. Type the same password in both fields.");
      return;
    }
    setBusy(true);
    try {
      await register(form);
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to create your account."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-form-wrap">
      <div className="auth-form-heading"><div className="eyebrow">GET STARTED</div><h2>Create your account</h2><p>A private place to organize papers and venue ideas.</p></div>
      {error ? <Alert>{error}</Alert> : null}
      <form className="form-stack" onSubmit={submit}>
        <label className="field"><span>Full name</span><input name="name" autoComplete="name" minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Your name" required /></label>
        <label className="field"><span>Email address</span><input type="email" name="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@university.edu" required /></label>
        <label className="field"><span>Password</span><PasswordInput name="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Create a strong password" required /><small className="field-hint">8–72 bytes, with a letter and a number.</small></label>
        <label className="field"><span>Confirm password</span><PasswordInput name="confirmPassword" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Type the same password again" required /></label>
        <div className={`password-check ${passwordValid ? "password-check-ok" : ""}`}><Check size={14} />Password requirements {passwordValid ? "met" : "not met"}</div>
        <div className={`password-check ${passwordsMatch ? "password-check-ok" : ""}`}><Check size={14} />Passwords {passwordsMatch ? "match" : "do not match yet"}</div>
        <Button type="submit" className="auth-submit" icon={ArrowRight} loading={busy}>Create account</Button>
      </form>
      <div className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></div>
    </div>
  );
}
