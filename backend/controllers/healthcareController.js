const healthcareService = require("../services/healthcareService");

function handle(operation) {
  return async (req, res, next) => {
    try {
      const result = await operation(req);
      res.json(result);
    } catch (error) {
      next(error);
    }
  };
}

function getBody(req) {
  return req.body && typeof req.body === "object" && !Array.isArray(req.body)
    ? req.body
    : {};
}

const getDashboard = handle((req) =>
  healthcareService.getDashboardSummary(req.authUser)
);

const getHospitals = handle((req) =>
  healthcareService.listHospitals(req.authUser)
);

const getDoctors = handle((req) =>
  healthcareService.listDoctors(req.authUser, req.params.hospitalId)
);

const getAuditLogs = handle((req) =>
  healthcareService.listAuditLogs(req.authUser)
);

const createHospital = handle((req) =>
  healthcareService.createHospital(req.authUser, getBody(req))
);

const createInvitation = handle((req) =>
  healthcareService.createInvitation(req.authUser, getBody(req))
);

const acceptInvitation = handle((req) =>
  healthcareService.acceptInvitation(req.authUser, getBody(req).token)
);

const getAppointments = handle((req) =>
  healthcareService.listAppointments(req.authUser)
);

const getAccessiblePatients = handle((req) =>
  healthcareService.listAccessiblePatients(req.authUser)
);

const createAppointment = handle((req) =>
  healthcareService.createAppointment(req.authUser, getBody(req))
);

const updateAppointmentStatus = handle((req) =>
  healthcareService.updateAppointmentStatus(
    req.authUser,
    req.params.appointmentId,
    getBody(req).status
  )
);

const getPatientRecords = handle((req) =>
  healthcareService.getPatientRecords(req.authUser, req.params.patientId)
);

const createPatientRecord = handle((req) =>
  healthcareService.createPatientRecord(req.authUser, {
    ...getBody(req),
    patientId: req.params.patientId,
  })
);

const grantDoctorAccess = handle((req) =>
  healthcareService.grantDoctorAccess(req.authUser, req.params.doctorId)
);

const getDoctorAccess = handle((req) =>
  healthcareService.listDoctorAccess(req.authUser)
);

const getPrescriptions = handle((req) =>
  healthcareService.listPrescriptions(req.authUser)
);

const getInventory = handle((req) =>
  healthcareService.listInventory(req.authUser)
);

const createInventoryItem = handle((req) =>
  healthcareService.createInventoryItem(req.authUser, getBody(req))
);

const adjustInventory = handle((req) =>
  healthcareService.adjustInventory(req.authUser, req.params.itemId, getBody(req))
);

const dispensePrescription = handle((req) =>
  healthcareService.dispensePrescription(req.authUser, req.params.prescriptionId)
);

const getLabRequests = handle((req) =>
  healthcareService.listLabRequests(req.authUser)
);

const createLabRequest = handle((req) =>
  healthcareService.createLabRequest(req.authUser, getBody(req))
);

const updateLabRequestStatus = handle((req) =>
  healthcareService.updateLabRequestStatus(
    req.authUser,
    req.params.requestId,
    getBody(req)
  )
);

const revokeDoctorAccess = handle((req) =>
  healthcareService.revokeDoctorAccess(req.authUser, req.params.doctorId)
);

module.exports = {
  acceptInvitation,
  createAppointment,
  createHospital,
  createInvitation,
  createInventoryItem,
  createLabRequest,
  createPatientRecord,
  getAppointments,
  getAccessiblePatients,
  getAuditLogs,
  getDashboard,
  getDoctorAccess,
  getDoctors,
  getHospitals,
  getInventory,
  getLabRequests,
  getPatientRecords,
  getPrescriptions,
  grantDoctorAccess,
  adjustInventory,
  dispensePrescription,
  revokeDoctorAccess,
  updateAppointmentStatus,
  updateLabRequestStatus,
};
