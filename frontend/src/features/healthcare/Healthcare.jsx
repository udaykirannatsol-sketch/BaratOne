import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Building2,
  CalendarDays,
  Check,
  ClipboardPlus,
  Copy,
  FileText,
  FlaskConical,
  HeartPulse,
  LoaderCircle,
  MailPlus,
  Pill,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  Users,
} from "lucide-react";
import api from "../../services/api";
import "./Healthcare.css";

const ROLE_LABELS = {
  super_admin: "Super Admin",
  hospital_admin: "Hospital Admin",
  doctor: "Doctor",
  nurse: "Nurse",
  receptionist: "Receptionist",
  lab_technician: "Lab Technician",
  pharmacist: "Pharmacist",
  patient: "Patient",
};

const ROLE_NAVIGATION = {
  super_admin: [
    "Overview",
    "Staff invitations",
    "Hospitals",
    "Audit activity",
  ],
  hospital_admin: [
    "Overview",
    "Staff invitations",
    "Appointments",
    "Audit activity",
  ],
  doctor: [
    "Overview",
    "Appointments",
    "Patient records",
    "Lab requests",
  ],
  nurse: [
    "Overview",
    "Patient records",
  ],
  receptionist: [
    "Overview",
    "Appointments",
  ],
  lab_technician: [
    "Overview",
    "Laboratory queue",
  ],
  pharmacist: [
    "Overview",
    "Prescription queue",
    "Medicine inventory",
  ],
  patient: [
    "Overview",
    "Appointments",
    "Medical records",
    "Prescriptions",
    "Lab requests",
  ],
};

function errorMessage(error, fallback) {
  return error?.response?.data?.error || error?.message || fallback;
}

function Section({ title, subtitle, action, icon: Icon, children }) {
  const sectionId = `hc-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <section className="hc-section" id={sectionId}>
      <header className="hc-section-header">
        <div className="hc-section-title">
          {Icon && <Icon className="hc-section-icon" size={19} />}
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function MetricCard({ metric, index }) {
  const Icon = [Users, CalendarDays, HeartPulse, Activity, Building2][index % 5];
  return (
    <article className="hc-metric">
      <span className="hc-metric-icon"><Icon size={19} /></span>
      <div>
        <strong>{metric.value}</strong>
        <span>{metric.label}</span>
      </div>
    </article>
  );
}

function InlineError({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="hc-inline-error" role="alert">
      <span>{message}</span>
      {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
    </div>
  );
}

function EmptyState({ icon: Icon = ClipboardPlus, title, text }) {
  return (
    <div className="hc-empty">
      <Icon size={24} />
      <strong>{title}</strong>
      {text && <span>{text}</span>}
    </div>
  );
}

export default function Healthcare({ user, onUserRefresh }) {
  const role = user?.role;
  const invitationToken = new URLSearchParams(window.location.search).get("invite");
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(() =>
    role === "patient" && invitationToken
      ? "accept-invitation"
      : ""
  );
  const [notice, setNotice] = useState(() =>
    role === "patient" && invitationToken ? "Accepting your invitation..." : ""
  );

  const [hospitals, setHospitals] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [records, setRecords] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [labRequests, setLabRequests] = useState([]);
  const [doctorAccess, setDoctorAccessList] = useState([]);
  const [patientDirectory, setPatientDirectory] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [patientId, setPatientId] = useState("");

  const [hospitalName, setHospitalName] = useState("");
  const [hospitalAddress, setHospitalAddress] = useState("");
  const [invitation, setInvitation] = useState(null);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState(role === "super_admin" ? "hospital_admin" : "doctor");
  const [inviteHospitalId, setInviteHospitalId] = useState("");

  const [appointmentHospitalId, setAppointmentHospitalId] = useState("");
  const [appointmentDoctors, setAppointmentDoctors] = useState([]);
  const [appointmentDoctorId, setAppointmentDoctorId] = useState("");
  const [appointmentPatientId, setAppointmentPatientId] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const doctorHospitalId = role === "patient"
    ? appointmentHospitalId
    : role === "receptionist"
      ? dashboard?.hospitalId
      : "";

  const [recordTitle, setRecordTitle] = useState("");
  const [recordType, setRecordType] = useState(role === "nurse" ? "vital_sign" : "consultation");
  const [recordPayload, setRecordPayload] = useState("{}");
  const [labTestName, setLabTestName] = useState("");
  const [labReportRequestId, setLabReportRequestId] = useState("");
  const [labReportTitle, setLabReportTitle] = useState("");
  const [labReportPayload, setLabReportPayload] = useState("{}");
  const [inventoryName, setInventoryName] = useState("");
  const [inventoryQuantity, setInventoryQuantity] = useState("0");
  const [inventoryThreshold, setInventoryThreshold] = useState("5");
  const [inventoryExpiry, setInventoryExpiry] = useState("");
  const [inventoryAdjustments, setInventoryAdjustments] = useState({});

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/healthcare/dashboard");
      setDashboard(response.data);
      return true;
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load the Healthcare dashboard."));
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHospitals = useCallback(async () => {
    if (!["super_admin", "patient"].includes(role)) return;
    try {
      const response = await api.get("/healthcare/hospitals");
      setHospitals(response.data);
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to load hospitals."));
    }
  }, [role]);

  const loadAppointments = useCallback(async () => {
    if (!["patient", "doctor", "hospital_admin", "receptionist"].includes(role)) return;
    try {
      const response = await api.get("/healthcare/appointments");
      setAppointments(response.data);
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to load appointments."));
    }
  }, [role]);

  const loadDoctorAccess = useCallback(async () => {
    if (role !== "patient") return false;
    try {
      const response = await api.get("/healthcare/patients/access");
      setDoctorAccessList(response.data);
      return true;
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to load doctor access settings."));
      return false;
    }
  }, [role]);

  const loadPrescriptions = useCallback(async () => {
    if (!["patient", "pharmacist"].includes(role)) return false;
    try {
      const response = await api.get("/healthcare/prescriptions");
      setPrescriptions(response.data);
      return true;
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to load prescriptions."));
      return false;
    }
  }, [role]);

  const loadInventory = useCallback(async () => {
    if (role !== "pharmacist") return false;
    try {
      const response = await api.get("/healthcare/inventory");
      setInventory(response.data);
      return true;
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to load medicine inventory."));
      return false;
    }
  }, [role]);

  const loadLabRequests = useCallback(async () => {
    if (!["patient", "doctor", "lab_technician"].includes(role)) return;
    try {
      const response = await api.get("/healthcare/lab-requests");
      setLabRequests(response.data);
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to load laboratory requests."));
    }
  }, [role]);

  const loadPatientDirectory = useCallback(async () => {
    if (!["doctor", "nurse"].includes(role)) return;
    try {
      const response = await api.get("/healthcare/patients");
      setPatientDirectory(response.data);
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to load your authorized patient list."));
    }
  }, [role]);

  const loadAuditLogs = useCallback(async () => {
    if (!["super_admin", "hospital_admin"].includes(role)) return;
    try {
      const response = await api.get("/healthcare/audit-logs");
      setAuditLogs(response.data);
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to load audit activity."));
    }
  }, [role]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadHospitals();
    loadAppointments();
    loadDoctorAccess();
    loadPrescriptions();
    loadInventory();
    loadLabRequests();
    loadPatientDirectory();
    loadAuditLogs();
  }, [loadHospitals, loadAppointments, loadDoctorAccess, loadPrescriptions, loadInventory, loadLabRequests, loadPatientDirectory, loadAuditLogs]);

  useEffect(() => {
    if (role !== "patient") return undefined;
    let active = true;
    api.get(`/healthcare/patients/${user.id}/records`)
      .then((response) => {
        if (active) setRecords(response.data);
      })
      .catch((requestError) => {
        if (active) setNotice(errorMessage(requestError, "Unable to load medical records."));
      });
    return () => { active = false; };
  }, [role, user.id]);

  useEffect(() => {
    const token = invitationToken;
    if (!token || role !== "patient") return undefined;
    let active = true;
    api.post("/healthcare/invitations/accept", { token })
      .then(async () => {
        if (!active) return;
        setBusy("");
        setNotice("Invitation accepted. Refreshing your workspace role.");
        window.history.replaceState({}, "", `${window.location.pathname}${window.location.hash}`);
        try {
          const refreshed = await onUserRefresh();
          const nextSession = refreshed?.user;
          if (active && nextSession) {
            setNotice(`Invitation accepted. You are now a ${ROLE_LABELS[nextSession.role] || nextSession.role}.`);
          }
        } catch {
          if (active) setNotice("Invitation accepted. Refresh your page to load the updated role.");
        }
      })
      .catch((requestError) => {
        if (active) {
          setNotice(errorMessage(requestError, "Invitation could not be accepted."));
          setBusy("");
        }
      });
    return () => { active = false; };
  }, [invitationToken, role, onUserRefresh]);

  useEffect(() => {
    if (!doctorHospitalId) return undefined;
    let active = true;
    api.get(`/healthcare/hospitals/${doctorHospitalId}/doctors`)
      .then((response) => {
        if (active) setAppointmentDoctors(response.data);
      })
      .catch((requestError) => {
        if (active) setNotice(errorMessage(requestError, "Unable to load doctors."));
      });
    return () => { active = false; };
  }, [doctorHospitalId]);

  async function createHospital(event) {
    event.preventDefault();
    setBusy("hospital");
    setNotice("");
    try {
      await api.post("/healthcare/hospitals", { name: hospitalName, address: hospitalAddress || null });
      setHospitalName("");
      setHospitalAddress("");
      await Promise.all([loadHospitals(), loadDashboard()]);
      setNotice("Hospital created.");
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to create the hospital."));
    } finally {
      setBusy("");
    }
  }

  async function createInvitation(event) {
    event.preventDefault();
    setBusy("invitation");
    setNotice("");
    try {
      const body = { email: inviteEmail, fullName: inviteName, role: inviteRole };
      if (role === "super_admin") body.hospitalId = inviteHospitalId;
      const response = await api.post("/healthcare/invitations", body);
      setInvitation(response.data);
      setInviteName("");
      setInviteEmail("");
      setNotice("Invitation created.");
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to create the invitation."));
    } finally {
      setBusy("");
    }
  }

  async function createAppointment(event) {
    event.preventDefault();
    setBusy("appointment");
    setNotice("");
    try {
      const body = {
        hospitalId: role === "patient" ? appointmentHospitalId : dashboard?.hospitalId,
        doctorId: appointmentDoctorId,
        scheduledAt: appointmentTime,
      };
      if (role === "receptionist") body.patientId = appointmentPatientId;
      await api.post("/healthcare/appointments", body);
      setAppointmentTime("");
      await loadAppointments();
      setNotice("Appointment created.");
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to create the appointment."));
    } finally {
      setBusy("");
    }
  }

  async function updateAppointmentStatus(appointmentId, status) {
    setBusy(`appointment-${appointmentId}`);
    setNotice("");
    try {
      await api.patch(`/healthcare/appointments/${appointmentId}/status`, { status });
      await loadAppointments();
      setNotice(`Appointment marked ${status.replace("_", " ")}.`);
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to update the appointment."));
    } finally {
      setBusy("");
    }
  }

  async function loadPatientRecords(event) {
    event?.preventDefault();
    if (!patientId.trim()) return;
    setBusy("records");
    setNotice("");
    try {
      const response = await api.get(`/healthcare/patients/${patientId.trim()}/records`);
      setRecords(response.data);
    } catch (requestError) {
      setRecords([]);
      setNotice(errorMessage(requestError, "Patient records are unavailable."));
    } finally {
      setBusy("");
    }
  }

  async function createPatientRecord(event) {
    event.preventDefault();
    setBusy("record-create");
    setNotice("");
    let payload;
    try {
      payload = JSON.parse(recordPayload);
    } catch {
      setNotice("Record payload must be valid JSON.");
      setBusy("");
      return;
    }
    try {
      await api.post(`/healthcare/patients/${patientId.trim()}/records`, {
        recordType,
        title: recordTitle,
        payload,
      });
      setRecordTitle("");
      await loadPatientRecords();
      setNotice("Patient record created.");
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to create the patient record."));
    } finally {
      setBusy("");
    }
  }

  async function createLabRequest(event) {
    event.preventDefault();
    setBusy("lab-request");
    setNotice("");
    try {
      await api.post("/healthcare/lab-requests", {
        patientId,
        testName: labTestName,
      });
      setLabTestName("");
      await loadLabRequests();
      setNotice("Laboratory request created.");
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to create the laboratory request."));
    } finally {
      setBusy("");
    }
  }

  async function updateLabRequestStatus(requestId, status) {
    const body = { status };
    if (status === "completed") {
      let payload;
      try {
        payload = JSON.parse(labReportPayload);
      } catch {
        setNotice("Report payload must be valid JSON.");
        return;
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload) || !Object.keys(payload).length) {
        setNotice("Enter a non-empty JSON object for the report.");
        return;
      }
      body.reportTitle = labReportTitle;
      body.reportPayload = payload;
    }

    setBusy(`lab-${requestId}`);
    setNotice("");
    try {
      await api.patch(`/healthcare/lab-requests/${requestId}/status`, body);
      setLabReportRequestId("");
      await loadLabRequests();
      setNotice(`Laboratory request marked ${status.replace("_", " ")}.`);
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to update the laboratory request."));
    } finally {
      setBusy("");
    }
  }

  async function createInventoryItem(event) {
    event.preventDefault();
    setBusy("inventory-create");
    setNotice("");
    try {
      await api.post("/healthcare/inventory", {
        name: inventoryName,
        quantity: Number(inventoryQuantity),
        lowStockThreshold: Number(inventoryThreshold),
        expiresOn: inventoryExpiry || null,
      });
      setInventoryName("");
      setInventoryQuantity("0");
      setInventoryThreshold("5");
      setInventoryExpiry("");
      const refreshed = await loadInventory();
      setNotice(refreshed
        ? "Medicine added to inventory."
        : "Medicine was added, but inventory could not refresh. Try Refresh.");
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to add this medicine."));
    } finally {
      setBusy("");
    }
  }

  async function adjustInventory(itemId) {
    const quantityChange = Number(inventoryAdjustments[itemId]);
    if (!Number.isSafeInteger(quantityChange) || quantityChange === 0) {
      setNotice("Enter a non-zero whole-number stock adjustment.");
      return;
    }
    setBusy(`inventory-${itemId}`);
    setNotice("");
    try {
      await api.patch(`/healthcare/inventory/${itemId}/adjust`, { quantityChange });
      setInventoryAdjustments((current) => ({ ...current, [itemId]: "" }));
      const refreshed = await loadInventory();
      setNotice(refreshed
        ? "Inventory stock updated."
        : "Stock was updated, but inventory could not refresh. Try Refresh.");
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to adjust inventory stock."));
    } finally {
      setBusy("");
    }
  }

  async function dispensePrescription(prescriptionId) {
    setBusy(`dispense-${prescriptionId}`);
    setNotice("");
    try {
      await api.patch(`/healthcare/prescriptions/${prescriptionId}/dispense`);
      const refreshed = await Promise.all([loadInventory(), loadPrescriptions(), loadDashboard()]);
      setNotice(refreshed.every(Boolean)
        ? "Prescription dispensed and inventory updated."
        : "Prescription dispensed, but some dashboard data could not refresh. Try Refresh.");
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to dispense this prescription."));
    } finally {
      setBusy("");
    }
  }

  async function setDoctorAccess(doctorId, granted) {
    setBusy(`access-${doctorId}`);
    setNotice("");
    try {
      if (granted) await api.post(`/healthcare/patients/access/${doctorId}`);
      else await api.delete(`/healthcare/patients/access/${doctorId}`);
      const refreshed = await loadDoctorAccess();
      if (refreshed) {
        setNotice(granted ? "Doctor access granted." : "Doctor access revoked.");
      }
    } catch (requestError) {
      setNotice(errorMessage(requestError, "Unable to update doctor access."));
    } finally {
      setBusy("");
    }
  }

  async function copyInvitationUrl() {
    if (!invitation?.invitationUrl) return;
    try {
      await navigator.clipboard.writeText(invitation.invitationUrl);
      setNotice("Invitation link copied.");
    } catch {
      setNotice("Copy was blocked. Select and copy the invitation link manually.");
    }
  }

  const roleLabel = ROLE_LABELS[role] || role || "Healthcare";

  return (
    <div className="healthcare-page">
      <header className="hc-heading">
        <div className="hc-heading-icon"><HeartPulse size={28} /></div>
        <div>
          <span>BARATHONE HEALTHCARE</span>
          <h1>{roleLabel} workspace</h1>
          {dashboard?.hospitalName && <p>{dashboard.hospitalName}</p>}
        </div>
        <button type="button" className="hc-refresh" onClick={loadDashboard} disabled={loading}>
          <RefreshCw size={16} className={loading ? "hc-spinning" : ""} />
          Refresh
        </button>
      </header>

      <nav className="hc-role-navigation" aria-label="Healthcare navigation">
  {ROLE_NAVIGATION[role]?.map((item) => {
    const sectionId =
      item === "Overview"
        ? "hc-overview"
        : `hc-${item.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

    return (
      <a key={item} href={`#${sectionId}`}>
        {item}
      </a>
    );
  })}
</nav>

      {notice && <div className="hc-notice" role="status"><Check size={16} /><span>{notice}</span></div>}

      {loading ? (
        <div className="hc-state"><LoaderCircle className="hc-spinning" size={24} /><strong>Loading healthcare dashboard</strong></div>
      ) : error ? (
        <div className="hc-state hc-error"><span>{error}</span><button type="button" onClick={loadDashboard}>Try again</button></div>
      ) : (
        <>
         <section id="hc-overview" className="hc-metrics" aria-label="Healthcare metrics">
            {dashboard?.metrics?.length ? dashboard.metrics.map((metric, index) => (
              <MetricCard key={metric.key} metric={metric} index={index} />
            )) : (
              <EmptyState title="No dashboard metrics" text="This account has no metrics available." />
            )}
          </section>

          {["super_admin", "hospital_admin"].includes(role) && (
            <Section title="Staff invitations" subtitle="Invite staff to the role and hospital assigned below." icon={MailPlus}>
              {invitation && (
                <div className="hc-invitation-result">
                  <div>
                    <strong>{invitation.invitation.fullName}</strong>
                    <span>{invitation.invitation.email} · {ROLE_LABELS[invitation.invitation.role] || invitation.invitation.role}</span>
                  </div>
                  <code>{invitation.invitationUrl}</code>
                  <button type="button" onClick={copyInvitationUrl}><Copy size={15} />Copy link</button>
                </div>
              )}
              <form className="hc-form hc-form-three" onSubmit={createInvitation}>
                {role === "super_admin" && (
                  <label>Hospital
                    <select value={inviteHospitalId} onChange={(event) => setInviteHospitalId(event.target.value)} required>
                      <option value="">Select hospital</option>
                      {hospitals.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}
                    </select>
                  </label>
                )}
                <label>Full name<input value={inviteName} onChange={(event) => setInviteName(event.target.value)} required maxLength={100} /></label>
                <label>Email<input type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} required maxLength={254} /></label>
                <label>Role
                  <select value={inviteRole} onChange={(event) => setInviteRole(event.target.value)}>
                    {role === "super_admin" ? (
                      <option value="hospital_admin">Hospital Admin</option>
                    ) : (
                      <>
                        <option value="doctor">Doctor</option>
                        <option value="nurse">Nurse</option>
                        <option value="receptionist">Receptionist</option>
                        <option value="lab_technician">Lab Technician</option>
                        <option value="pharmacist">Pharmacist</option>
                      </>
                    )}
                  </select>
                </label>
                <button className="hc-primary" type="submit" disabled={busy === "invitation"}>
                  {busy === "invitation" ? <LoaderCircle className="hc-spinning" size={16} /> : <UserPlus size={16} />}
                  Create invitation
                </button>
              </form>
            </Section>
          )}

          {role === "super_admin" && (
            <div className="hc-columns">
              <Section title="Hospitals" subtitle="Registered healthcare facilities." action={<Building2 size={20} />}>
                {hospitals.length ? (
                  <div className="hc-list">
                    {hospitals.map((hospital) => (
                      <article key={hospital.id}>
                        <span className="hc-list-icon"><Building2 size={17} /></span>
                        <div><strong>{hospital.name}</strong><span>{hospital.address || "No address listed"}</span></div>
                      </article>
                    ))}
                  </div>
                ) : <EmptyState icon={Building2} title="No hospitals" text="Create the first hospital below." />}
              </Section>
              <Section title="Add hospital">
                <form className="hc-form" onSubmit={createHospital}>
                  <label>Hospital name<input value={hospitalName} onChange={(event) => setHospitalName(event.target.value)} required maxLength={150} /></label>
                  <label>Address<textarea value={hospitalAddress} onChange={(event) => setHospitalAddress(event.target.value)} maxLength={1000} rows={3} /></label>
                  <button className="hc-primary" type="submit" disabled={busy === "hospital"}>
                    {busy === "hospital" ? <LoaderCircle className="hc-spinning" size={16} /> : <Building2 size={16} />}
                    Create hospital
                  </button>
                </form>
              </Section>
            </div>
          )}

          {["patient", "doctor", "receptionist", "hospital_admin"].includes(role) && (
            <Section title="Appointments" subtitle="Scheduled healthcare visits." action={<CalendarDays size={20} />}>
              {["patient", "receptionist"].includes(role) && (
                <form className="hc-form hc-form-four" onSubmit={createAppointment}>
                  {role === "patient" ? (
                    <label>Hospital
                      <select value={appointmentHospitalId} onChange={(event) => { setAppointmentHospitalId(event.target.value); setAppointmentDoctorId(""); setAppointmentDoctors([]); }} required>
                        <option value="">Select hospital</option>
                        {hospitals.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}
                      </select>
                    </label>
                  ) : (
                    <label>Patient ID<input value={appointmentPatientId} onChange={(event) => setAppointmentPatientId(event.target.value)} required /></label>
                  )}
                  <label>Doctor
                    <select value={appointmentDoctorId} onChange={(event) => setAppointmentDoctorId(event.target.value)} required disabled={role === "patient" && !appointmentHospitalId}>
                      <option value="">Select doctor</option>
                      {appointmentDoctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.fullName}</option>)}
                    </select>
                  </label>
                  <label>Date & time<input type="datetime-local" value={appointmentTime} onChange={(event) => setAppointmentTime(event.target.value)} required /></label>
                  <button className="hc-primary" type="submit" disabled={busy === "appointment"}><CalendarDays size={16} />Book appointment</button>
                </form>
              )}
              {appointments.length ? (
                <div className="hc-list hc-appointment-list">
                  {appointments.map((appointment) => (
                    <article key={appointment.id}>
                      <span className="hc-list-icon"><CalendarDays size={17} /></span>
                      <div>
                        <strong>{new Date(appointment.scheduledAt).toLocaleString()}</strong>
                        <span>Status: {appointment.status}</span>
                        {appointment.patientId && <span>Patient: {appointment.patientName || appointment.patientId}</span>}
                        {appointment.doctorId && <span>Doctor: {appointment.doctorName || appointment.doctorId}</span>}
                        {appointment.hospitalName && <span>Hospital: {appointment.hospitalName}</span>}
                      </div>
                      {["patient", "receptionist", "doctor", "hospital_admin"].includes(role) && (
                        <div className="hc-row-actions">
                          {role === "patient" && ["requested", "confirmed"].includes(appointment.status) && new Date(appointment.scheduledAt) > new Date() && <button type="button" onClick={() => updateAppointmentStatus(appointment.id, "cancelled")} disabled={busy === `appointment-${appointment.id}`}>Cancel</button>}
                          {role === "receptionist" && appointment.status === "requested" && <button type="button" onClick={() => updateAppointmentStatus(appointment.id, "confirmed")}>Confirm</button>}
                          {role === "receptionist" && appointment.status === "confirmed" && <button type="button" onClick={() => updateAppointmentStatus(appointment.id, "checked_in")}>Check in</button>}
                          {role === "doctor" && appointment.status === "checked_in" && <button type="button" onClick={() => updateAppointmentStatus(appointment.id, "completed")}>Complete</button>}
                          {role === "hospital_admin" && appointment.status === "requested" && <button type="button" onClick={() => updateAppointmentStatus(appointment.id, "confirmed")}>Confirm</button>}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              ) : <EmptyState icon={CalendarDays} title="No appointments" text="No appointment records were returned." />}
            </Section>
          )}

          {["doctor", "nurse"].includes(role) && (
            <Section title="Patient records" subtitle={role === "doctor" ? "Review authorized patient records and add clinical entries." : "Review and update records for patients assigned to your care."}>
              {patientDirectory.length ? (
                <div className="hc-patient-directory" aria-label="Authorized patients">
                  {patientDirectory.map((patient) => (
                    <button
                      type="button"
                      key={patient.id}
                      className={String(patientId) === String(patient.id) ? "active" : ""}
                      onClick={() => setPatientId(String(patient.id))}
                    >
                      <strong>{patient.fullName || `Patient ${patient.id}`}</strong>
                      <span>ID {patient.id}{patient.hospitalName ? ` · ${patient.hospitalName}` : ""}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <InlineError message="" />
              )}
              <form className="hc-form hc-form-inline" onSubmit={loadPatientRecords}>
                <label>Patient ID<input value={patientId} onChange={(event) => setPatientId(event.target.value)} required /></label>
                <button className="hc-secondary" type="submit" disabled={busy === "records"}><ShieldCheck size={16} />Load records</button>
              </form>
              {records.length ? (
                <div className="hc-records">
                  {records.map((record) => (
                    <article key={record.id}>
                      <span className={`hc-record-type hc-record-${record.recordType}`}>{record.recordType.replace("_", " ")}</span>
                      <div><strong>{record.title}</strong><span>{new Date(record.createdAt).toLocaleString()}</span></div>
                      <pre>{JSON.stringify(record.payload, null, 2)}</pre>
                    </article>
                  ))}
                </div>
              ) : <EmptyState icon={FileText} title="No records loaded" text="Enter an authorized patient ID to load records." />}
              {patientId && (
                <form className="hc-form hc-record-form" onSubmit={createPatientRecord}>
                  <label>Record type
                    <select value={recordType} onChange={(event) => {
                      const nextType = event.target.value;
                      setRecordType(nextType);
                      if (nextType === "prescription" && recordPayload === "{}") {
                        setRecordPayload('{\n  "medicineName": "",\n  "instructions": "",\n  "quantity": 1\n}');
                      }
                    }}>
                      {role === "doctor" ? (
                        <>
                          <option value="consultation">Consultation</option>
                          <option value="prescription">Prescription</option>
                        </>
                      ) : (
                        <>
                          <option value="vital_sign">Vital sign</option>
                          <option value="nursing_note">Nursing note</option>
                        </>
                      )}
                    </select>
                  </label>
                  <label>Title<input value={recordTitle} onChange={(event) => setRecordTitle(event.target.value)} required maxLength={160} /></label>
                  <label>
                    {recordType === "prescription" ? "Prescription JSON (medicineName, instructions, quantity)" : "Payload JSON"}
                    <textarea value={recordPayload} onChange={(event) => setRecordPayload(event.target.value)} rows={5} />
                  </label>
                  <button className="hc-primary" type="submit" disabled={busy === "record-create"}><ClipboardPlus size={16} />Add record</button>
                </form>
              )}
              {role === "doctor" && patientId && (
                <form className="hc-form hc-form-inline" onSubmit={createLabRequest}>
                  <label>Request a lab test<input value={labTestName} onChange={(event) => setLabTestName(event.target.value)} required maxLength={160} /></label>
                  <button className="hc-secondary" type="submit" disabled={busy === "lab-request"}><FlaskConical size={16} />Create request</button>
                </form>
              )}
            </Section>
          )}

          {role === "patient" && (
            <div className="hc-columns">
              <Section title="Medical records" subtitle="Your authorized healthcare record history." action={<FileText size={20} />}>
                {records.length ? (
                  <div className="hc-records">
                    {records.map((record) => (
                      <article key={record.id}>
                        <span className={`hc-record-type hc-record-${record.recordType}`}>{record.recordType.replace("_", " ")}</span>
                        <div><strong>{record.title}</strong><span>{new Date(record.createdAt).toLocaleString()}</span></div>
                        <pre>{JSON.stringify(record.payload, null, 2)}</pre>
                      </article>
                    ))}
                  </div>
                ) : <EmptyState icon={FileText} title="No medical records" text="No records have been added to your account." />}
              </Section>
              <Section title="Doctor access" subtitle="Grant or revoke access for doctors in your appointment history." action={<ShieldCheck size={20} />}>
                {appointments.filter((appointment) => appointment.doctorId && appointment.status !== "cancelled").length ? (
                  <div className="hc-access-list">
                    {[...new Map(appointments.filter((item) => item.doctorId && item.status !== "cancelled").map((item) => [item.doctorId, item])).values()].map((appointment) => {
                      const granted = doctorAccess.some((access) => String(access.doctorId) === String(appointment.doctorId));
                      return (
                      <article key={appointment.doctorId}>
                        <Stethoscope size={18} />
                        <div><strong>{appointment.doctorName || `Doctor ${appointment.doctorId}`}</strong><span>{granted ? "Access granted" : "From appointment history"}</span></div>
                        {!granted ? (
                          <button type="button" onClick={() => setDoctorAccess(appointment.doctorId, true)} disabled={busy === `access-${appointment.doctorId}`}>Grant</button>
                        ) : (
                          <button type="button" className="hc-danger" onClick={() => setDoctorAccess(appointment.doctorId, false)} disabled={busy === `access-${appointment.doctorId}`}>Revoke</button>
                        )}
                      </article>
                    );})}
                  </div>
                ) : <EmptyState icon={Stethoscope} title="No doctor in history" text="Doctors appear here after an appointment is available." />}
              </Section>
              <Section title="Prescriptions" subtitle="Your current and past prescription orders." action={<Pill size={20} />}>
                {prescriptions.length ? (
                  <div className="hc-list">
                    {prescriptions.map((prescription) => (
                      <article key={prescription.id}>
                        <span className="hc-list-icon"><Pill size={17} /></span>
                        <div>
                          <strong>{prescription.medicineName}</strong>
                          <span>Quantity: {prescription.quantity}</span>
                          <span>{prescription.instructions}</span>
                          <span>Prescribed by {prescription.doctorName || "your doctor"} · {prescription.status}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : <EmptyState icon={Pill} title="No prescriptions" text="No prescription orders are recorded for your account." />}
              </Section>
            </div>
          )}

          {["doctor", "patient"].includes(role) && (
            <Section title="Laboratory requests" subtitle={role === "doctor" ? "Track tests requested for your authorized patients." : "Track your requested tests and submitted reports."} action={<FlaskConical size={20} />}>
              {labRequests.length ? (
                <div className="hc-list">
                  {labRequests.map((request) => (
                    <article key={request.id}>
                      <span className="hc-list-icon"><FlaskConical size={17} /></span>
                      <div>
                        <strong>{request.testName}</strong>
                        {request.patientName && <span>Patient: {request.patientName}</span>}
                        <span>Status: {request.status.replace("_", " ")}</span>
                        <span>{new Date(request.createdAt).toLocaleString()}</span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <EmptyState icon={FlaskConical} title="No laboratory requests" text="No test requests were returned." />}
            </Section>
          )}

          {role === "lab_technician" && (
            <Section title="Laboratory queue" subtitle="Requests are limited to your hospital and assigned work." action={<FlaskConical size={20} />}>
              {labRequests.length ? (
                <div className="hc-list">
                  {labRequests.map((request) => (
                    <article key={request.id}>
                      <span className="hc-list-icon"><FlaskConical size={17} /></span>
                      <div>
                        <strong>{request.testName}</strong>
                        <span>Patient: {request.patientName || request.patientId}</span>
                        <span>Status: {request.status.replace("_", " ")}</span>
                      </div>
                      <div className="hc-row-actions">
                        {request.status === "pending" && <button type="button" onClick={() => updateLabRequestStatus(request.id, "sample_collected")} disabled={busy === `lab-${request.id}`}>Sample collected</button>}
                        {request.status === "sample_collected" && <button type="button" onClick={() => updateLabRequestStatus(request.id, "processing")} disabled={busy === `lab-${request.id}`}>Start processing</button>}
                        {request.status === "processing" && <button type="button" onClick={() => { setLabReportRequestId(String(request.id)); setLabReportTitle(request.testName); setLabReportPayload("{}"); }}>Prepare report</button>}
                      </div>
                    </article>
                  ))}
                </div>
              ) : <EmptyState icon={FlaskConical} title="Laboratory queue is empty" text="No pending test requests are assigned to your hospital." />}
              {labReportRequestId && (
                <form className="hc-form hc-record-form" onSubmit={(event) => { event.preventDefault(); updateLabRequestStatus(labReportRequestId, "completed"); }}>
                  <label>Report title<input value={labReportTitle} onChange={(event) => setLabReportTitle(event.target.value)} required maxLength={160} /></label>
                  <label>Report payload JSON<textarea value={labReportPayload} onChange={(event) => setLabReportPayload(event.target.value)} rows={5} required /></label>
                  <button className="hc-primary" type="submit" disabled={busy === `lab-${labReportRequestId}`}><FileText size={16} />Submit report</button>
                </form>
              )}
            </Section>
          )}

          {role === "pharmacist" && (
            <Section title="Prescription queue" subtitle="Pending prescriptions from your hospital." action={<Pill size={20} />}>
              {prescriptions.length ? (
                <div className="hc-list">
                  {prescriptions.map((prescription) => (
                    <article key={prescription.id}>
                      <span className="hc-list-icon"><Pill size={17} /></span>
                      <div>
                        <strong>{prescription.medicineName}</strong>
                        <span>Patient: {prescription.patientName || prescription.patientId}</span>
                        <span>Quantity: {prescription.quantity}</span>
                        <span>{prescription.instructions}</span>
                        <span>{new Date(prescription.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="hc-row-actions">
                        <button
                          type="button"
                          className="hc-secondary"
                          onClick={() => dispensePrescription(prescription.id)}
                          disabled={busy === `dispense-${prescription.id}`}
                        >
                          {busy === `dispense-${prescription.id}` ? "Dispensing..." : "Dispense"}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <EmptyState icon={Pill} title="Prescription queue is empty" text="No pending prescriptions were returned." />}
            </Section>
          )}

          {role === "pharmacist" && (
            <Section title="Medicine inventory" subtitle="Hospital stock levels, expiry dates, and audited adjustments." icon={Pill}>
              <form className="hc-form hc-form-inventory" onSubmit={createInventoryItem}>
                <label>Medicine name<input value={inventoryName} onChange={(event) => setInventoryName(event.target.value)} required maxLength={160} /></label>
                <label>Opening stock<input type="number" min="0" step="1" value={inventoryQuantity} onChange={(event) => setInventoryQuantity(event.target.value)} required /></label>
                <label>Low-stock alert at<input type="number" min="0" step="1" value={inventoryThreshold} onChange={(event) => setInventoryThreshold(event.target.value)} required /></label>
                <label>Expiry date<input type="date" value={inventoryExpiry} onChange={(event) => setInventoryExpiry(event.target.value)} /></label>
                <button className="hc-primary" type="submit" disabled={busy === "inventory-create"}>
                  <Pill size={16} />Add medicine
                </button>
              </form>
              {inventory.length ? (
                <div className="hc-list hc-inventory-list">
                  {inventory.map((item) => {
                    return (
                      <article key={item.id}>
                        <span className="hc-list-icon"><Pill size={17} /></span>
                        <div>
                          <strong>{item.name}</strong>
                          <span>Stock: {item.quantity} · Alert threshold: {item.lowStockThreshold}</span>
                          {item.expiresOn && <span>Expires: {new Date(`${item.expiresOn}T00:00:00`).toLocaleDateString()}</span>}
                          {item.quantity <= item.lowStockThreshold && <span className="hc-stock-alert">Low stock</span>}
                          {item.expiresSoon && <span className="hc-stock-alert">Expired or expiring within 30 days</span>}
                        </div>
                        <form className="hc-stock-adjust" onSubmit={(event) => { event.preventDefault(); adjustInventory(item.id); }}>
                          <label>Stock change
                            <input
                              type="number"
                              step="1"
                              value={inventoryAdjustments[item.id] ?? ""}
                              onChange={(event) => setInventoryAdjustments((current) => ({ ...current, [item.id]: event.target.value }))}
                              placeholder="+ / -"
                              required
                            />
                          </label>
                          <button type="submit" className="hc-secondary" disabled={busy === `inventory-${item.id}`}>Adjust</button>
                        </form>
                      </article>
                    );
                  })}
                </div>
              ) : <EmptyState icon={Pill} title="No medicine inventory" text="Add medicines to enable stock tracking and prescription dispensing." />}
            </Section>
          )}

          {["super_admin", "hospital_admin"].includes(role) && (
            <Section title="Audit activity" subtitle="Most recent authorized Healthcare events." action={<ShieldCheck size={20} />}>
              {auditLogs.length ? (
                <div className="hc-list">
                  {auditLogs.slice(0, 20).map((log) => (
                    <article key={log.id}>
                      <span className="hc-list-icon"><ShieldCheck size={17} /></span>
                      <div>
                        <strong>{log.action}</strong>
                        <span>{log.resourceType}{log.resourceId ? ` · ${log.resourceId}` : ""}</span>
                        <span>{new Date(log.createdAt).toLocaleString()}</span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <EmptyState icon={ShieldCheck} title="No audit activity" text="No audit events were returned." />}
            </Section>
          )}
        </>
      )}
    </div>
  );
}
