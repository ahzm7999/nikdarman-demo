export type DepartmentId =
  | "all"
  | "dental"
  | "dermatology"
  | "cardiology"
  | "orthopedics"
  | "ophthalmology"
  | "lab_imaging";

export type RealDepartmentId = Exclude<DepartmentId, "all">;

export type VisitType = "in_person" | "online";

export type BaseInsuranceId = "tamin" | "salamat" | "armed_forces" | "none";

export type SuppInsuranceId = "dana" | "asia" | "iran" | "sos" | "none";

export type AppointmentStatus =
  | "reserved"
  | "checked_in"
  | "in_progress"
  | "completed"
  | "no_show"
  | "cancelled";

export interface MedicalService {
  id: string;
  title: string;
  price: number;
  durationMin: number;
}

export type DoctorAvatarVariant =
  | "male_dental"
  | "female_derm"
  | "male_cardio"
  | "male_ortho"
  | "female_eye"
  | "male_lab";

export interface Doctor {
  id: string;
  name: string;
  title: string;
  departmentId: RealDepartmentId;
  departmentTitle: string;
  medicalCouncilCode: string;
  rating: number;
  reviewsCount: number;
  visitFee: number;
  doctorSharePercent: number;
  isActive: boolean;
  floorRoom: string;
  avatarVariant: DoctorAvatarVariant;
  contractedBaseInsurances: Exclude<BaseInsuranceId, "none">[];
  contractedSuppInsurances: Exclude<SuppInsuranceId, "none">[];
  /**
   * 0 = شنبه, 1 = یکشنبه, 2 = دوشنبه, 3 = سه‌شنبه, 4 = چهارشنبه, 5 = پنج‌شنبه, 6 = جمعه
   */
  availableDaysOfWeek: number[];
  shiftSlots: string[];
  /**
   * Optional override slots per weekday index (0..6) for realistic morning-only vs full-day schedules
   */
  weekdaySlotsOverride?: Record<number, string[]>;
  services: MedicalService[];
  experienceYears: number;
  scheduleLabel: string;
}

export interface MedicationItem {
  name: string;
  genericName: string;
  dosage: string;
  instruction: string;
  count: string;
}

export interface LabResultItem {
  parameter: string;
  englishCode: string;
  value: string;
  unit: string;
  normalRange: string;
  status: "normal" | "attention";
  note?: string;
}

export interface PatientEHR {
  id: string;
  nationalId: string;
  fullName: string;
  phone: string;
  age: number;
  gender: "مرد" | "زن";
  bloodGroup: string;
  baseInsurance: BaseInsuranceId;
  suppInsurance: SuppInsuranceId;
  allergies: string[];
  medicalHistory: string[];
  clinicalDiagnosis: string;
  doctorNotes: string;
  vitalSigns: {
    bp: string;
    hr: string;
    spo2: string;
    temp: string;
  };
  prescription?: {
    trackingCode: string;
    issuedDate: string;
    doctorName: string;
    items: MedicationItem[];
  };
  labReport?: {
    reportCode: string;
    testDate: string;
    labDoctor: string;
    imagingSummary: string;
    items: LabResultItem[];
  };
}

export interface Appointment {
  id: string;
  trackingCode: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  departmentId: RealDepartmentId;
  departmentTitle: string;
  floorRoom: string;
  serviceId: string;
  serviceTitle: string;
  visitType: VisitType;
  /** Format: '1405-10-09' */
  date: string;
  /** Format: 'چهارشنبه ۹ دی ۱۴۰۵' */
  dateLabel: string;
  /** Format: '10:30' */
  time: string;
  patientName: string;
  nationalId: string;
  phone: string;
  symptoms: string;
  baseInsurance: BaseInsuranceId;
  suppInsurance: SuppInsuranceId;
  grossAmount: number;
  baseInsuranceShare: number;
  suppInsuranceShare: number;
  patientPayable: number;
  status: AppointmentStatus;
  paymentRef: string;
  createdAt: string;
  smsSentCount: number;
  lastSmsAt?: string;
  visitDiagnosis?: string;
  visitNotes?: string;
  prescriptionCode?: string;
  prescriptionItems?: MedicationItem[];
}

export interface DailyRevenuePoint {
  date: string;
  label: string;
  grossRevenue: number;
  netClinicProfit: number;
  appointmentsCount: number;
}

export interface DatabaseSchema {
  doctors: Doctor[];
  appointments: Appointment[];
  patients: PatientEHR[];
  nextTrackingNumber: number;
  historicalDailyRevenue: DailyRevenuePoint[];
}
