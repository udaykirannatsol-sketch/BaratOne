
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

import {
  Activity,
  Shield,
  Bot,
  GraduationCap,
  BriefcaseBusiness,
  Landmark,
  Siren,
  Wallet,
  Plane,
  MapPin,
  CloudSun,
  FolderLock,
  Users,
  CalendarDays,
  ChartNoAxesCombined,
  Search,
  Bell,
  Menu,
  X,
  ChevronRight,
  ArrowUpRight,
  HeartPulse,
  Clock3,
  Settings,
  Home,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
  ArrowLeft,
  ExternalLink,
  AlertCircle,
  LogOut,
  Volume2,
  Square,
  Send,
} from "lucide-react";

import "./App.css";
import chittiCrop from "./assets/chitti-crop.png";
import Profile from "./features/profile/Profile";
import SettingsPage from "./features/settings/Settings";
import Healthcare from "./features/healthcare/Healthcare";

import {
  clearAuthSession,
  getAuthToken,
  getCurrentUser,
  registerAccount,
  signIn,
} from "./services/auth";

const modules = [
  { id: "healthcare", name: "Healthcare", subtitle: "Health services & records", icon: HeartPulse, color: "mint" },
  { id: "women-safety", name: "Women Safety", subtitle: "Safety tools & support", icon: Shield, color: "rose" },
  { id: "ai-assistant", name: "AI Assistant", subtitle: "Your multilingual assistant", icon: Bot, color: "violet" },
  { id: "education", name: "Education Hub", subtitle: "Learning & resources", icon: GraduationCap, color: "blue" },
  { id: "jobs", name: "Jobs & Career", subtitle: "Career opportunities", icon: BriefcaseBusiness, color: "orange" },
  { id: "government", name: "Government Services", subtitle: "Public services & schemes", icon: Landmark, color: "cyan" },
  { id: "emergency", name: "Emergency Services", subtitle: "Emergency contacts", icon: Siren, color: "red" },
  { id: "finance", name: "Finance Manager", subtitle: "Budget & expenses", icon: Wallet, color: "green" },
  { id: "travel", name: "Travel & Tourism", subtitle: "Explore places in India", icon: Plane, color: "sky" },
  { id: "local-services", name: "Local Services", subtitle: "Services around you", icon: MapPin, color: "pink" },
  { id: "weather", name: "Weather & Alerts", subtitle: "Weather updates", icon: CloudSun, color: "yellow" },
  { id: "documents", name: "Digital Documents", subtitle: "Manage your documents", icon: FolderLock, color: "indigo" },
  { id: "community", name: "Community", subtitle: "Connect & get support", icon: Users, color: "teal" },
  { id: "booking", name: "Smart Booking", subtitle: "Appointments & bookings", icon: CalendarDays, color: "purple" },
  { id: "admin", name: "Admin & Analytics", subtitle: "Platform overview", icon: ChartNoAxesCombined, color: "slate" },
];

function AuthScreen({ onAuthenticated, initialNotice = "" }) {
  const [view, setView] = useState("login");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [notice, setNotice] = useState(initialNotice);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const changeView = (nextView) => {
    setView(nextView);
    setNotice("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setNotice("");
    setIsSubmitting(true);

    const form = new FormData(event.currentTarget);

    try {
      const session = await signIn({
        email: form.get("email"),
        password: form.get("password"),
      });

      onAuthenticated(session);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (event) => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);

    if (form.get("password") !== form.get("confirmPassword")) {
      setNotice("Passwords do not match.");
      return;
    }

    setNotice("");
    setIsSubmitting(true);

    try {
      const session = await registerAccount({
        fullName: form.get("name"),
        email: form.get("email"),
        password: form.get("password"),
      });

      onAuthenticated(session);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = (event) => {
    event.preventDefault();
    setNotice("Password reset is unavailable because no reset service is connected.");
  };

  const title =
    view === "login"
      ? "Welcome back"
      : view === "register"
        ? "Create account"
        : "Reset password";

  const subtitle =
    view === "login"
      ? "Sign in to continue to your BARATHONE workspace."
      : view === "register"
        ? "Set up your profile for the BARATHONE platform."
        : "Enter your email to request a password reset.";

  return (
    <main className="auth-shell">
      <section className="auth-story" aria-label="About BARATHONE">
        <div className="auth-brand">
          <div className="auth-brand-mark" aria-hidden="true">B</div>
          <div>
            <strong>BARATHONE</strong>
            <span>ONE PLATFORM. MANY SERVICES.</span>
          </div>
        </div>

        <div className="auth-story-copy">
          <div className="auth-kicker">
            <span /> YOUR DIGITAL INDIA PLATFORM
          </div>

          <h1>
            One platform.<br />
            <em>Essentially connected.</em>
          </h1>

          <p>
            Healthcare, learning, jobs, public services and everyday support—
            brought together in one thoughtful workspace.
          </p>
        </div>

        <div className="auth-orbit" aria-hidden="true">
          <div className="auth-orbit-ring auth-orbit-one" />
          <div className="auth-orbit-ring auth-orbit-two" />
          <div className="auth-orbit-core"><span>B</span></div>
          <div className="auth-node auth-node-health"><HeartPulse size={18} /></div>
          <div className="auth-node auth-node-learning"><GraduationCap size={18} /></div>
          <div className="auth-node auth-node-safety"><Shield size={18} /></div>
          <div className="auth-node auth-node-ai"><Bot size={18} /></div>
        </div>
      </section>

      <section className="auth-panel" aria-label="Authentication">
        <div className="auth-card">
          {view !== "login" && (
            <button
              className="auth-back"
              type="button"
              onClick={() => changeView("login")}
            >
              <ArrowLeft size={16} /> Back to login
            </button>
          )}

          <div className="auth-mobile-brand">
            <div className="auth-brand-mark" aria-hidden="true">B</div>
            <strong>BARATHONE</strong>
          </div>

          <div className="auth-heading">
            <span className="auth-heading-mark" aria-hidden="true" />
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>

          {view === "login" && (
            <form className="auth-form" onSubmit={handleLogin}>
              <label className="auth-field">
                <span>Email address</span>
                <div className="auth-input-wrap">
                  <Mail size={18} />
                  <input
                    type="email"
                    name="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </label>

              <label className="auth-field">
                <span>Password</span>
                <div className="auth-input-wrap">
                  <LockKeyhole size={18} />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                  />

                  <button
                    className="password-toggle"
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>

              <button
                className="auth-text-action forgot-action"
                type="button"
                onClick={() => changeView("forgot")}
              >
                Forgot password?
              </button>

              {notice && (
                <div className="auth-notice" role="status">
                  <AlertCircle size={16} /> {notice}
                </div>
              )}

              <button className="auth-submit" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Signing in..." : "Sign in"}
              </button>

              <div className="auth-divider">
                <span>or continue with</span>
              </div>

              <a
                className="google-link"
                href="https://accounts.google.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="google-g" aria-hidden="true">G</span>
                Continue with Google
                <ExternalLink size={15} />
              </a>

              <p className="auth-switch">
                New to BARATHONE?
                <button type="button" onClick={() => changeView("register")}>
                  Create account
                </button>
              </p>
            </form>
          )}

          {view === "register" && (
            <form className="auth-form" onSubmit={handleRegister}>
              <label className="auth-field">
                <span>Full name</span>
                <div className="auth-input-wrap">
                  <UserRound size={18} />
                  <input
                    type="text"
                    name="name"
                    placeholder="Your name"
                    autoComplete="name"
                    required
                  />
                </div>
              </label>

              <label className="auth-field">
                <span>Email address</span>
                <div className="auth-input-wrap">
                  <Mail size={18} />
                  <input
                    type="email"
                    name="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </label>

              <label className="auth-field">
                <span>Password</span>
                <div className="auth-input-wrap">
                  <LockKeyhole size={18} />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />

                  <button
                    className="password-toggle"
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>

              <label className="auth-field">
                <span>Confirm password</span>
                <div className="auth-input-wrap">
                  <LockKeyhole size={18} />
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    name="confirmPassword"
                    placeholder="Repeat your password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />

                  <button
                    className="password-toggle"
                    type="button"
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                  >
                    {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>

              {notice && (
                <div className="auth-notice" role="status">
                  <AlertCircle size={16} /> {notice}
                </div>
              )}

              <button className="auth-submit" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating account..." : "Create account"}
              </button>
            </form>
          )}

          {view === "forgot" && (
            <form className="auth-form" onSubmit={handleForgotPassword}>
              <label className="auth-field">
                <span>Email address</span>
                <div className="auth-input-wrap">
                  <Mail size={18} />
                  <input
                    type="email"
                    name="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </label>

              {notice && (
                <div className="auth-notice" role="status">
                  <AlertCircle size={16} /> {notice}
                </div>
              )}

              <button className="auth-submit" type="submit">
                Send reset instructions
              </button>

              <p className="auth-switch">
                Remembered your password?
                <button type="button" onClick={() => changeView("login")}>
                  Back to login
                </button>
              </p>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

// SpeechSynthesis has no standard gender metadata; only these recognizable
// feminine voice names/labels are treated as a positive match.
const FEMALE_VOICE_NAME_PATTERN =
  /\b(?:female|woman|samantha|siri|zira|jenny|aria|ava|emma|allison|susan|linda|karen|joanna|kendra|kimberly|michelle|victoria|hazel|catherine|serena|moira|fiona|tessa|sonia|neerja|aditi|veena|raveena|heera|kavya|priya|kalpana|lekha|sangeeta|swara|maya|meera|isha|ananya|tara)\b/i;

function findFemaleEnglishVoice(voices) {
  const candidates = voices.filter(
    (voice) =>
      voice.lang?.toLowerCase().startsWith("en") &&
      FEMALE_VOICE_NAME_PATTERN.test(voice.name || ""),
  );

  return (
    candidates.find((voice) => voice.lang?.toLowerCase().startsWith("en-in")) ||
    candidates[0] ||
    null
  );
}

function createWelcomeGreeting(name) {
  const firstName = typeof name === "string" ? name.trim().split(/\s+/)[0] : "";
  return firstName
    ? `Welcome to BARATHONE, ${firstName}!`
    : "Welcome to BARATHONE!";
}

function App() {
const [authSession, setAuthSession] = useState(null);
const [profileAvatar, setProfileAvatar] = useState("");

const [isCheckingSession, setIsCheckingSession] = useState(() => Boolean(getAuthToken()));
  const [isGreetingSpeaking, setIsGreetingSpeaking] = useState(false);
  const [greetingSpeechStatus, setGreetingSpeechStatus] = useState("");
  const activeUtteranceRef = React.useRef(null);
  const pendingGreetingRef = React.useRef(null);
  const pendingGreetingTimerRef = React.useRef(null);
  const speechRequestIdRef = React.useRef(0);
  const autoGreetingAttemptedRef = React.useRef(false);
  const [authNotice, setAuthNotice] = useState("");
  const [active, setActive] = useState("dashboard");
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([
    "Welcome to your BARATHONE workspace",
  ]);
  const [assistantPrompt, setAssistantPrompt] = useState("");
  const [recentActivity, setRecentActivity] = useState([]);
  const [activityExpanded, setActivityExpanded] = useState(false);

  const stopGreetingSpeech = useCallback(() => {
    speechRequestIdRef.current += 1;
    activeUtteranceRef.current = null;
    pendingGreetingRef.current = null;
    if (pendingGreetingTimerRef.current !== null) {
      window.clearTimeout(pendingGreetingTimerRef.current);
      pendingGreetingTimerRef.current = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Keep navigation and the replay control usable if cancellation fails.
      }
    }
    setIsGreetingSpeaking(false);
  }, []);

  const speakGreetingWithVoices = useCallback((greeting, voices, requestId) => {
    if (speechRequestIdRef.current !== requestId) return;

    const speechSynthesis = typeof window !== "undefined" ? window.speechSynthesis : null;
    const SpeechSynthesisUtteranceConstructor =
      typeof window !== "undefined" ? window.SpeechSynthesisUtterance : null;

    if (!speechSynthesis || !SpeechSynthesisUtteranceConstructor) {
      setGreetingSpeechStatus("Speech playback isn't supported in this browser.");
      return;
    }

    const selectedVoice = findFemaleEnglishVoice(voices);
    if (!selectedVoice) {
      activeUtteranceRef.current = null;
      setIsGreetingSpeaking(false);
      setGreetingSpeechStatus(
        "No identified female English voice is available. The greeting is still available to read.",
      );
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtteranceConstructor(greeting);
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang || "en";

      utterance.onstart = () => {
        if (
          activeUtteranceRef.current === utterance &&
          speechRequestIdRef.current === requestId
        ) {
          setIsGreetingSpeaking(true);
        }
      };
      utterance.onend = () => {
        if (
          activeUtteranceRef.current === utterance &&
          speechRequestIdRef.current === requestId
        ) {
          activeUtteranceRef.current = null;
          setIsGreetingSpeaking(false);
        }
      };
      utterance.onerror = (event) => {
        if (
          activeUtteranceRef.current === utterance &&
          speechRequestIdRef.current === requestId
        ) {
          activeUtteranceRef.current = null;
          setIsGreetingSpeaking(false);
          setGreetingSpeechStatus(
            event.error === "not-allowed"
              ? "Playback was blocked. Tap the speaker button to play the greeting."
              : "Speech couldn't play. Tap the speaker button to try again.",
          );
        }
      };

      activeUtteranceRef.current = utterance;
      setIsGreetingSpeaking(true);
      setGreetingSpeechStatus(`Using ${selectedVoice.name}.`);
      speechSynthesis.speak(utterance);
    } catch {
      if (speechRequestIdRef.current === requestId) {
        activeUtteranceRef.current = null;
        setIsGreetingSpeaking(false);
        setGreetingSpeechStatus(
          "Speech couldn't play. Tap the speaker button to try again.",
        );
      }
    }
  }, []);

  const playGreetingSpeech = useCallback(() => {
    const speechSynthesis = typeof window !== "undefined" ? window.speechSynthesis : null;
    const SpeechSynthesisUtteranceConstructor =
      typeof window !== "undefined" ? window.SpeechSynthesisUtterance : null;

    if (!speechSynthesis || !SpeechSynthesisUtteranceConstructor) {
      setGreetingSpeechStatus("Speech playback isn't supported in this browser.");
      return;
    }

    stopGreetingSpeech();
    setGreetingSpeechStatus("");

    const profileName =
      typeof authSession?.user?.fullName === "string"
        ? authSession.user.fullName
        : authSession?.user?.name;
    const greeting = createWelcomeGreeting(profileName);
    const requestId = speechRequestIdRef.current;
    const voices = speechSynthesis.getVoices();

    if (voices.length === 0 || !findFemaleEnglishVoice(voices)) {
      pendingGreetingRef.current = {
        greeting,
        requestId,
        waitingForVoiceList: voices.length === 0,
      };
      setGreetingSpeechStatus(
        voices.length === 0
          ? "Loading available voices…"
          : "Waiting for a female-sounding English voice…",
      );
      pendingGreetingTimerRef.current = window.setTimeout(() => {
        if (pendingGreetingRef.current?.requestId === requestId) {
          const waitingForVoiceList = pendingGreetingRef.current.waitingForVoiceList;
          pendingGreetingRef.current = null;
          pendingGreetingTimerRef.current = null;
          setGreetingSpeechStatus(
            waitingForVoiceList
              ? "The voice list didn't load. Tap the speaker button to try again."
              : "No identified female English voice became available. The greeting is still available to read.",
          );
        }
      }, 5000);
      return;
    }

    speakGreetingWithVoices(greeting, voices, requestId);
  }, [authSession, speakGreetingWithVoices, stopGreetingSpeech]);

  useEffect(() => {
    const speechSynthesis = typeof window !== "undefined" ? window.speechSynthesis : null;
    if (!speechSynthesis?.addEventListener) return undefined;

    const handleVoicesChanged = () => {
      const pending = pendingGreetingRef.current;
      if (!pending) return;

      if (speechRequestIdRef.current !== pending.requestId) {
        pendingGreetingRef.current = null;
        if (pendingGreetingTimerRef.current !== null) {
          window.clearTimeout(pendingGreetingTimerRef.current);
          pendingGreetingTimerRef.current = null;
        }
        return;
      }

      const voices = speechSynthesis.getVoices();
      if (voices.length === 0 || !findFemaleEnglishVoice(voices)) return;

      if (pendingGreetingTimerRef.current !== null) {
        window.clearTimeout(pendingGreetingTimerRef.current);
        pendingGreetingTimerRef.current = null;
      }
      pendingGreetingRef.current = null;
      speakGreetingWithVoices(pending.greeting, voices, pending.requestId);
    };

    speechSynthesis.addEventListener("voiceschanged", handleVoicesChanged);
    return () => {
      speechSynthesis.removeEventListener("voiceschanged", handleVoicesChanged);
      if (pendingGreetingTimerRef.current !== null) {
        window.clearTimeout(pendingGreetingTimerRef.current);
        pendingGreetingTimerRef.current = null;
      }
      pendingGreetingRef.current = null;
    };
  }, [speakGreetingWithVoices]);

  const isAuthenticated = Boolean(authSession);
  useEffect(() => {
    const pageName = !isAuthenticated
      ? "Sign in"
      : active === "profile"
        ? "My Profile"
        : active === "settings"
          ? "Settings"
          : modules.find((item) => item.id === active)?.name || "Dashboard";

    document.title = `BARATHONE — ${pageName}`;
  }, [active, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || active !== "dashboard") {
      autoGreetingAttemptedRef.current = false;
      return undefined;
    }

    if (autoGreetingAttemptedRef.current) {
      return undefined;
    }

    const attemptTimer = window.setTimeout(() => {
      if (autoGreetingAttemptedRef.current) return;
      autoGreetingAttemptedRef.current = true;
      playGreetingSpeech();
    }, 0);

    return () => {
      window.clearTimeout(attemptTimer);
      stopGreetingSpeech();
    };
  }, [active, isAuthenticated, playGreetingSpeech, stopGreetingSpeech]);

  useEffect(() => {
    if (!getAuthToken()) {
      return undefined;
    }

    let isMounted = true;

    getCurrentUser()
      .then((session) => {
      if (isMounted) {
  setAuthSession(session);
  setProfileAvatar(session.user?.avatarUrl || "");
  setRecentActivity((items) => [{
    id: `${Date.now()}-session`,
    label: "Session restored",
    timestamp: new Date().toISOString(),
  }, ...items]);
}
      })
      .catch((error) => {
        if (!isMounted) return;

        if (error.status === 401) {
          clearAuthSession();
        } else {
          setAuthNotice(error.message);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsCheckingSession(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredModules = useMemo(() => {
    return modules.filter((item) =>
      `${item.name} ${item.subtitle}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [search]);

  const selectedModule = modules.find((item) => item.id === active);
  const SelectedIcon = selectedModule?.icon;

  const recordActivity = useCallback((label) => {
    setRecentActivity((items) => [{
      id: `${Date.now()}-${Math.random()}`,
      label,
      timestamp: new Date().toISOString(),
    }, ...items].slice(0, 50));
  }, []);

  const selectPage = (id) => {
    if (id !== active) {
      if (id !== "dashboard") {
        stopGreetingSpeech();
      }
      const destination = modules.find((item) => item.id === id);
      recordActivity(`Opened ${destination?.name || (id === "profile" ? "My Profile" : id === "settings" ? "Settings" : "Dashboard")}`);
    }
    setActive(id);
    setSidebarOpen(false);
    setProfileMenuOpen(false);
    setNotificationsOpen(false);
  };

  const handleSearchSubmit = (event) => {
    if (event.key !== "Enter") return;
    const match = filteredModules[0];
    if (match) selectPage(match.id);
  };

  const handleAuthenticated = (session) => {
  setAuthSession(session);
  setProfileAvatar(session.user?.avatarUrl || "");
  setAuthNotice("");
    setRecentActivity([]);
    recordActivity("Signed in");
};

const handleSignOut = () => {
  stopGreetingSpeech();
  clearAuthSession();
  setAuthSession(null);
  setProfileAvatar("");
  setActive("dashboard");
    setRecentActivity([]);
};

const handleProfileUpdated = useCallback((updatedProfile) => {
  setProfileAvatar(updatedProfile.avatarUrl || "");
  setAuthSession((current) => current ? {
    ...current,
    user: {
      ...current.user,
      fullName: updatedProfile.fullName || current.user?.fullName,
      email: updatedProfile.email || current.user?.email,
      avatarUrl: updatedProfile.avatarUrl || "",
    },
  } : current);
}, []);

const handleHealthcareUserRefresh = useCallback(async () => {
  const refreshedSession = await getCurrentUser();
  setAuthSession((current) => current ? {
    ...current,
    user: {
      ...current.user,
      ...refreshedSession.user,
      avatarUrl: current.user?.avatarUrl || refreshedSession.user?.avatarUrl || "",
    },
  } : refreshedSession);
  setProfileAvatar((current) => refreshedSession.user?.avatarUrl || current);
  return refreshedSession;
}, []);

  if (isCheckingSession) {
    return (
      <main className="auth-shell">
        <p className="auth-checking">Checking your session...</p>
      </main>
    );
  }

  if (!authSession) {
    return (
      <AuthScreen
        onAuthenticated={handleAuthenticated}
        initialNotice={authNotice}
      />
    );
  }

  const profileName =
    typeof authSession?.user?.fullName === "string"
      ? authSession.user.fullName
      : typeof authSession?.user?.name === "string"
        ? authSession.user.name
        : "";
  const firstName = profileName.trim().split(/\s+/)[0] || "";
  const welcomeGreeting = createWelcomeGreeting(profileName);
  const quickAccessModules = modules.filter((item) =>
    ["healthcare", "women-safety", "education", "jobs", "government", "travel"].includes(item.id)
  );
  const visibleActivity = activityExpanded ? recentActivity : recentActivity.slice(0, 3);

  return (
    <div className={`app-shell ${active === "profile" || active === "settings" ? "profile-route" : ""} ${active === "dashboard" ? "dashboard-route" : ""}`}>
      {sidebarOpen && (
        <button
          className="mobile-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        />
      )}

      {/* SIDEBAR */}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">B</div>

          <div>
            <h2>BARATHONE</h2>
            <span>ONE PLATFORM. MANY SERVICES.</span>
          </div>

          <button
            className="close-sidebar"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={19} />
          </button>
        </div>

        <div className="sidebar-label">WORKSPACE</div>

        {/* MY PROFILE */}
        <button
          className={`nav-link ${active === "profile" ? "active" : ""}`}
          onClick={() => selectPage("profile")}
        >
          <UserRound size={19} />
          <span>My Profile</span>

          {active === "profile" && (
            <ChevronRight className="nav-chevron" size={16} />
          )}
        </button>

        {/* DASHBOARD */}
        <button
          className={`nav-link ${active === "dashboard" ? "active" : ""}`}
          onClick={() => selectPage("dashboard")}
        >
          <Home size={19} />
          <span>Dashboard</span>
        </button>

        <div className="sidebar-label modules-label">
          ALL SERVICES <span>{modules.length}</span>
        </div>

        <nav className="module-nav">
          {modules.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`nav-link ${active === item.id ? "active" : ""}`}
                onClick={() => selectPage(item.id)}
              >
                <Icon size={18} />
                <span>{item.name}</span>

                {active === item.id && (
                  <ChevronRight className="nav-chevron" size={16} />
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <Bot size={20} />
            </div>

            <strong>Need assistance?</strong>

            <p>Ask BARATHONE AI Assistant for help.</p>

            <button onClick={() => selectPage("ai-assistant")}>
              Ask AI <ArrowUpRight size={15} />
            </button>
          </div>

          <button
            className="nav-link settings-link"
            onClick={() => selectPage("settings")}
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>

          {/* SIGN OUT */}
          <button
            className="nav-link settings-link"
            onClick={handleSignOut}
          >
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>

          <div className="sidebar-footer">
            © 2026 BARATHONE
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-area">
        {/* TOP NAVBAR */}
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="menu-button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={21} />
            </button>

            <div className="breadcrumb">
              Workspace
              <ChevronRight size={14} />

              <strong>
                {selectedModule?.name ||
                  (active === "settings"
                    ? "Settings"
                    : active === "profile"
                      ? "My Profile"
                      : "Dashboard")}
              </strong>
            </div>
          </div>

          <div className="topbar-actions">
            <label className="search-box">
              <Search size={17} />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchSubmit}
                placeholder="Search services..."
                aria-label="Search services"
              />

              <kbd>⌘ K</kbd>
            </label>

            <button
              className="notification-button"
              aria-label="Open notifications"
              aria-expanded={notificationsOpen}
              onClick={() => {
                setNotificationsOpen((open) => !open);
                setProfileMenuOpen(false);
              }}
            >
              <Bell size={19} />
              {notifications.length > 0 && <i />}
            </button>
            {notificationsOpen && (
              <aside className="topbar-notifications" aria-label="Notifications panel">
                <div className="topbar-popover-heading">
                  <strong>Notifications</strong>
                  {notifications.length > 0 && (
                    <button type="button" onClick={() => setNotifications([])}>Mark all read</button>
                  )}
                </div>
                {notifications.length ? notifications.map((item, index) => (
                  <div className="topbar-notification-item" key={item}>
                    <span><Bell size={16} /></span>
                    <div><strong>{item}</strong><small>Workspace update</small></div>
                    <button type="button" aria-label={`Dismiss notification ${index + 1}`} onClick={() => setNotifications((items) => items.filter((_, itemIndex) => itemIndex !== index))}><X size={15} /></button>
                  </div>
                )) : <div className="topbar-empty-notifications"><Bell size={22} /><strong>You're all caught up</strong><span>No unread notifications</span></div>}
              </aside>
            )}

            <div className="topbar-profile-wrap">
              <button
                className="profile-avatar"
                onClick={() => {
                  setProfileMenuOpen((open) => !open);
                  setNotificationsOpen(false);
                }}
                aria-label="Open profile menu"
                aria-expanded={profileMenuOpen}
              >
                {profileAvatar ? (
                  <img src={profileAvatar} alt="" className="navbar-profile-image" />
                ) : (
                  (authSession.user?.fullName || "U").charAt(0).toUpperCase()
                )}
              </button>
              {profileMenuOpen && (
                <aside className="topbar-profile-menu" aria-label="Profile menu">
                  <div className="topbar-profile-summary">
                    <div className="topbar-profile-image">
                      {profileAvatar ? <img src={profileAvatar} alt="" /> : (authSession.user?.fullName || "U").charAt(0).toUpperCase()}
                    </div>
                    <div><strong>{authSession.user?.fullName || "User"}</strong><span>{authSession.user?.email || ""}</span></div>
                  </div>
                  <button type="button" onClick={() => selectPage("profile")}><UserRound size={18} />My Profile</button>
                  <button type="button" onClick={() => selectPage("settings")}><Settings size={18} />Settings</button>
                  <button type="button" onClick={handleSignOut}><LogOut size={18} />Sign Out</button>
                </aside>
              )}
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <div className="page-content">
          <AnimatePresence mode="wait">

            {/* PROFILE PAGE */}
            {active === "profile" ? (
              <motion.div
                key="profile"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
                <Profile onProfileUpdated={handleProfileUpdated} />
              </motion.div>

            ) : active === "dashboard" ? (

              /* DASHBOARD */
              <motion.div
                key="dashboard"
                className="dashboard-page"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
                {/* HERO */}
                <section className="welcome-section">
                  <div className="welcome-banner">
                    <div className="welcome-copy">
                      <div className="welcome-avatar" aria-label={profileName ? `${profileName} profile` : "User profile"}>
                        {profileAvatar ? (
                          <img src={profileAvatar} alt="" />
                        ) : (
                          <span>{profileName ? profileName.charAt(0).toUpperCase() : "U"}</span>
                        )}
                      </div>
                      <div className="eyebrow">
                        <span className="live-dot" />
                        YOUR BARATHONE WORKSPACE
                      </div>

                      <h1>
                        {firstName ? (
                          <>Welcome back, <span>{firstName}!</span></>
                        ) : (
                          <>Welcome back!</>
                        )}
                      </h1>

                      <p>
                        Welcome to BARATHONE — your Digital India platform.
                      </p>

                      <button
                        className="primary-button"
                        onClick={() =>
                          document
                            .getElementById("services")
                            ?.scrollIntoView({ behavior: "smooth" })
                        }
                      >
                        Explore services
                        <ArrowUpRight size={17} />
                      </button>
                    </div>
                    <div className="hero-glow" />
                  </div>

                  <div className="welcome-art">
                    <div className={`robot-mascot ${isGreetingSpeaking ? "is-speaking" : ""}`} aria-hidden="true">
                      <img src={chittiCrop} alt="" />
                    </div>
                    <div className="welcome-art-bubbles">
                      <div className={`robot-speech-bubble ${isGreetingSpeaking ? "is-speaking" : ""}`}>
                        <span className="robot-speech-text">{welcomeGreeting}</span>
                        <button
                          type="button"
                          className="robot-speech-button"
                          onClick={isGreetingSpeaking ? stopGreetingSpeech : playGreetingSpeech}
                          aria-label={isGreetingSpeaking ? "Stop greeting" : "Play greeting aloud"}
                          aria-pressed={isGreetingSpeaking}
                        >
                          {isGreetingSpeaking ? <Square size={13} fill="currentColor" /> : <Volume2 size={16} />}
                        </button>
                        {greetingSpeechStatus && (
                          <span className="robot-speech-status" role="status" aria-live="polite">
                            {greetingSpeechStatus}
                          </span>
                        )}
                      </div>
                      <div className="chitti-label-bubble">
                        <strong>Chitti Robo</strong>
                        <span>Your AI Assistant</span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* STATISTICS */}
                <section className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-icon stat-purple">
                      <GridIcon />
                    </div>

                    <div>
                      <span>Services available</span>
                      <strong>{modules.length}</strong>
                      <small>Explore all service areas</small>
                    </div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-icon stat-green">
                      <Bell size={20} />
                    </div>

                    <div>
                      <span>Unread notifications</span>
                      <strong className="status-text">{notifications.length}</strong>
                      <small>{notifications.length ? "Updates in your workspace" : "You're all caught up"}</small>
                    </div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-icon stat-blue">
                      <Activity size={20} />
                    </div>

                    <div>
                      <span>Session activity</span>
                      <strong>{recentActivity.length}</strong>
                      <small>{recentActivity.length ? "Actions recorded this session" : "Ready for your first action"}</small>
                    </div>
                  </div>

                  <div className="stat-card stat-access">
                    <div className="stat-icon stat-orange">
                      <Clock3 size={20} />
                    </div>

                    <div>
                      <span>Access</span>
                      <strong>24 / 7</strong>
                      <small>Digital services, anytime</small>
                    </div>
                  </div>
                </section>

                <section className="dashboard-panel quick-access-panel">
                    <div className="dashboard-section-heading">
                      <div>
                        <div className="eyebrow">YOUR SHORTCUTS</div>
                        <h2>Quick Access</h2>
                        <p>Jump straight into a service.</p>
                      </div>
                      <button
                        className="text-action"
                        type="button"
                        onClick={() =>
                          document.getElementById("services")?.scrollIntoView({ behavior: "smooth" })
                        }
                      >
                        View all <ArrowUpRight size={15} />
                      </button>
                    </div>

                    <div className="quick-access-grid">
                      {quickAccessModules.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            className="quick-access-card"
                            key={item.id}
                            type="button"
                            onClick={() => selectPage(item.id)}
                          >
                            <span className={`service-icon ${item.color}`}><Icon size={20} /></span>
                            <span className="quick-access-info">
                              <strong>{item.name}</strong>
                              <small>{item.subtitle}</small>
                            </span>
                            <ChevronRight className="quick-access-arrow" size={17} />
                          </button>
                        );
                      })}
                    </div>
                </section>

                <div className="dashboard-columns dashboard-lower-columns dashboard-bottom-grid">
                  <section className="dashboard-panel activity-panel">
                    <div className="dashboard-section-heading">
                      <div>
                        <div className="eyebrow">YOUR SESSION</div>
                        <h2>Recent Activity</h2>
                        <p>Actions from this signed-in session.</p>
                      </div>
                      <button
                        className="text-action"
                        type="button"
                        onClick={() => setActivityExpanded((expanded) => !expanded)}
                        aria-expanded={activityExpanded}
                      >
                        {activityExpanded ? "Show less" : "View all"}
                        <ArrowUpRight size={15} />
                      </button>
                    </div>

                    {recentActivity.length ? (
                      <ol className="activity-list">
                        {visibleActivity.map((item) => (
                          <li key={item.id}>
                            <span className="activity-marker"><Activity size={15} /></span>
                            <div>
                              <strong>{item.label}</strong>
                              <time dateTime={item.timestamp}>
                                {new Date(item.timestamp).toLocaleString()}
                              </time>
                            </div>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <div className="dashboard-empty-state">
                        <Activity size={21} />
                        <strong>No activity yet</strong>
                        <span>Your navigation and profile actions will appear here.</span>
                      </div>
                    )}
                  </section>
                  <section className="dashboard-panel notifications-panel">
                    <div className="dashboard-section-heading">
                      <div>
                        <div className="eyebrow">STAY UP TO DATE</div>
                        <h2>Notifications</h2>
                        <p>Updates from your BARATHONE workspace.</p>
                      </div>
                      <button
                        className="text-action"
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setNotificationsOpen((open) => !open);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        View all <ArrowUpRight size={15} />
                      </button>
                    </div>

                    {notifications.length ? (
                      <ul className="dashboard-notification-list">
                        {notifications.slice(0, 3).map((item) => (
                          <li key={item}>
                            <span className="notification-icon"><Bell size={17} /></span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="dashboard-empty-state notification-empty-state">
                        <Bell size={21} />
                        <strong>You're all caught up</strong>
                        <span>No unread notifications.</span>
                      </div>
                    )}
                  </section>

                  <section className="dashboard-panel assistant-panel">
                    <div className="assistant-art" aria-hidden="true">
                      <img src={chittiCrop} alt="" />
                    </div>
                    <div className="assistant-copy">
                      <div className="eyebrow">HERE WHEN YOU NEED IT</div>
                      <h2>BARATHONE AI Assistant</h2>
                      <p>Explore a topic with the BARATHONE Assistant.</p>
                      <form
                        className="assistant-prompt"
                        onSubmit={(event) => {
                          event.preventDefault();
                          selectPage("ai-assistant");
                        }}
                      >
                        <input
                          aria-label="Question to explore in AI Assistant"
                          value={assistantPrompt}
                          onChange={(event) => setAssistantPrompt(event.target.value)}
                          placeholder="Type a question to explore..."
                        />
                        <button type="submit" aria-label="Open AI Assistant" title="Open AI Assistant">
                          <Send size={17} />
                        </button>
                      </form>
                      <div className="assistant-suggestions" aria-label="Suggested topics">
                        {["Health tips", "Government schemes", "Job alerts"].map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => setAssistantPrompt(suggestion)}
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                      <small className="assistant-disclaimer">Opens the Assistant module; no reply is generated here.</small>
                      <button className="assistant-open-link" type="button" onClick={() => selectPage("ai-assistant")}>
                        Open AI Assistant <ArrowUpRight size={14} />
                      </button>
                    </div>
                  </section>
                </div>

                {/* SERVICES */}
                <section className="services-section" id="services">
                  <div className="section-heading">
                    <div>
                      <div className="eyebrow">DISCOVER BARATHONE</div>
                      <h2>Explore all services</h2>
                      <p>
                        Everything you need, thoughtfully organised.
                      </p>
                    </div>

                    <span className="module-count">{modules.length} MODULES</span>
                  </div>

                  {search && (
                    <p className="search-result-text">
                      {filteredModules.length} service
                      {filteredModules.length === 1 ? "" : "s"}
                      {" "}found for “{search}”
                    </p>
                  )}

                  <div className="services-grid">
                    {filteredModules.map((item, index) => {
                      const Icon = item.icon;

                      return (
                        <motion.button
                          key={item.id}
                          className="service-card"
                          onClick={() => selectPage(item.id)}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            delay: Math.min(index * 0.025, 0.3),
                          }}
                          whileHover={{ y: -4 }}
                        >
                          <div className={`service-icon ${item.color}`}>
                            <Icon size={21} />
                          </div>

                          <div className="service-info">
                            <strong>{item.name}</strong>
                            <span>{item.subtitle}</span>
                          </div>

                          <ArrowUpRight
                            className="service-arrow"
                            size={17}
                          />
                        </motion.button>
                      );
                    })}
                  </div>

                  {filteredModules.length === 0 && (
                    <div className="empty-state">
                      <Search size={26} />
                      <strong>No services found</strong>
                      <span>Try another search term.</span>
                    </div>
                  )}
                </section>

                {/* FOOTER */}
                <footer className="page-footer">
                  <span>
                    BARATHONE — Built to bring services closer to people.
                  </span>

                  <span>
                    Made for India <span className="india-dot">●</span>
                  </span>
                </footer>
              </motion.div>

            ) : active === "settings" ? (

              <motion.div
                key="settings"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
                <SettingsPage
                  user={authSession.user}
                  onOpenProfile={() => selectPage("profile")}
                />
              </motion.div>

            ) : active === "healthcare" ? (

              <motion.div
                key="healthcare"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
                <Healthcare
                  user={authSession.user}
                  onUserRefresh={handleHealthcareUserRefresh}
                />
              </motion.div>

            ) : (

              /* OTHER MODULES AND SETTINGS */
              <motion.section
                key={active}
                className="module-placeholder"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
              >
                <div className={`large-module-icon ${selectedModule?.color || "slate"}`}>
                  {SelectedIcon ? (
                    <SelectedIcon size={30} />
                  ) : (
                    <Settings size={30} />
                  )}
                </div>

                <div className="eyebrow">
                  BARATHONE SERVICE MODULE
                </div>

                <h1>
                  {selectedModule?.name || "Settings"}
                </h1>

                <p>
                  {selectedModule?.subtitle ||
                    "Manage your platform preferences."}
                </p>

                <div className="coming-soon">
                  <span className="coming-dot" />
                  Module foundation ready
                </div>

                <p className="module-note">
                  ఈ module కోసం pages, features, API integrationను
                  తదుపరి దశల్లో నిర్మిస్తాము.
                </p>

                <button
                  className="primary-button"
                  onClick={() => selectPage("dashboard")}
                >
                  <Home size={17} />
                  Back to dashboard
                </button>
              </motion.section>
            )}

          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function GridIcon() {
  return (
    <div className="mini-grid">
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}

export default App;
