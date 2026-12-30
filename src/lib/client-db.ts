import { INITIAL_SEED_DATA } from "./seed-data";
import {
  calculateInsuranceBreakdown,
  getJalaliDayInfo,
  isSlotBooked,
  toEnglishDigits,
  toPersianDigits,
} from "./jalali";
import { notifyClinicSync } from "./sync";
import {
  Appointment,
  AppointmentStatus,
  BaseInsuranceId,
  DatabaseSchema,
  Doctor,
  MedicationItem,
  PatientEHR,
  SuppInsuranceId,
  VisitType,
} from "./types";

const DEMO_DB_STORAGE_KEY = "nikdarman_live_demo_db_v1";

function cloneSeed(): DatabaseSchema {
  return JSON.parse(JSON.stringify(INITIAL_SEED_DATA)) as DatabaseSchema;
}

export function getSeedSnapshot(): DatabaseSchema {
  return cloneSeed();
}

export function loadClientDb(): DatabaseSchema {
  if (typeof window === "undefined") {
    return cloneSeed();
  }
  try {
    const raw = window.localStorage.getItem(DEMO_DB_STORAGE_KEY);
    if (!raw) {
      const fresh = cloneSeed();
      window.localStorage.setItem(DEMO_DB_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed || !Array.isArray(parsed.doctors) || !Array.isArray(parsed.appointments)) {
      const fresh = cloneSeed();
      window.localStorage.setItem(DEMO_DB_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return parsed;
  } catch {
    return cloneSeed();
  }
}

export function saveClientDb(db: DatabaseSchema, reason = "update"): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore private storage quota errors
  }
  notifyClinicSync(reason);
}

export function resetClientDemoDb(): DatabaseSchema {
  const fresh = cloneSeed();
  saveClientDb(fresh, "demo_reset");
  return fresh;
}

export interface CreateAppointmentInput {
  doctorId: string;
  serviceId?: string;
  visitType?: VisitType;
  date: string;
  time: string;
  patientName: string;
  nationalId: string;
  phone: string;
  symptoms?: string;
  baseInsurance?: BaseInsuranceId;
  suppInsurance?: SuppInsuranceId;
  initialStatus?: AppointmentStatus;
  bloodGroup?: string;
  allergyNote?: string;
}

export function createAppointmentClient(
  input: CreateAppointmentInput
): { appointment: Appointment } | { error: string; conflict?: boolean } {
  const doctorId = String(input.doctorId || "").trim();
  const serviceId = String(input.serviceId || "").trim();
  const visitType: VisitType =
    input.visitType === "online" ? "online" : "in_person";
  const date = toEnglishDigits(String(input.date || "").trim());
  const time = toEnglishDigits(String(input.time || "").trim());
  const patientName = String(input.patientName || "").trim();
  const nationalId = toEnglishDigits(String(input.nationalId || "").trim());
  const phone = toEnglishDigits(String(input.phone || "").trim());
  const symptoms = String(
    input.symptoms || "مراجعه جهت ویزیت و بررسی تخصصی"
  ).trim();
  const baseInsurance: BaseInsuranceId = input.baseInsurance || "none";
  const suppInsurance: SuppInsuranceId = input.suppInsurance || "none";
  const initialStatus: AppointmentStatus =
    input.initialStatus === "checked_in" ? "checked_in" : "reserved";
  const bloodGroup = String(input.bloodGroup || "O+").trim();
  const allergyNote = String(input.allergyNote || "").trim();

  if (!doctorId || !date || !time || !patientName || !nationalId || !phone) {
    return {
      error:
        "لطفاً تمامی فیلدهای الزامی بیمار، پزشک و زمان نوبت را تکمیل نمایید.",
    };
  }

  if (!/^\d{10}$/.test(nationalId)) {
    return { error: "کد ملی بیمار باید دقیقاً ۱۰ رقم عددی باشد." };
  }

  if (!/^09\d{9}$/.test(phone)) {
    return { error: "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود." };
  }

  const db = loadClientDb();
  const doctor = db.doctors.find((d) => d.id === doctorId);
  if (!doctor) {
    return { error: "پزشک انتخاب‌شده یافت نشد." };
  }

  if (!doctor.isActive) {
    return {
      error:
        "این پزشک هم‌اکنون در مرخصی است. لطفاً پزشک دیگری انتخاب نمایید.",
    };
  }

  if (isSlotBooked(db.appointments, doctorId, date, time)) {
    return {
      error:
        "این سانس زمانی قبلاً رزرو و قفل شده است. لطفاً سانس آزاد دیگری انتخاب فرمایید.",
      conflict: true,
    };
  }

  const service =
    doctor.services.find((s) => s.id === serviceId) ?? doctor.services[0];
  const dayInfo = getJalaliDayInfo(date);
  const dateLabel = dayInfo ? dayInfo.fullLabel : date;

  const calc = calculateInsuranceBreakdown(
    service.price,
    baseInsurance,
    suppInsurance,
    doctor
  );

  const trackingNumber = db.nextTrackingNumber || 409;
  db.nextTrackingNumber = trackingNumber + 1;
  const trackingCode = `ND-1405-${trackingNumber}`;
  const paymentRef = `SHP-${98414000 + trackingNumber}`;

  const newAppointment: Appointment = {
    id: `apt-${trackingNumber}`,
    trackingCode,
    doctorId: doctor.id,
    doctorName: doctor.name,
    doctorSpecialty: doctor.title,
    departmentId: doctor.departmentId,
    departmentTitle: doctor.departmentTitle,
    floorRoom: doctor.floorRoom,
    serviceId: service.id,
    serviceTitle: service.title,
    visitType,
    date,
    dateLabel,
    time,
    patientName,
    nationalId,
    phone,
    symptoms,
    baseInsurance,
    suppInsurance,
    grossAmount: calc.grossAmount,
    baseInsuranceShare: calc.baseInsuranceShare,
    suppInsuranceShare: calc.suppInsuranceShare,
    patientPayable: calc.patientPayable,
    status: initialStatus,
    paymentRef,
    createdAt: "۹ دی ۱۴۰۵",
    smsSentCount: 1,
    lastSmsAt: "۹ دی ۱۴۰۵ (پیامک تایید رزرو)",
  };

  db.appointments.unshift(newAppointment);

  const existingPatient = db.patients.find((p) => p.nationalId === nationalId);
  if (!existingPatient) {
    db.patients.unshift({
      id: `pat-${trackingNumber}`,
      nationalId,
      fullName: patientName,
      phone,
      age: 35,
      gender: "مرد",
      bloodGroup,
      baseInsurance,
      suppInsurance,
      allergies: allergyNote
        ? [allergyNote]
        : ["بدون حساسیت دارویی ثبت‌شده"],
      medicalHistory: [
        `تشکیل پرونده الکترونیک در تاریخ ۹ دی ۱۴۰۵ (${doctor.departmentTitle})`,
      ],
      clinicalDiagnosis: `در انتظار معاینه توسط ${doctor.name} (${service.title})`,
      doctorNotes: `علت مراجعه ثبت‌شده توسط بیمار: ${symptoms}`,
      vitalSigns: {
        bp: "۱۲۰/۸۰ میلی‌متر جیوه",
        hr: `${toPersianDigits(74)} ضربان در دقیقه`,
        spo2: "۹۸٪",
        temp: "۳۶.۷ درجه",
      },
    });
  } else {
    existingPatient.phone = phone;
    existingPatient.baseInsurance = baseInsurance;
    existingPatient.suppInsurance = suppInsurance;
    if (allergyNote && !existingPatient.allergies.includes(allergyNote)) {
      existingPatient.allergies.push(allergyNote);
    }
  }

  saveClientDb(db, "new_appointment");
  return { appointment: newAppointment };
}

export interface UpdateAppointmentPatch {
  status?: AppointmentStatus;
  action?: "send_sms";
  visitDiagnosis?: string;
  visitNotes?: string;
  prescriptionItems?: Partial<MedicationItem>[];
  markCompleted?: boolean;
}

export function updateAppointmentClient(
  targetId: string,
  patch: UpdateAppointmentPatch
): { appointment: Appointment } | { error: string } {
  const db = loadClientDb();
  const apt = db.appointments.find(
    (a) =>
      a.id === targetId ||
      a.trackingCode.toUpperCase() === targetId.toUpperCase()
  );

  if (!apt) {
    return { error: "نوبت موردنظر یافت نشد." };
  }

  if (patch.status) {
    apt.status = patch.status;
  }

  if (patch.action === "send_sms") {
    apt.smsSentCount = (apt.smsSentCount || 0) + 1;
    apt.lastSmsAt = "چهارشنبه ۹ دی ۱۴۰۵ (یادآور پیامکی ارسال شد)";
  }

  if (
    typeof patch.visitDiagnosis === "string" ||
    typeof patch.visitNotes === "string" ||
    Array.isArray(patch.prescriptionItems)
  ) {
    if (typeof patch.visitDiagnosis === "string" && patch.visitDiagnosis.trim()) {
      apt.visitDiagnosis = patch.visitDiagnosis.trim();
    }
    if (typeof patch.visitNotes === "string" && patch.visitNotes.trim()) {
      apt.visitNotes = patch.visitNotes.trim();
    }

    const rxCode =
      apt.prescriptionCode ||
      `RX-1405-${88500 + (db.appointments.length * 7) % 400}`;
    apt.prescriptionCode = rxCode;

    const cleanItems: MedicationItem[] = Array.isArray(patch.prescriptionItems)
      ? patch.prescriptionItems
          .filter(
            (item) =>
              item && typeof item.name === "string" && item.name.trim()
          )
          .map((item) => ({
            name: String(item.name || "").trim(),
            genericName: String(item.genericName || "نسخه الکترونیک بیمه").trim(),
            dosage: String(item.dosage || "طبق دستور").trim(),
            instruction: String(
              item.instruction || "طبق دستور پزشک مصرف شود"
            ).trim(),
            count: String(item.count || "۱ بسته").trim(),
          }))
      : [];

    if (cleanItems.length > 0) {
      apt.prescriptionItems = cleanItems;
    }

    if (patch.markCompleted) {
      apt.status = "completed";
    }

    let patient = db.patients.find((p) => p.nationalId === apt.nationalId);
    if (!patient) {
      patient = {
        id: `pat-${apt.id}`,
        nationalId: apt.nationalId,
        fullName: apt.patientName,
        phone: apt.phone,
        age: 36,
        gender: "مرد",
        bloodGroup: "O+",
        baseInsurance: apt.baseInsurance,
        suppInsurance: apt.suppInsurance,
        allergies: ["بدون حساسیت دارویی ثبت‌شده"],
        medicalHistory: [`ویزیت در دپارتمان ${apt.departmentTitle}`],
        clinicalDiagnosis: apt.visitDiagnosis || "معاینه تخصصی انجام شد",
        doctorNotes: apt.visitNotes || "",
        vitalSigns: {
          bp: "۱۲۰/۸۰ میلی‌متر جیوه",
          hr: "۷۵ ضربان در دقیقه",
          spo2: "۹۸٪",
          temp: "۳۶.۷ درجه",
        },
      };
      db.patients.unshift(patient);
    }

    if (apt.visitDiagnosis) {
      patient.clinicalDiagnosis = apt.visitDiagnosis;
    }
    if (apt.visitNotes) {
      patient.doctorNotes = apt.visitNotes;
    }
    if (cleanItems.length > 0) {
      patient.prescription = {
        trackingCode: rxCode,
        issuedDate: apt.dateLabel,
        doctorName: apt.doctorName,
        items: cleanItems,
      };
    }
  }

  saveClientDb(db, "appointment_updated");
  return { appointment: apt };
}

export function updateDoctorClient(
  doctorId: string,
  patch: {
    isActive?: boolean;
    visitFee?: string | number;
    doctorSharePercent?: string | number;
  }
): { doctor: Doctor } | { error: string } {
  const db = loadClientDb();
  const doc = db.doctors.find((d) => d.id === doctorId);
  if (!doc) {
    return { error: "پزشک موردنظر یافت نشد." };
  }

  if (typeof patch.isActive === "boolean") {
    doc.isActive = patch.isActive;
  }

  if (patch.visitFee !== undefined) {
    const parsedFee = Number(toEnglishDigits(String(patch.visitFee)));
    if (!Number.isNaN(parsedFee) && parsedFee >= 50000) {
      doc.visitFee = parsedFee;
      if (doc.services.length > 0) {
        doc.services[0].price = parsedFee;
      }
    }
  }

  if (patch.doctorSharePercent !== undefined) {
    const parsedShare = Number(
      toEnglishDigits(String(patch.doctorSharePercent))
    );
    if (!Number.isNaN(parsedShare) && parsedShare >= 0 && parsedShare <= 100) {
      doc.doctorSharePercent = Math.round(parsedShare);
    }
  }

  saveClientDb(db, "doctor_updated");
  return { doctor: doc };
}

export function updatePatientClient(
  patientId: string,
  patch: {
    allergies?: string[];
    clinicalDiagnosis?: string;
    doctorNotes?: string;
  }
): { patient: PatientEHR } | { error: string } {
  const db = loadClientDb();
  const patient = db.patients.find(
    (p) => p.id === patientId || p.nationalId === patientId
  );
  if (!patient) {
    return { error: "پرونده بیمار یافت نشد." };
  }

  if (Array.isArray(patch.allergies)) {
    patient.allergies = patch.allergies
      .map((a) => String(a).trim())
      .filter(Boolean);
  }
  if (typeof patch.clinicalDiagnosis === "string") {
    patient.clinicalDiagnosis = patch.clinicalDiagnosis.trim();
  }
  if (typeof patch.doctorNotes === "string") {
    patient.doctorNotes = patch.doctorNotes.trim();
  }

  saveClientDb(db, "patient_updated");
  return { patient };
}

export interface LookupResultPayload {
  primaryAppointment: Appointment | null;
  allAppointments: Appointment[];
  patientEhr: PatientEHR | null;
}

export function lookupPatientClient(
  rawQuery: string,
  sourceDb?: DatabaseSchema
): { data: LookupResultPayload } | { error: string } {
  const normalized = toEnglishDigits(rawQuery || "").trim();
  if (!normalized) {
    return {
      error: "لطفاً کد رهگیری نوبت یا کد ملی ۱۰ رقمی را وارد کنید.",
    };
  }

  const db = sourceDb ?? loadClientDb();
  const upper = normalized.toUpperCase();

  const matchedByTracking = db.appointments.find(
    (a) =>
      a.trackingCode.toUpperCase() === upper ||
      `ND-1405-${upper}` === a.trackingCode.toUpperCase()
  );

  let primaryAppointment = matchedByTracking;
  let nationalId = matchedByTracking?.nationalId;

  if (!primaryAppointment) {
    const patientAppointments = db.appointments.filter(
      (a) => a.nationalId === normalized
    );
    if (patientAppointments.length > 0) {
      primaryAppointment = patientAppointments[0];
      nationalId = normalized;
    }
  }

  const patientEhr = db.patients.find(
    (p) => p.nationalId === (nationalId || normalized)
  );

  if (!primaryAppointment && !patientEhr) {
    return {
      error:
        "نوبت یا پرونده‌ای با این کد رهگیری یا کد ملی یافت نشد. لطفاً کد واردشده را بررسی کنید یا از کدهای نمونه زیر استفاده نمایید.",
    };
  }

  const targetNationalId =
    primaryAppointment?.nationalId || patientEhr?.nationalId || normalized;

  const allAppointments = db.appointments.filter(
    (a) => a.nationalId === targetNationalId
  );

  return {
    data: {
      primaryAppointment: primaryAppointment || allAppointments[0] || null,
      allAppointments,
      patientEhr: patientEhr || null,
    },
  };
}
