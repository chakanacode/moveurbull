// Shared by the /mover sign-up UI and the /api/mover/* routes so the
// browser and the server enforce exactly the same rules.

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const MOVING_EXPERIENCE_OPTIONS = [
  { value: "none", label: "No moving experience yet" },
  { value: "under_1", label: "Less than 1 year" },
  { value: "1_2", label: "1–2 years" },
  { value: "3_5", label: "3–5 years" },
  { value: "5_plus", label: "5+ years" },
];

export const SKILL_OPTIONS = [
  "Heavy lifting",
  "Furniture assembly / disassembly",
  "Packing & wrapping",
  "Truck loading & stacking",
  "Appliance moving",
  "Piano / specialty items",
  "Box truck driving",
  "Stairs & tight spaces",
];

export const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY",
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\(\d{3}\) \d{3}-\d{4}$/;
const ZIP_RE = /^\d{5}(-\d{4})?$/;

export const MIN_PASSWORD_LENGTH = 8;

// "(813) 608-0788" as the user types — same format the dashboard profile uses.
export function formatPhone(value) {
  let d = String(value || "").replace(/\D/g, "");
  if (d.length > 10) d = d.slice(0, 10);
  if (d.length > 6) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  if (d.length > 3) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  if (d.length > 0) return `(${d}`;
  return "";
}

const str = (v) => (typeof v === "string" ? v.trim() : "");

export function normalizeEmail(email) {
  return str(email).toLowerCase();
}

// Stage 1 — account. Returns { errors, value }.
export function validateRegistration(input = {}) {
  const value = {
    firstName: str(input.firstName),
    lastName: str(input.lastName),
    email: normalizeEmail(input.email),
    phone: str(input.phone),
    password: typeof input.password === "string" ? input.password : "",
    confirmPassword: typeof input.confirmPassword === "string" ? input.confirmPassword : "",
  };
  const errors = {};
  if (!value.firstName) errors.firstName = "First name is required";
  else if (value.firstName.length > 60) errors.firstName = "First name is too long";
  if (!value.lastName) errors.lastName = "Last name is required";
  else if (value.lastName.length > 60) errors.lastName = "Last name is too long";
  if (!value.email) errors.email = "Email is required";
  else if (!EMAIL_RE.test(value.email) || value.email.length > 254) errors.email = "Enter a valid email address";
  if (!value.phone) errors.phone = "Phone number is required";
  else if (!PHONE_RE.test(value.phone)) errors.phone = "Enter a complete 10-digit phone number";
  if (!value.password) errors.password = "Password is required";
  else if (value.password.length < MIN_PASSWORD_LENGTH) errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
  else if (value.password.length > 72) errors.password = "Password is too long (72 characters max)";
  else if (!/[A-Za-z]/.test(value.password) || !/\d/.test(value.password)) errors.password = "Include at least one letter and one number";
  if (!value.confirmPassword) errors.confirmPassword = "Please confirm your password";
  else if (value.password !== value.confirmPassword) errors.confirmPassword = "Passwords do not match";
  return { errors, value };
}

function ageOn(dobString, now = new Date()) {
  const [y, m, d] = dobString.split("-").map(Number);
  if (!y || !m || !d) return NaN;
  let age = now.getFullYear() - y;
  const beforeBirthday = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

// Stage 2 — onboarding profile. Returns { errors, value } where `value` is
// shaped like the `movers` table columns, ready to write.
export function validateOnboarding(input = {}) {
  const errors = {};
  const dob = str(input.dateOfBirth);
  const street = str(input.street);
  const city = str(input.city);
  const state = str(input.state).toUpperCase();
  const zip = str(input.zip);
  const movingExperience = str(input.movingExperience);
  const workExperience = str(input.workExperience);
  const availableDays = Array.isArray(input.availableDays) ? input.availableDays.filter((d) => WEEK_DAYS.includes(d)) : [];
  const hasTransportation = input.hasTransportation === true ? true : input.hasTransportation === false ? false : null;
  const transportationDetails = str(input.transportationDetails);
  const skills = Array.isArray(input.skills) ? input.skills.filter((s) => SKILL_OPTIONS.includes(s)) : [];
  const emergencyName = str(input.emergencyName);
  const emergencyPhone = str(input.emergencyPhone);
  const hasDriversLicense = input.hasDriversLicense === true ? true : input.hasDriversLicense === false ? false : null;
  const licensesAndId = str(input.licensesAndId);

  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) errors.dateOfBirth = "Date of birth is required";
  else {
    const age = ageOn(dob);
    if (Number.isNaN(age) || age > 100) errors.dateOfBirth = "Enter a valid date of birth";
    else if (age < 18) errors.dateOfBirth = "You must be at least 18 to join the crew";
  }
  if (!street) errors.street = "Street address is required";
  if (!city) errors.city = "City is required";
  if (!US_STATES.includes(state)) errors.state = "Select a state";
  if (!ZIP_RE.test(zip)) errors.zip = "Enter a valid 5-digit ZIP code";
  if (!MOVING_EXPERIENCE_OPTIONS.some((o) => o.value === movingExperience)) errors.movingExperience = "Select your moving experience";
  if (!workExperience) errors.workExperience = "Tell us about your previous work";
  else if (workExperience.length > 2000) errors.workExperience = "Please keep this under 2000 characters";
  if (availableDays.length === 0) errors.availableDays = "Pick at least one day you can work";
  if (hasTransportation === null) errors.hasTransportation = "Let us know if you have transportation";
  if (skills.length === 0) errors.skills = "Pick at least one skill";
  if (!emergencyName) errors.emergencyName = "Emergency contact name is required";
  if (!emergencyPhone) errors.emergencyPhone = "Emergency contact phone is required";
  else if (!PHONE_RE.test(emergencyPhone)) errors.emergencyPhone = "Enter a complete 10-digit phone number";
  if (hasDriversLicense === null) errors.hasDriversLicense = "Let us know if you have a driver's license";
  if (licensesAndId.length > 500) errors.licensesAndId = "Please keep this under 500 characters";
  if (input.certify !== true) errors.certify = "Please confirm your information is accurate";

  const value = {
    date_of_birth: dob,
    home_address: [street, city, `${state} ${zip}`.trim()].filter(Boolean).join(", "),
    zip_code: zip,
    moving_experience: movingExperience,
    previous_work_experience: workExperience,
    available_days: availableDays,
    has_transportation: hasTransportation,
    transportation_details: transportationDetails || null,
    skills,
    emergency_contact_name: emergencyName,
    emergency_contact_phone: emergencyPhone,
    has_drivers_license: hasDriversLicense,
    licenses_and_id: licensesAndId || null,
  };
  return { errors, value };
}

export function movingExperienceLabel(value) {
  return MOVING_EXPERIENCE_OPTIONS.find((o) => o.value === value)?.label || value || "—";
}
