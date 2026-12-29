import { useCallback, useEffect, useRef, useState } from "react";
import {
  UserRound, Pencil, Save, X, Mail, CalendarDays, Camera,
  ImagePlus, LockKeyhole, Bell, ChevronRight, Check,
  ShieldCheck
} from "lucide-react";
import toast from "react-hot-toast";
import { getProfile, updateProfile, uploadAvatar } from "../../services/profile";
import { changePassword, updateEmail } from "../../services/auth";
import "./Profile.css";

const EMPTY_PREFS = { email: true, security: true, product: false };

function Profile({ onProfileUpdated }) {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ fullName: "", bio: "", avatarUrl: "" });
  const [editing, setEditing] = useState(false);
  const [activeDialog, setActiveDialog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [emailForm, setEmailForm] = useState("");
  const [prefs, setPrefs] = useState(EMPTY_PREFS);
  const fileInputRef = useRef(null);
  const dialogRef = useRef(null);

  const loadProfile = useCallback(async () => {
    try {
      const data = await getProfile();
      setProfile(data);
      setForm({ fullName: data.fullName || "", bio: data.bio || "", avatarUrl: data.avatarUrl || "" });
      setEmailForm(data.email || "");
      onProfileUpdated?.(data);
      const stored = localStorage.getItem(`barathone.notifications.${data.id}`);
      setPrefs(stored ? { ...EMPTY_PREFS, ...JSON.parse(stored) } : EMPTY_PREFS);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [onProfileUpdated]);

  useEffect(() => { loadProfile(); }, [loadProfile]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  useEffect(() => {
    if (!editing && !activeDialog) return undefined;

    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    const focusable = dialog?.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    focusable?.[0]?.focus();

    function handleDialogKeyDown(event) {
      if (event.key === "Escape") {
        setEditing(false);
        setActiveDialog(null);
        return;
      }

      if (event.key !== "Tab" || !focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleDialogKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDialogKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [editing, activeDialog]);

  function syncProfile(updated) {
    setProfile(updated);
    setForm({ fullName: updated.fullName || "", bio: updated.bio || "", avatarUrl: updated.avatarUrl || "" });
    setEmailForm(updated.email || "");
    onProfileUpdated?.(updated);
  }

  function handleChange(event) {
    setForm((previous) => ({ ...previous, [event.target.name]: event.target.value }));
  }

  function handlePhotoSelect(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Please select JPG, PNG or WEBP image.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size must not exceed 5 MB.");
      event.target.value = "";
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleUploadPhoto() {
    if (!selectedFile) {
      fileInputRef.current?.click();
      return;
    }
    setUploading(true);
    try {
      const updated = await uploadAvatar(selectedFile);
      syncProfile(updated);
      setSelectedFile(null);
      setPreviewUrl("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("Profile photo uploaded successfully!");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const updated = await updateProfile(form);
      syncProfile(updated);
      setEditing(false);
      toast.success("Profile updated successfully!");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordSave(event) {
    event.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      return toast.error("New passwords do not match.");
    }
    setSaving(true);
    try {
      await changePassword(passwordForm);
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setActiveDialog(null);
      toast.success("Password changed successfully!");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleEmailSave(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await updateEmail({ email: emailForm });
      syncProfile({ ...profile, email: result.user.email });
      setActiveDialog(null);
      toast.success("Email updated successfully!");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  function savePreferences(event) {
    event.preventDefault();
    localStorage.setItem(`barathone.notifications.${profile.id}`, JSON.stringify(prefs));
    setActiveDialog(null);
    toast.success("Notification preferences saved!");
  }

  if (loading) return <div className="profile-loading"><span className="profile-spinner" />Loading profile...</div>;
  if (!profile) return <div className="profile-loading">Unable to load profile.</div>;

  const initials = (profile.fullName || "User").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const avatar = previewUrl || profile.avatarUrl;
  const joined = profile.createdAt ? new Date(profile.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "Not available";

  return (
    <div className="profile-page">
      <header className="profile-heading">
        <div className="profile-heading-icon"><UserRound size={34} /></div>
        <div>
          <h1>My Profile</h1>
          <p>Your personal information and preferences</p>
        </div>
      </header>

      <div className="profile-grid-top">
        <section className="profile-card profile-identity">
          <div className="profile-cover" />
          <div className="profile-avatar-wrap">
            <div className="profile-identity-avatar">
              {avatar ? <img src={avatar} alt="" /> : <span>{initials}</span>}
            </div>
            <button type="button" className="profile-camera-button" onClick={() => fileInputRef.current?.click()} aria-label="Choose profile photo">
              <Camera size={18} />
            </button>
          </div>
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoSelect} hidden />
          <div className="profile-identity-copy">
            <h2>{profile.fullName || "User"} <Check size={15} className="profile-verified" /></h2>
            <p><Mail size={17} />{profile.email}</p>
            <button type="button" className="profile-edit-btn" onClick={() => setEditing(true)}>
              <Pencil size={17} /> Edit Profile
            </button>
          </div>
        </section>

        <section className="profile-card profile-information">
          <h2>Profile Information</h2>
          <dl>
            <div><dt><UserRound size={19} /></dt><dd><span>Full Name</span><strong>{profile.fullName || "Not added"}</strong></dd></div>
            <div><dt><Mail size={19} /></dt><dd><span>Email Address</span><strong>{profile.email}</strong></dd></div>
            <div><dt><CalendarDays size={19} /></dt><dd><span>Member Since</span><strong>{joined}</strong></dd></div>
          </dl>
          <span className="profile-active-badge">Active</span>
        </section>
      </div>

      <div className="profile-grid-bottom">
        <section className="profile-card profile-photo-card">
          <h2>Profile Photo</h2>
          <p>Upload a new profile photo</p>
          <div className="profile-photo-row">
            <div className="profile-photo-preview">
              {avatar ? <img src={avatar} alt="Selected profile preview" /> : <span>{initials}</span>}
            </div>
            <button type="button" className="profile-choose-btn" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
              <ImagePlus size={19} /> Choose Photo
            </button>
            <button type="button" className="profile-save-photo-btn" onClick={handleUploadPhoto} disabled={uploading}>
              {uploading ? "Uploading..." : "Save Photo"}
            </button>
          </div>
          <small>JPG, PNG, WEBP · Maximum 5 MB</small>
        </section>

        <section className="profile-card profile-quick-card">
          <h2>Quick Actions</h2>
          <button type="button" onClick={() => setActiveDialog("password")}><span className="quick-icon"><LockKeyhole size={19} /></span><strong>Change Password</strong><ChevronRight size={19} /></button>
          <button type="button" onClick={() => { setEmailForm(profile.email || ""); setActiveDialog("email"); }}><span className="quick-icon"><Mail size={19} /></span><strong>Update Email</strong><ChevronRight size={19} /></button>
          <button type="button" onClick={() => setActiveDialog("notifications")}><span className="quick-icon"><Bell size={19} /></span><strong>Manage Notifications</strong><ChevronRight size={19} /></button>
        </section>
      </div>

      {editing && (
        <div className="profile-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setEditing(false)}>
          <section ref={dialogRef} className="profile-modal" role="dialog" aria-modal="true" aria-labelledby="edit-profile-title">
            <div className="profile-modal-header"><div><h2 id="edit-profile-title">Edit Profile</h2><p>Update your public account details</p></div><button type="button" onClick={() => setEditing(false)} aria-label="Close"><X size={20} /></button></div>
            <form className="profile-form" onSubmit={handleSave}>
              <label>Full Name<input name="fullName" value={form.fullName} onChange={handleChange} maxLength={100} required /></label>
              <label>Bio<textarea name="bio" value={form.bio} onChange={handleChange} maxLength={500} rows={4} placeholder="Tell us about yourself..." /></label>
              <div className="profile-modal-actions"><button type="button" className="profile-cancel-btn" onClick={() => { setForm({ fullName: profile.fullName || "", bio: profile.bio || "", avatarUrl: profile.avatarUrl || "" }); setEditing(false); }}>Cancel</button><button type="submit" className="profile-save-btn" disabled={saving}><Save size={17} />{saving ? "Saving..." : "Save Changes"}</button></div>
            </form>
          </section>
        </div>
      )}

      {activeDialog && (
        <div className="profile-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setActiveDialog(null)}>
          <section ref={dialogRef} className="profile-modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
            <div className="profile-modal-header"><div><h2 id="dialog-title">{activeDialog === "password" ? "Change Password" : activeDialog === "email" ? "Update Email" : "Notification Preferences"}</h2><p>{activeDialog === "notifications" ? "Choose which updates you receive" : "Securely update your account"}</p></div><button type="button" onClick={() => setActiveDialog(null)} aria-label="Close"><X size={20} /></button></div>
            {activeDialog === "password" && (
              <form className="profile-form" onSubmit={handlePasswordSave}>
                <label>Current Password<input type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} required /></label>
                <label>New Password<input type="password" autoComplete="new-password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} minLength={8} maxLength={72} required /></label>
                <label>Confirm New Password<input type="password" autoComplete="new-password" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })} required /></label>
                <div className="profile-modal-actions"><button type="button" className="profile-cancel-btn" onClick={() => setActiveDialog(null)}>Cancel</button><button type="submit" className="profile-save-btn" disabled={saving}>{saving ? "Saving..." : "Change Password"}</button></div>
              </form>
            )}
            {activeDialog === "email" && (
              <form className="profile-form" onSubmit={handleEmailSave}>
                <label>Email Address<input type="email" value={emailForm} onChange={(e) => setEmailForm(e.target.value)} maxLength={254} required /></label>
                <div className="profile-modal-actions"><button type="button" className="profile-cancel-btn" onClick={() => setActiveDialog(null)}>Cancel</button><button type="submit" className="profile-save-btn" disabled={saving}>{saving ? "Saving..." : "Update Email"}</button></div>
              </form>
            )}
            {activeDialog === "notifications" && (
              <form className="profile-preferences" onSubmit={savePreferences}>
                {[["email","Email updates","Receive account and service updates"],["security","Security alerts","Important sign-in and account alerts"],["product","Product news","Occasional feature announcements"]].map(([key, title, description]) => (
                  <label key={key}><span><strong>{title}</strong><small>{description}</small></span><input type="checkbox" checked={prefs[key]} onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })} /><i /></label>
                ))}
                <div className="profile-modal-actions"><button type="button" className="profile-cancel-btn" onClick={() => setActiveDialog(null)}>Cancel</button><button type="submit" className="profile-save-btn"><ShieldCheck size={17} />Save Preferences</button></div>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default Profile;
