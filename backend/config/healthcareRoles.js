const HEALTHCARE_ROLES = Object.freeze([
  "super_admin",
  "hospital_admin",
  "doctor",
  "nurse",
  "receptionist",
  "lab_technician",
  "pharmacist",
  "patient",
]);

const HOSPITAL_STAFF_ROLES = Object.freeze([
  "doctor",
  "nurse",
  "receptionist",
  "lab_technician",
  "pharmacist",
]);

module.exports = {
  HEALTHCARE_ROLES,
  HOSPITAL_STAFF_ROLES,
};
