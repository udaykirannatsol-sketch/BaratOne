import { useState } from "react";
import { Bell, ChevronRight, Mail, ShieldCheck, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import "./Settings.css";

const DEFAULT_PREFERENCES = { email: true, security: true, product: false };

function readPreferences(userId) {
  try {
    const stored = localStorage.getItem(`barathone.notifications.${userId}`);
    if (!stored) return { preferences: { ...DEFAULT_PREFERENCES }, error: "" };

    const parsed = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Saved notification preferences are invalid.");
    }

    return {
      preferences: {
        email: typeof parsed.email === "boolean" ? parsed.email : DEFAULT_PREFERENCES.email,
        security: typeof parsed.security === "boolean" ? parsed.security : DEFAULT_PREFERENCES.security,
        product: typeof parsed.product === "boolean" ? parsed.product : DEFAULT_PREFERENCES.product,
      },
      error: "",
    };
  } catch (error) {
    return {
      preferences: null,
      error: error.message || "Unable to load notification preferences.",
    };
  }
}

function Settings({ user, onOpenProfile }) {
  const [initialState] = useState(() => readPreferences(user.id));
  const [preferences, setPreferences] = useState(initialState.preferences);
  const [loadError, setLoadError] = useState(initialState.error);
  const [saving, setSaving] = useState(false);

  function handleChange(event) {
    setPreferences((current) => ({
      ...current,
      [event.target.name]: event.target.checked,
    }));
  }

  function handleSave(event) {
    event.preventDefault();
    setSaving(true);

    try {
      localStorage.setItem(
        `barathone.notifications.${user.id}`,
        JSON.stringify(preferences)
      );
      toast.success("Settings saved.");
    } catch {
      toast.error("Unable to save settings. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="settings-page">
      <header className="settings-heading">
        <div className="settings-heading-icon"><ShieldCheck size={30} /></div>
        <div>
          <h1>Settings</h1>
          <p>Manage your account and notification preferences</p>
        </div>
      </header>

      <div className="settings-grid">
        <section className="settings-card">
          <div className="settings-card-heading">
            <span className="settings-card-icon"><Bell size={20} /></span>
            <div>
              <h2>Notifications</h2>
              <p>Choose the updates you want to receive.</p>
            </div>
          </div>

          {loadError ? (
            <div className="settings-load-error" role="alert">
              <p>{loadError}</p>
              <button type="button" onClick={() => {
                setPreferences({ ...DEFAULT_PREFERENCES });
                setLoadError("");
              }}>
                Use default preferences
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave}>
              <label className="settings-toggle">
                <span><strong>Email updates</strong><small>Account and service updates</small></span>
                <input type="checkbox" name="email" checked={preferences.email} onChange={handleChange} />
              </label>
              <label className="settings-toggle">
                <span><strong>Security alerts</strong><small>Important sign-in and account alerts</small></span>
                <input type="checkbox" name="security" checked={preferences.security} onChange={handleChange} />
              </label>
              <label className="settings-toggle">
                <span><strong>Product news</strong><small>Occasional feature announcements</small></span>
                <input type="checkbox" name="product" checked={preferences.product} onChange={handleChange} />
              </label>
              <button type="submit" className="settings-save-button" disabled={saving}>
                {saving ? "Saving..." : "Save preferences"}
              </button>
            </form>
          )}
        </section>

        <section className="settings-card settings-account-card">
          <div className="settings-card-heading">
            <span className="settings-card-icon"><UserRound size={20} /></span>
            <div>
              <h2>Account</h2>
              <p>Update your profile and security details.</p>
            </div>
          </div>
          <div className="settings-account-summary">
            <strong>{user.fullName}</strong>
            <span><Mail size={15} />{user.email}</span>
          </div>
          <button type="button" className="settings-profile-button" onClick={onOpenProfile}>
            Manage profile and security <ChevronRight size={18} />
          </button>
        </section>
      </div>
    </div>
  );
}

export default Settings;
