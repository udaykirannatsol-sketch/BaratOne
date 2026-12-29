const express = require("express");
const healthcareController = require("../controllers/healthcareController");
const requireAuth = require("../middleware/requireAuth");
const requireRole = require("../middleware/requireRole");

const router = express.Router();

router.use(requireAuth);

router.get("/dashboard", healthcareController.getDashboard);
router.get("/hospitals", healthcareController.getHospitals);
router.post("/hospitals", requireRole("super_admin"), healthcareController.createHospital);
router.get("/hospitals/:hospitalId/doctors", healthcareController.getDoctors);
router.post(
  "/invitations",
  requireRole("super_admin", "hospital_admin"),
  healthcareController.createInvitation
);
router.post("/invitations/accept", healthcareController.acceptInvitation);
router.get(
  "/audit-logs",
  requireRole("super_admin", "hospital_admin"),
  healthcareController.getAuditLogs
);
router.get(
  "/appointments",
  requireRole("patient", "doctor", "hospital_admin", "receptionist"),
  healthcareController.getAppointments
);
router.get(
  "/patients",
  requireRole("doctor", "nurse"),
  healthcareController.getAccessiblePatients
);
router.get(
  "/patients/access",
  requireRole("patient"),
  healthcareController.getDoctorAccess
);
router.get(
  "/prescriptions",
  requireRole("patient", "doctor", "pharmacist"),
  healthcareController.getPrescriptions
);
router.patch(
  "/prescriptions/:prescriptionId/dispense",
  requireRole("pharmacist"),
  healthcareController.dispensePrescription
);
router.get(
  "/inventory",
  requireRole("pharmacist"),
  healthcareController.getInventory
);
router.post(
  "/inventory",
  requireRole("pharmacist"),
  healthcareController.createInventoryItem
);
router.patch(
  "/inventory/:itemId/adjust",
  requireRole("pharmacist"),
  healthcareController.adjustInventory
);
router.get(
  "/lab-requests",
  requireRole("patient", "doctor", "lab_technician"),
  healthcareController.getLabRequests
);
router.post(
  "/lab-requests",
  requireRole("doctor"),
  healthcareController.createLabRequest
);
router.patch(
  "/lab-requests/:requestId/status",
  requireRole("lab_technician"),
  healthcareController.updateLabRequestStatus
);
router.post(
  "/appointments",
  requireRole("patient", "receptionist"),
  healthcareController.createAppointment
);
router.patch(
  "/appointments/:appointmentId/status",
  requireRole("patient", "doctor", "hospital_admin", "receptionist"),
  healthcareController.updateAppointmentStatus
);
router.get(
  "/patients/:patientId/records",
  healthcareController.getPatientRecords
);
router.post(
  "/patients/:patientId/records",
  requireRole("doctor", "nurse"),
  healthcareController.createPatientRecord
);
router.post(
  "/patients/access/:doctorId",
  requireRole("patient"),
  healthcareController.grantDoctorAccess
);
router.delete(
  "/patients/access/:doctorId",
  requireRole("patient"),
  healthcareController.revokeDoctorAccess
);

module.exports = router;
