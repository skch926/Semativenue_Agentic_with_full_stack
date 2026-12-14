import { KeyRound, Save, ShieldCheck, UserRound } from "lucide-react";
import PasswordInput from "../components/common/PasswordInput";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../components/common/Button";
import { Alert, InlineLoading, PageHeading } from "../components/common/Feedback";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../services/apiClient";
import { changePassword, getProfile, updateProfile } from "../services/usersService";
import { validatePassword } from "../utils/validation";

export default function ProfilePage() {
  const { updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState({ name: "", email: "" });
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    getProfile().then((user) => { if (active) setProfile({ name: user.name || "", email: user.email || "" }); })
      .catch((requestError) => { if (active) setError(errorMessage(requestError, "Could not load your profile.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const saveProfile = async (event) => {
    event.preventDefault(); setSavingProfile(true); setError(""); setNotice("");
    try {
      const user = await updateProfile(profile);
      updateUser(user);
      setNotice("Your profile has been updated.");
    } catch (requestError) { setError(errorMessage(requestError, "Could not update your profile.")); }
    finally { setSavingProfile(false); }
  };

  const savePassword = async (event) => {
    event.preventDefault(); setSavingPassword(true); setError(""); setNotice("");
    if (!validatePassword(passwords.newPassword)) {
      setError("Use 8–72 bytes with at least one letter and one number."); setSavingPassword(false); return;
    }
    try {
      await changePassword(passwords);
      logout();
      navigate("/login", { replace: true, state: { notice: "Password updated. Sign in again with your new password." } });
    } catch (requestError) { setError(errorMessage(requestError, "Could not change your password.")); }
    finally { setSavingPassword(false); }
  };

  if (loading) return <InlineLoading label="Loading account settings" />;
  return (
    <div className="page-stack page-narrow">
      <PageHeading eyebrow="ACCOUNT" title="Profile and security" description="Manage the account details used for your research workspace." />
      {error ? <Alert>{error}</Alert> : null}
      {notice ? <Alert tone="success" onDismiss={() => setNotice("")}>{notice}</Alert> : null}
      <section className="surface settings-card"><div className="settings-section-title"><span className="settings-icon"><UserRound size={18} /></span><div><h2>Profile details</h2><p>Your name and email address.</p></div></div>
        <form className="form-stack" onSubmit={saveProfile}>
          <label className="field"><span>Full name</span><input minLength={2} maxLength={100} value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} required /></label>
          <label className="field"><span>Email address</span><input type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} required /></label>
          <div className="settings-submit"><Button type="submit" icon={Save} loading={savingProfile}>Save profile</Button></div>
        </form>
      </section>
      <section className="surface settings-card"><div className="settings-section-title"><span className="settings-icon settings-icon-blue"><KeyRound size={18} /></span><div><h2>Change password</h2><p>Your current session will end after the password is changed.</p></div></div>
        <form className="form-stack" onSubmit={savePassword}>
          <label className="field"><span>Current password</span><PasswordInput autoComplete="current-password" value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} required /></label>
          <label className="field"><span>New password</span><PasswordInput autoComplete="new-password" value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} required /><small className="field-hint">8–72 bytes, with a letter and a number.</small></label>
          <div className="password-security-note"><ShieldCheck size={16} /> Passwords are stored securely by the server.</div>
          <div className="settings-submit"><Button type="submit" variant="secondary" icon={KeyRound} loading={savingPassword}>Update password</Button></div>
        </form>
      </section>
    </div>
  );
}
