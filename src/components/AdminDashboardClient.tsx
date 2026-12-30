"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileHeart,
  FilePlus2,
  Home,
  LayoutDashboard,
  LogOut,
  Pill,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Wallet,
  X,
} from "lucide-react";
import {
  BASE_INSURANCES,
  BASE_INSURANCE_LABELS,
  DEPARTMENTS,
  STATUS_META,
  SUPP_INSURANCES,
  SUPP_INSURANCE_LABELS,
} from "@/lib/constants";
import {
  TODAY_JALALI,
  TOMORROW_JALALI,
  calculateInsuranceBreakdown,
  formatNumber,
  formatToman,
  getDoctorSlotsForDay,
  getJalaliDayInfo,
  isSlotBooked,
  toEnglishDigits,
  toPersianDigits,
} from "@/lib/jalali";
import { notifyClinicSync, subscribeClinicSync } from "@/lib/sync";
import {
  Appointment,
  AppointmentStatus,
  BaseInsuranceId,
  DatabaseSchema,
  Doctor,
  MedicationItem,
  PatientEHR,
  SuppInsuranceId,
} from "@/lib/types";
import { DoctorAvatar, NikDarmanLogo } from "./MedicalIllustrations";

type AdminTabId =
  | "dashboard"
  | "reception"
  | "patients"
  | "doctors"
  | "accounting";

interface AdminDashboardClientProps {
  initialDb: DatabaseSchema;
}

export function AdminDashboardClient({ initialDb }: AdminDashboardClientProps) {
  const router = useRouter();
  const [db, setDb] = useState<DatabaseSchema>(initialDb);
  const [activeTab, setActiveTab] = useState<AdminTabId>("dashboard");
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Tab 2 (Reception) Filters & Modals
  const [recDoctorFilter, setRecDoctorFilter] = useState<string>("all");
  const [recStatusFilter, setRecStatusFilter] = useState<string>("all");
  const [recSearch, setRecSearch] = useState("");
  const [busyAptId, setBusyAptId] = useState<string | null>(null);

  // Prescription & Doctor Note Modal State
  const [rxModalApt, setRxModalApt] = useState<Appointment | null>(null);
  const [rxDiagnosis, setRxDiagnosis] = useState("");
  const [rxNotes, setRxNotes] = useState("");
  const [rxItems, setRxItems] = useState<MedicationItem[]>([]);
  const [rxMarkCompleted, setRxMarkCompleted] = useState(true);
  const [savingRx, setSavingRx] = useState(false);

  // Walk-in Patient Registration Modal State
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [wiDoctorId, setWiDoctorId] = useState(
    initialDb.doctors[0]?.id || "doc-cardio"
  );
  const [wiServiceId, setWiServiceId] = useState(
    initialDb.doctors[0]?.services[0]?.id || ""
  );
  const [wiDate, setWiDate] = useState(TODAY_JALALI);
  const [wiTime, setWiTime] = useState("");
  const [wiName, setWiName] = useState("");
  const [wiNationalId, setWiNationalId] = useState("");
  const [wiPhone, setWiPhone] = useState("");
  const [wiBlood, setWiBlood] = useState("O+");
  const [wiAllergy, setWiAllergy] = useState("");
  const [wiBaseIns, setWiBaseIns] = useState<BaseInsuranceId>("tamin");
  const [wiSuppIns, setWiSuppIns] = useState<SuppInsuranceId>("none");
  const [wiError, setWiError] = useState<string | null>(null);
  const [savingWalkIn, setSavingWalkIn] = useState(false);

  // Tab 3 (Patients EHR) State
  const [patientSearch, setPatientSearch] = useState("");
  const [viewingPatient, setViewingPatient] = useState<PatientEHR | null>(null);
  const [newAllergyInput, setNewAllergyInput] = useState("");

  // Tab 4 (Doctors & Shifts) Draft Edits State
  const [doctorDrafts, setDoctorDrafts] = useState<
    Record<string, { visitFee: string; sharePercent: string }>
  >(() => {
    const map: Record<string, { visitFee: string; sharePercent: string }> = {};
    for (const d of initialDb.doctors) {
      map[d.id] = {
        visitFee: String(d.visitFee),
        sharePercent: String(d.doctorSharePercent),
      };
    }
    return map;
  });
  const [savingDocId, setSavingDocId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const refreshData = useCallback(async (silent = true) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch("/api/clinic", { cache: "no-store" });
      if (!res.ok) return;
      const fresh: DatabaseSchema = await res.json();
      setDb(fresh);
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const unsub = subscribeClinicSync(() => {
      refreshData(true);
    });
    const interval = setInterval(() => {
      refreshData(true);
    }, 4000);
    return () => {
      unsub();
      clearInterval(interval);
    };
  }, [refreshData]);

  // Keep viewingPatient synced if db updates
  useEffect(() => {
    if (!viewingPatient) return;
    const updated = db.patients.find((p) => p.id === viewingPatient.id);
    if (updated) setViewingPatient(updated);
  }, [db.patients, viewingPatient]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  // ==================== FINANCIAL & KPI CALCULATIONS ====================
  const effectiveAppointments = useMemo(
    () =>
      db.appointments.filter(
        (a) => a.status !== "cancelled" && a.status !== "no_show"
      ),
    [db.appointments]
  );

  const todayAppointments = useMemo(
    () => db.appointments.filter((a) => a.date === TODAY_JALALI),
    [db.appointments]
  );

  const waitingRoomCount = useMemo(
    () =>
      db.appointments.filter(
        (a) => a.date === TODAY_JALALI && a.status === "checked_in"
      ).length,
    [db.appointments]
  );

  const inProgressCount = useMemo(
    () =>
      db.appointments.filter(
        (a) => a.date === TODAY_JALALI && a.status === "in_progress"
      ).length,
    [db.appointments]
  );

  const doctorSettlementRows = useMemo(() => {
    return db.doctors.map((doc) => {
      const docApts = effectiveAppointments.filter(
        (a) => a.doctorId === doc.id
      );
      const gross = docApts.reduce((sum, a) => sum + a.grossAmount, 0);
      const doctorShareAmount = Math.round(
        (gross * doc.doctorSharePercent) / 100
      );
      const clinicNetAmount = gross - doctorShareAmount;
      return {
        doctor: doc,
        visitsCount: docApts.length,
        gross,
        sharePercent: doc.doctorSharePercent,
        doctorShareAmount,
        clinicNetAmount,
      };
    });
  }, [db.doctors, effectiveAppointments]);

  const totalClinicGross = useMemo(
    () => doctorSettlementRows.reduce((s, r) => s + r.gross, 0),
    [doctorSettlementRows]
  );

  const totalDoctorsPayout = useMemo(
    () => doctorSettlementRows.reduce((s, r) => s + r.doctorShareAmount, 0),
    [doctorSettlementRows]
  );

  const totalClinicNetProfit = useMemo(
    () => doctorSettlementRows.reduce((s, r) => s + r.clinicNetAmount, 0),
    [doctorSettlementRows]
  );

  const insuranceClaimsSummary = useMemo(() => {
    const baseClaims: {
      id: BaseInsuranceId;
      title: string;
      count: number;
      amount: number;
    }[] = BASE_INSURANCES.filter((b) => b.id !== "none").map((b) => {
      const matched = effectiveAppointments.filter(
        (a) => a.baseInsurance === b.id && a.baseInsuranceShare > 0
      );
      return {
        id: b.id,
        title: b.title,
        count: matched.length,
        amount: matched.reduce((s, a) => s + a.baseInsuranceShare, 0),
      };
    });

    const suppClaims: {
      id: SuppInsuranceId;
      title: string;
      count: number;
      amount: number;
    }[] = SUPP_INSURANCES.filter((s) => s.id !== "none").map((s) => {
      const matched = effectiveAppointments.filter(
        (a) => a.suppInsurance === s.id && a.suppInsuranceShare > 0
      );
      return {
        id: s.id,
        title: s.title,
        count: matched.length,
        amount: matched.reduce((acc, a) => acc + a.suppInsuranceShare, 0),
      };
    });

    const totalReceivable =
      baseClaims.reduce((s, i) => s + i.amount, 0) +
      suppClaims.reduce((s, i) => s + i.amount, 0);

    return { baseClaims, suppClaims, totalReceivable };
  }, [effectiveAppointments]);

  const departmentChartData = useMemo(() => {
    const realDepts = DEPARTMENTS.filter((d) => d.id !== "all");
    const counts = realDepts.map((dept) => {
      const apts = db.appointments.filter((a) => a.departmentId === dept.id);
      const revenue = apts
        .filter((a) => a.status !== "cancelled" && a.status !== "no_show")
        .reduce((s, a) => s + a.grossAmount, 0);
      return {
        id: dept.id,
        title: dept.title,
        count: apts.length,
        revenue,
      };
    });
    const maxCount = Math.max(1, ...counts.map((c) => c.count));
    return counts.map((c) => ({
      ...c,
      widthPercent: Math.max(10, Math.round((c.count / maxCount) * 100)),
    }));
  }, [db.appointments]);

  const dailyRevenueChart = useMemo(() => {
    const todayEffective = effectiveAppointments.filter(
      (a) => a.date === TODAY_JALALI
    );
    const todayGross = todayEffective.reduce((s, a) => s + a.grossAmount, 0);
    const todayNet = todayEffective.reduce((s, a) => {
      const doc = db.doctors.find((d) => d.id === a.doctorId);
      const docPct = doc ? doc.doctorSharePercent : 60;
      return s + Math.round((a.grossAmount * (100 - docPct)) / 100);
    }, 0);

    const points = [
      ...db.historicalDailyRevenue,
      {
        date: TODAY_JALALI,
        label: "۹ دی (امروز)",
        grossRevenue: todayGross,
        netClinicProfit: todayNet,
        appointmentsCount: todayEffective.length,
      },
    ];
    const maxGross = Math.max(1, ...points.map((p) => p.grossRevenue));
    return points.map((p) => ({
      ...p,
      grossHeightPct: Math.max(12, Math.round((p.grossRevenue / maxGross) * 100)),
      netHeightPct: Math.max(8, Math.round((p.netClinicProfit / maxGross) * 100)),
    }));
  }, [db.historicalDailyRevenue, db.doctors, effectiveAppointments]);

  // ==================== RECEPTION ACTIONS ====================
  const filteredReceptionAppointments = useMemo(() => {
    const q = toEnglishDigits(recSearch).trim().toLowerCase();
    return db.appointments.filter((apt) => {
      if (recDoctorFilter !== "all" && apt.doctorId !== recDoctorFilter) {
        return false;
      }
      if (recStatusFilter !== "all" && apt.status !== recStatusFilter) {
        return false;
      }
      if (q) {
        const match =
          apt.patientName.toLowerCase().includes(q) ||
          apt.trackingCode.toLowerCase().includes(q) ||
          apt.nationalId.includes(q) ||
          apt.phone.includes(q) ||
          apt.serviceTitle.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [db.appointments, recDoctorFilter, recStatusFilter, recSearch]);

  const handleQuickStatusChange = async (
    apt: Appointment,
    newStatus: AppointmentStatus
  ) => {
    if (apt.status === newStatus) return;
    setBusyAptId(apt.id);
    try {
      const res = await fetch(`/api/appointments/${apt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        await refreshData(true);
        notifyClinicSync(`status_${newStatus}`);
        showToast(
          `وضعیت نوبت ${apt.trackingCode} (${apt.patientName}) به «${STATUS_META[newStatus].shortLabel}» تغییر یافت و در پورتال بیمار همگام شد.`
        );
      }
    } finally {
      setBusyAptId(null);
    }
  };

  const handleSendReminderSms = async (apt: Appointment) => {
    setBusyAptId(apt.id);
    try {
      const res = await fetch(`/api/appointments/${apt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_sms" }),
      });
      if (res.ok) {
        await refreshData(true);
        showToast(
          `پیامک یادآور نوبت برای «${apt.patientName}» به شماره ${toPersianDigits(
            apt.phone
          )} با موفقیت ارسال شد.`
        );
      }
    } finally {
      setBusyAptId(null);
    }
  };

  const openPrescriptionModal = (apt: Appointment) => {
    const patient = db.patients.find((p) => p.nationalId === apt.nationalId);
    setRxModalApt(apt);
    setRxDiagnosis(apt.visitDiagnosis || patient?.clinicalDiagnosis || "");
    setRxNotes(apt.visitNotes || patient?.doctorNotes || "");
    setRxItems(
      apt.prescriptionItems && apt.prescriptionItems.length > 0
        ? apt.prescriptionItems
        : patient?.prescription?.items && patient.prescription.items.length > 0
        ? patient.prescription.items
        : [
            {
              name: "",
              genericName: "Electronic Rx",
              dosage: "",
              instruction: "",
              count: "",
            },
          ]
    );
    setRxMarkCompleted(true);
  };

  const handleSavePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rxModalApt) return;
    setSavingRx(true);
    try {
      const res = await fetch(`/api/appointments/${rxModalApt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visitDiagnosis: rxDiagnosis,
          visitNotes: rxNotes,
          prescriptionItems: rxItems,
          markCompleted: rxMarkCompleted,
        }),
      });
      if (res.ok) {
        const targetCode = rxModalApt.trackingCode;
        setRxModalApt(null);
        await refreshData(true);
        notifyClinicSync("prescription_updated");
        showToast(
          `شرح حال و نسخه الکترونیک نوبت ${targetCode} ثبت شد و در پرونده بیمار قابل مشاهده است.`
        );
      }
    } finally {
      setSavingRx(false);
    }
  };

  // Walk-in Modal Helpers
  const wiSelectedDoctor = useMemo(
    () => db.doctors.find((d) => d.id === wiDoctorId) ?? db.doctors[0],
    [db.doctors, wiDoctorId]
  );

  useEffect(() => {
    if (!wiSelectedDoctor) return;
    if (!wiSelectedDoctor.services.some((s) => s.id === wiServiceId)) {
      setWiServiceId(wiSelectedDoctor.services[0]?.id || "");
    }
    const dayInfo = getJalaliDayInfo(wiDate);
    if (dayInfo) {
      const openSlots = getDoctorSlotsForDay(wiSelectedDoctor, dayInfo).filter(
        (s) => !isSlotBooked(db.appointments, wiSelectedDoctor.id, wiDate, s)
      );
      if (openSlots.length > 0 && !openSlots.includes(wiTime)) {
        setWiTime(openSlots[0]);
      } else if (openSlots.length === 0) {
        setWiTime("");
      }
    }
  }, [wiSelectedDoctor, wiServiceId, wiDate, wiTime, db.appointments]);

  const wiAvailableSlots = useMemo(() => {
    if (!wiSelectedDoctor) return [];
    const dayInfo = getJalaliDayInfo(wiDate);
    if (!dayInfo) return [];
    return getDoctorSlotsForDay(wiSelectedDoctor, dayInfo).filter(
      (s) => !isSlotBooked(db.appointments, wiSelectedDoctor.id, wiDate, s)
    );
  }, [wiSelectedDoctor, wiDate, db.appointments]);

  const wiTariffCalc = useMemo(() => {
    const srv =
      wiSelectedDoctor?.services.find((s) => s.id === wiServiceId) ??
      wiSelectedDoctor?.services[0];
    return calculateInsuranceBreakdown(
      srv?.price || 500000,
      wiBaseIns,
      wiSuppIns,
      wiSelectedDoctor
    );
  }, [wiSelectedDoctor, wiServiceId, wiBaseIns, wiSuppIns]);

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wiSelectedDoctor) return;
    if (!wiTime) {
      setWiError("برای این روز سانس خالی وجود ندارد؛ روز فردا را انتخاب کنید.");
      return;
    }
    setSavingWalkIn(true);
    setWiError(null);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId: wiSelectedDoctor.id,
          serviceId: wiServiceId,
          visitType: "in_person",
          date: wiDate,
          time: wiTime,
          patientName: wiName,
          nationalId: wiNationalId,
          phone: wiPhone,
          symptoms: "مراجعه حضوری به پذیرش کلینیک (Walk-in)",
          baseInsurance: wiBaseIns,
          suppInsurance: wiSuppIns,
          initialStatus: wiDate === TODAY_JALALI ? "checked_in" : "reserved",
          bloodGroup: wiBlood,
          allergyNote: wiAllergy,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setWiError(json.error || "خطا در ثبت پذیرش حضوری.");
        setSavingWalkIn(false);
        return;
      }
      setWalkInOpen(false);
      setWiName("");
      setWiNationalId("");
      setWiPhone("");
      setWiAllergy("");
      await refreshData(true);
      notifyClinicSync("walk_in_created");
      showToast(
        `پذیرش حضوری بیمار با کد رهگیری ${json.appointment.trackingCode} ثبت شد و به صف انتظار اضافه گردید.`
      );
    } finally {
      setSavingWalkIn(false);
    }
  };

  // ==================== PATIENTS EHR TAB HELPERS ====================
  const filteredPatients = useMemo(() => {
    const q = toEnglishDigits(patientSearch).trim().toLowerCase();
    if (!q) return db.patients;
    return db.patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.nationalId.includes(q) ||
        p.phone.includes(q) ||
        p.allergies.some((a) => a.toLowerCase().includes(q))
    );
  }, [db.patients, patientSearch]);

  const handleAddPatientAllergy = async () => {
    if (!viewingPatient || !newAllergyInput.trim()) return;
    const updatedList = [
      ...viewingPatient.allergies.filter(
        (a) => !a.includes("بدون حساسیت")
      ),
      newAllergyInput.trim(),
    ];
    const res = await fetch(`/api/patients/${viewingPatient.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ allergies: updatedList }),
    });
    if (res.ok) {
      setNewAllergyInput("");
      await refreshData(true);
      notifyClinicSync("patient_allergy_updated");
      showToast("حساسیت دارویی جدید در پرونده الکترونیک بیمار ثبت شد.");
    }
  };

  // ==================== DOCTORS & SHIFTS ACTIONS ====================
  const handleToggleDoctorActive = async (doc: Doctor) => {
    setSavingDocId(doc.id);
    try {
      const res = await fetch(`/api/doctors/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !doc.isActive }),
      });
      if (res.ok) {
        await refreshData(true);
        notifyClinicSync("doctor_status_changed");
        showToast(
          `وضعیت ${doc.name} به «${
            !doc.isActive ? "فعال و آماده پذیرش" : "در مرخصی"
          }» تغییر یافت.`
        );
      }
    } finally {
      setSavingDocId(null);
    }
  };

  const handleSaveDoctorFinancials = async (doc: Doctor) => {
    const draft = doctorDrafts[doc.id];
    if (!draft) return;
    setSavingDocId(doc.id);
    try {
      const res = await fetch(`/api/doctors/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visitFee: toEnglishDigits(draft.visitFee),
          doctorSharePercent: toEnglishDigits(draft.sharePercent),
        }),
      });
      if (res.ok) {
        await refreshData(true);
        notifyClinicSync("doctor_tariff_updated");
        showToast(
          `تعرفه ویزیت و درصد تسویه ${doc.name} با موفقیت بروزرسانی و در محاسبات مالی اعمال شد.`
        );
      }
    } finally {
      setSavingDocId(null);
    }
  };

  // ==================== CSV (UTF-8 BOM) PERSIAN EXCEL EXPORT ====================
  const handleDownloadPersianExcelCsv = () => {
    const rows: string[][] = [
      [
        "گزارش جامع مالی، تسویه پزشکان و مطالبات بیمه - مرکز فوق‌تخصصی نیک‌درمان (دی ۱۴۰۵)",
      ],
      [],
      ["بخش اول: جدول تسویه حساب پزشکان متخصص"],
      [
        "نام پزشک",
        "دپارتمان تخصصی",
        "کد نظام پزشکی",
        "تعداد ویزیت موثر",
        "درآمد ناخالص (تومان)",
        "درصد سهم پزشک",
        "مبلغ سهم پزشک (تومان)",
        "سهم خالص کلینیک (تومان)",
      ],
      ...doctorSettlementRows.map((r) => [
        r.doctor.name,
        r.doctor.departmentTitle,
        r.doctor.medicalCouncilCode,
        String(r.visitsCount),
        String(r.gross),
        `${r.sharePercent}%`,
        String(r.doctorShareAmount),
        String(r.clinicNetAmount),
      ]),
      [
        "جمع کل کلینیک",
        "-",
        "-",
        String(effectiveAppointments.length),
        String(totalClinicGross),
        "-",
        String(totalDoctorsPayout),
        String(totalClinicNetProfit),
      ],
      [],
      ["بخش دوم: مطالبات دریافتنی از بیمه‌های پایه و تکمیلی"],
      ["نام سازمان بیمه‌گر", "نوع بیمه", "تعداد پرونده", "مبلغ مطالبات (تومان)"],
      ...insuranceClaimsSummary.baseClaims.map((b) => [
        b.title,
        "بیمه پایه",
        String(b.count),
        String(b.amount),
      ]),
      ...insuranceClaimsSummary.suppClaims.map((s) => [
        s.title,
        "بیمه تکمیلی",
        String(s.count),
        String(s.amount),
      ]),
      [
        "جمع کل مطالبات بیمه‌ای",
        "-",
        "-",
        String(insuranceClaimsSummary.totalReceivable),
      ],
      [],
      ["بخش سوم: ریز تراکنش‌های نوبت‌ها"],
      [
        "کد رهگیری",
        "تاریخ شمسی",
        "ساعت",
        "نام بیمار",
        "کد ملی",
        "پزشک معالج",
        "خدمت",
        "وضعیت",
        "تعرفه کل (تومان)",
        "سهم بیمه پایه",
        "سهم بیمه تکمیلی",
        "پرداختی بیمار",
      ],
      ...db.appointments.map((a) => [
        a.trackingCode,
        a.dateLabel,
        a.time,
        a.patientName,
        a.nationalId,
        a.doctorName,
        a.serviceTitle,
        STATUS_META[a.status].shortLabel,
        String(a.grossAmount),
        String(a.baseInsuranceShare),
        String(a.suppInsuranceShare),
        String(a.patientPayable),
      ]),
    ];

    const escapeCsvCell = (cell: string) => {
      const cleaned = String(cell ?? "").replace(/"/g, '""');
      return `"${cleaned}"`;
    };

    const csvContent =
      "\uFEFF" + rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nikdarman-accounting-1405.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast("فایل اکسل فارسی حسابداری (CSV با UTF-8 BOM) با موفقیت دانلود شد.");
  };

  const tabs: {
    id: AdminTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }[] = [
    {
      id: "dashboard",
      label: "پیشخوان مدیریتی",
      icon: LayoutDashboard,
    },
    {
      id: "reception",
      label: "تابلوی پذیرش منشی و صف",
      icon: ClipboardList,
      badge: toPersianDigits(todayAppointments.length),
    },
    {
      id: "patients",
      label: "پرونده الکترونیک بیماران",
      icon: FileHeart,
      badge: toPersianDigits(db.patients.length),
    },
    {
      id: "doctors",
      label: "مدیریت پزشکان و شیفت‌ها",
      icon: Stethoscope,
      badge: toPersianDigits(db.doctors.length),
    },
    {
      id: "accounting",
      label: "مالی، تسویه پزشکان و بیمه",
      icon: Wallet,
    },
  ];

  // 5 Touch Status Icons Config for Reception Queue
  const receptionTouchStatuses: {
    status: AppointmentStatus;
    title: string;
    icon: React.ComponentType<{ className?: string }>;
    activeClass: string;
  }[] = [
    {
      status: "reserved",
      title: "رزروشده",
      icon: CalendarClock,
      activeClass: "bg-teal-600 text-white border-teal-700",
    },
    {
      status: "checked_in",
      title: "پذیرش‌شده در مطب",
      icon: UserCheck,
      activeClass: "bg-amber-500 text-white border-amber-600",
    },
    {
      status: "in_progress",
      title: "در حال ویزیت",
      icon: Stethoscope,
      activeClass: "bg-sky-600 text-white border-sky-700",
    },
    {
      status: "completed",
      title: "تکمیل ویزیت",
      icon: CheckCircle2,
      activeClass: "bg-emerald-600 text-white border-emerald-700",
    },
    {
      status: "no_show",
      title: "عدم حضور",
      icon: UserX,
      activeClass: "bg-rose-600 text-white border-rose-700",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* ==================== TOP ADMIN HEADER BAR (NAVY #0F172A) ==================== */}
      <header className="bg-[#0F172A] text-white border-b border-slate-800 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <NikDarmanLogo className="w-9 h-9 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold text-white truncate">
                  داشبورد مدیریت جامع مرکز فوق‌تخصصی نیک‌درمان
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-500/20 border border-teal-400/30 text-[11px] font-bold text-teal-300 whitespace-nowrap">
                  چهارشنبه {toPersianDigits("9")} دی {toPersianDigits("1405")}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                پنل یکپارچه پذیرش منشی، پرونده الکترونیک (EHR) و حسابداری تسویه پزشکان
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => refreshData(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-teal-400 ${
                  refreshing ? "animate-spin" : ""
                }`}
              />
              <span className="hidden md:inline">بروزرسانی</span>
            </button>

            <Link
              href="/patient"
              target="_blank"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-teal-300 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>پورتال بیمار</span>
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5 text-teal-400" />
              <span className="hidden sm:inline">وب‌سایت</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-bold text-rose-200 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>

        {/* 5-Tab Navigation Bar */}
        <div className="bg-slate-900/80 border-t border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1.5 overflow-x-auto py-2">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-[#0D9488] text-white shadow-sm"
                      : "text-slate-300 hover:text-white hover:bg-slate-800"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{t.label}</span>
                  {t.badge && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-slate-800 text-teal-400"
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Live Floating Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-5 right-5 sm:right-auto sm:max-w-md z-50">
          <div className="p-3.5 rounded-2xl bg-[#0F172A] border border-teal-500/50 text-white text-xs sm:text-sm font-bold flex items-center justify-between gap-3 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
              <span className="leading-5">{toast}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== MAIN 5-TAB CONTENT AREA ==================== */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* ============================================================
            TAB 1: EXECUTIVE DASHBOARD (پیشخوان مدیریتی)
           ============================================================ */}
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            {/* 4 Key KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-medical space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">
                    نوبت‌های امروز ({toPersianDigits("9")} دی)
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center">
                    <CalendarClock className="w-5 h-5" />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-[#0F172A]">
                  {toPersianDigits(todayAppointments.length)}{" "}
                  <span className="text-xs font-semibold text-slate-500">
                    نوبت ثبت‌شده
                  </span>
                </div>
                <div className="text-[11px] text-[#0F766E] font-semibold">
                  کل نوبت‌های سامانه: {toPersianDigits(db.appointments.length)} پرونده
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-medical space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">
                    بیماران حاضر در سالن انتظار
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-[#0F172A]">
                  {toPersianDigits(waitingRoomCount)}{" "}
                  <span className="text-xs font-semibold text-slate-500">
                    نفر منتظر ویزیت
                  </span>
                </div>
                <div className="text-[11px] text-sky-700 font-semibold">
                  در حال ویزیت در اتاق پزشک: {toPersianDigits(inProgressCount)} نفر
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-medical space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">
                    درآمد ناخالص کل کلینیک
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                </div>
                <div className="text-xl font-extrabold text-[#0F172A]">
                  {formatToman(totalClinicGross)}
                </div>
                <div className="text-[11px] text-slate-500 font-medium">
                  شامل دریافتی نقدی بیمار + مطالبات بیمه
                </div>
              </div>

              <div className="bg-white rounded-2xl border-2 border-teal-200 p-5 shadow-medical space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F766E]">
                    سود خالص کلینیک (پس از کسر سهم پزشک)
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-[#0D9488] text-white flex items-center justify-center">
                    <Wallet className="w-5 h-5" />
                  </div>
                </div>
                <div className="text-xl font-extrabold text-[#0D9488]">
                  {formatToman(totalClinicNetProfit)}
                </div>
                <div className="text-[11px] text-slate-600 font-medium">
                  سهم پزشکان: {formatToman(totalDoctorsPayout)}
                </div>
              </div>
            </div>

            {/* Charts Row: Appointments by Department & Daily Revenue */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Comparative Appointments by Department Chart */}
              <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-medical space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-[#0D9488]" />
                    <h2 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                      نمودار مقایسه‌ای تعداد نوبت به تفکیک دپارتمان
                    </h2>
                  </div>
                  <span className="text-xs text-slate-500 font-semibold">
                    دی {toPersianDigits(1405)}
                  </span>
                </div>

                <div className="space-y-3.5">
                  {departmentChartData.map((item) => (
                    <div key={item.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#0F172A]">
                          {item.title}
                        </span>
                        <span className="text-slate-600 font-semibold">
                          <strong className="text-[#0F766E]">
                            {toPersianDigits(item.count)} نوبت
                          </strong>{" "}
                          ({formatToman(item.revenue)})
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-l from-[#0D9488] to-teal-400 transition-all duration-500"
                          style={{ width: `${item.widthPercent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Daily Clinic Revenue & Net Profit Chart */}
              <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-medical flex flex-col justify-between space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-[#0D9488]" />
                    <h2 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                      نمودار درآمد روزانه و سهم خالص کلینیک
                    </h2>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#0F172A] inline-block" />
                      درآمد کل
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#0F766E]">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#0D9488] inline-block" />
                      سود خالص کلینیک
                    </span>
                  </div>
                </div>

                {/* Vertical Grouped Bar Chart */}
                <div className="h-52 pt-4 px-2 flex items-end justify-between gap-2 sm:gap-4 border-b border-slate-200">
                  {dailyRevenueChart.map((pt) => {
                    const isToday = pt.date === TODAY_JALALI;
                    return (
                      <div
                        key={pt.date}
                        className="flex-1 flex flex-col items-center h-full justify-end group"
                      >
                        <div className="text-[10px] font-bold text-slate-500 mb-1 whitespace-nowrap">
                          {formatNumber(Math.round(pt.grossRevenue / 1000000))}{" "}
                          م
                        </div>
                        <div className="w-full max-w-[46px] h-36 flex items-end justify-center gap-1">
                          <div
                            title={`درآمد کل: ${formatToman(pt.grossRevenue)}`}
                            className={`w-1/2 rounded-t-md transition-all ${
                              isToday ? "bg-[#0F172A]" : "bg-slate-700/85"
                            }`}
                            style={{ height: `${pt.grossHeightPct}%` }}
                          />
                          <div
                            title={`سود خالص: ${formatToman(pt.netClinicProfit)}`}
                            className="w-1/2 rounded-t-md bg-[#0D9488] transition-all"
                            style={{ height: `${pt.netHeightPct}%` }}
                          />
                        </div>
                        <span
                          className={`text-[11px] mt-2 pb-2 whitespace-nowrap ${
                            isToday
                              ? "font-extrabold text-[#0F766E]"
                              : "font-semibold text-slate-600"
                          }`}
                        >
                          {toPersianDigits(pt.label)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 bg-[#F8FAFC] p-3 rounded-xl border border-slate-200/70">
                  <span>بروزرسانی خودکار بر اساس پذیرش‌های ثبت‌شده امروز</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab("accounting")}
                    className="font-bold text-[#0D9488] hover:underline"
                  >
                    مشاهده ریز تسویه پزشکان
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Live Queue Preview */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-medical space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                  آخرین وضعیت صف پذیرش امروز ({toPersianDigits("9")} دی{" "}
                  {toPersianDigits("1405")})
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab("reception")}
                  className="px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold transition-colors"
                >
                  ورود به تابلوی پذیرش منشی
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#F8FAFC] text-slate-500 border-y border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">کد رهگیری</th>
                      <th className="py-2.5 px-3">بیمار</th>
                      <th className="py-2.5 px-3">پزشک و خدمت</th>
                      <th className="py-2.5 px-3">ساعت</th>
                      <th className="py-2.5 px-3">وضعیت فعلی</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {todayAppointments.slice(0, 5).map((apt) => (
                      <tr key={apt.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-3 font-mono font-bold text-[#0F172A]">
                          {apt.trackingCode}
                        </td>
                        <td className="py-3 px-3 font-bold text-[#0F172A]">
                          {apt.patientName}
                        </td>
                        <td className="py-3 px-3 text-slate-600">
                          {apt.doctorName} ({apt.departmentTitle})
                        </td>
                        <td className="py-3 px-3 font-extrabold text-[#0F766E]">
                          {toPersianDigits(apt.time)}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold ${
                              STATUS_META[apt.status].badgeClass
                            }`}
                          >
                            {STATUS_META[apt.status].shortLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 2: RECEPTIONIST QUEUE & LIVE STATUS SYNC (تابلوی پذیرش منشی)
           ============================================================ */}
        {activeTab === "reception" && (
          <div className="space-y-5">
            {/* Top Controls & Walk-in Registration Button */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-medical space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                    تابلوی پذیرش منشی، مدیریت صف و ثبت نسخه پزشک
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    با یک کلیک روی ۵ آیکون وضعیت هر نوبت، تایم‌لاین بیمار در
                    پورتال بیمار بلافاصله به‌صورت زنده آپدیت می‌شود.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setWalkInOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors self-start lg:self-auto shrink-0"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>ثبت بیمار حضوری جدید (Walk-in)</span>
                </button>
              </div>

              {/* Filters Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3" />
                  <input
                    type="text"
                    value={recSearch}
                    onChange={(e) => setRecSearch(e.target.value)}
                    placeholder="جستجوی نام بیمار، کد رهگیری یا کد ملی..."
                    className="w-full pr-9 pl-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#0D9488] text-xs"
                  />
                </div>

                <select
                  value={recDoctorFilter}
                  onChange={(e) => setRecDoctorFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#0D9488] text-xs font-bold text-slate-700"
                >
                  <option value="all">فیلتر پزشک: همه پزشکان کلینیک</option>
                  {db.doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.departmentTitle})
                    </option>
                  ))}
                </select>

                <select
                  value={recStatusFilter}
                  onChange={(e) => setRecStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#0D9488] text-xs font-bold text-slate-700"
                >
                  <option value="all">فیلتر وضعیت: همه نوبت‌ها</option>
                  <option value="reserved">رزروشده</option>
                  <option value="checked_in">پذیرش‌شده در مطب (سالن انتظار)</option>
                  <option value="in_progress">در حال ویزیت پزشک</option>
                  <option value="completed">تکمیل ویزیت</option>
                  <option value="no_show">عدم حضور</option>
                  <option value="cancelled">لغوشده</option>
                </select>
              </div>
            </div>

            {/* Reception Queue Cards List */}
            <div className="space-y-3">
              {filteredReceptionAppointments.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center text-xs text-slate-500">
                  نوبتی با فیلتر انتخابی یافت نشد.
                </div>
              ) : (
                filteredReceptionAppointments.map((apt) => {
                  const isBusy = busyAptId === apt.id;
                  return (
                    <div
                      key={apt.id}
                      className="bg-white rounded-2xl border border-[#E2E8F0] hover:border-teal-300 shadow-medical p-4 sm:p-5 transition-all"
                    >
                      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                        {/* Patient & Appointment Info */}
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-extrabold bg-[#0F172A] text-teal-400 px-2.5 py-1 rounded-lg">
                              {apt.trackingCode}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold border ${
                                STATUS_META[apt.status].badgeClass
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  STATUS_META[apt.status].dotClass
                                }`}
                              />
                              {STATUS_META[apt.status].shortLabel}
                            </span>
                            <span className="text-xs font-bold text-[#0F766E] bg-[#F0FDFA] px-2.5 py-1 rounded-lg border border-teal-200">
                              {apt.dateLabel} — ساعت {toPersianDigits(apt.time)}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                            <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                              {apt.patientName}
                            </h3>
                            <span className="text-xs text-slate-500">
                              کد ملی: {toPersianDigits(apt.nationalId)}
                            </span>
                            <span className="text-xs text-slate-500">
                              موبایل: {toPersianDigits(apt.phone)}
                            </span>
                          </div>

                          <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <strong className="text-[#0F172A]">
                              {apt.doctorName}
                            </strong>
                            <span>•</span>
                            <span>{apt.serviceTitle}</span>
                            <span>•</span>
                            <span className="text-[#0F766E] font-bold">
                              تعرفه کل: {formatToman(apt.grossAmount)} (سهم بیمار:{" "}
                              {formatToman(apt.patientPayable)})
                            </span>
                          </div>
                        </div>

                        {/* 5 Touch Status Icons + Quick Prescription + SMS Reminder */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0 pt-3 xl:pt-0 border-t xl:border-t-0 border-slate-100">
                          {/* 5 Touch Status Buttons */}
                          <div className="flex items-center gap-1.5 bg-[#F8FAFC] p-1.5 rounded-xl border border-slate-200">
                            {receptionTouchStatuses.map((st) => {
                              const Icon = st.icon;
                              const isCurrent = apt.status === st.status;
                              return (
                                <button
                                  key={st.status}
                                  type="button"
                                  disabled={isBusy}
                                  title={`تغییر وضعیت به: ${st.title}`}
                                  onClick={() =>
                                    handleQuickStatusChange(apt, st.status)
                                  }
                                  className={`flex flex-col items-center justify-center px-2.5 py-1.5 rounded-lg border text-[10px] font-bold transition-all min-w-[54px] ${
                                    isCurrent
                                      ? st.activeClass
                                      : "bg-white text-slate-600 border-slate-200 hover:border-teal-300 hover:text-[#0F172A]"
                                  }`}
                                >
                                  <Icon className="w-4 h-4 mb-0.5" />
                                  <span className="whitespace-nowrap">
                                    {st.title.split(" ")[0]}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Secondary Action Buttons: Doctor Note/Prescription + SMS + View Portal */}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openPrescriptionModal(apt)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold whitespace-nowrap transition-colors"
                            >
                              <FilePlus2 className="w-3.5 h-3.5 text-teal-400" />
                              <span>نسخه و یادداشت پزشک</span>
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSendReminderSms(apt)}
                              title="ارسال پیامک یادآور نوبت به بیمار"
                              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#F0FDFA] hover:bg-teal-100 text-[#0F766E] border border-teal-200 text-xs font-bold whitespace-nowrap transition-colors"
                            >
                              <BellRing className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">پیامک</span>
                              <span className="text-[10px] bg-white px-1 rounded">
                                {toPersianDigits(apt.smsSentCount || 1)}
                              </span>
                            </button>

                            <Link
                              href={`/patient?code=${apt.trackingCode}`}
                              target="_blank"
                              title="مشاهده زنده در پورتال بیمار"
                              className="p-2 rounded-xl border border-[#E2E8F0] hover:border-teal-300 text-slate-600 hover:text-[#0D9488] bg-white"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 3: PATIENTS EHR DIRECTORY (پرونده الکترونیک بیماران)
           ============================================================ */}
        {activeTab === "patients" && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-medical flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                  بانک جامع پرونده الکترونیک سلامت بیماران (EHR)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  جستجو بر اساس نام بیمار، کد ملی، شماره تماس یا حساسیت‌های دارویی
                </p>
              </div>

              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                <input
                  type="text"
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="جستجو در پرونده بیماران..."
                  className="w-full pr-9 pl-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#0D9488] text-xs"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-medical overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#F8FAFC] text-slate-600 border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3.5 px-4 font-bold">نام بیمار</th>
                      <th className="py-3.5 px-4 font-bold">کد ملی و موبایل</th>
                      <th className="py-3.5 px-4 font-bold">گروه خونی</th>
                      <th className="py-3.5 px-4 font-bold">پوشش بیمه‌ای</th>
                      <th className="py-3.5 px-4 font-bold">حساسیت دارویی</th>
                      <th className="py-3.5 px-4 font-bold">سابقه ویزیت</th>
                      <th className="py-3.5 px-4 font-bold">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPatients.map((pat) => {
                      const patApts = db.appointments.filter(
                        (a) => a.nationalId === pat.nationalId
                      );
                      const hasRealAllergy = pat.allergies.some(
                        (a) => !a.includes("بدون حساسیت")
                      );

                      return (
                        <tr key={pat.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4">
                            <div className="font-extrabold text-[#0F172A] text-sm">
                              {pat.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {pat.gender} — {toPersianDigits(pat.age)} ساله
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-800">
                              {toPersianDigits(pat.nationalId)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {toPersianDigits(pat.phone)}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-extrabold">
                              {pat.bloodGroup}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-700">
                              {BASE_INSURANCE_LABELS[pat.baseInsurance]}
                            </div>
                            <div className="text-[11px] text-[#0F766E]">
                              {SUPP_INSURANCE_LABELS[pat.suppInsurance]}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 max-w-[220px]">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-lg border text-[11px] font-bold truncate max-w-full ${
                                hasRealAllergy
                                  ? "bg-amber-50 border-amber-300 text-amber-900"
                                  : "bg-slate-50 border-slate-200 text-slate-500"
                              }`}
                            >
                              {pat.allergies[0]}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#0F766E]">
                            {toPersianDigits(patApts.length)} نوبت
                          </td>
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => setViewingPatient(pat)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold transition-colors whitespace-nowrap"
                            >
                              <FileHeart className="w-3.5 h-3.5" />
                              <span>پرونده کامل</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 4: DOCTORS & SHIFTS MANAGEMENT (مدیریت پزشکان و شیفت‌ها)
           ============================================================ */}
        {activeTab === "doctors" && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-medical">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                مدیریت پزشکان متخصص، وضعیت مرخصی، تعرفه ویزیت و درصد سهم
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                هرگونه تغییر در وضعیت فعال/مرخصی یا تعرفه و درصد پزشک بلافاصله در
                نوبت‌دهی صفحه اصلی و محاسبات مالی کلینیک اعمال می‌گردد.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {db.doctors.map((doc) => {
                const draft = doctorDrafts[doc.id] || {
                  visitFee: String(doc.visitFee),
                  sharePercent: String(doc.doctorSharePercent),
                };
                const shareNum = Math.min(
                  100,
                  Math.max(0, Number(toEnglishDigits(draft.sharePercent)) || 0)
                );
                const clinicShareNum = 100 - shareNum;
                const isSaving = savingDocId === doc.id;

                return (
                  <div
                    key={doc.id}
                    className="bg-white rounded-2xl border border-[#E2E8F0] shadow-medical p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <DoctorAvatar
                          variant={doc.avatarVariant}
                          className="w-14 h-14 shrink-0"
                        />
                        <div>
                          <span className="text-[11px] font-bold text-[#0F766E] bg-[#F0FDFA] px-2 py-0.5 rounded-md border border-teal-200">
                            {doc.departmentTitle}
                          </span>
                          <h3 className="text-base font-extrabold text-[#0F172A] mt-1">
                            {doc.name}
                          </h3>
                          <p className="text-xs text-slate-500">
                            نظام پزشکی: {toPersianDigits(doc.medicalCouncilCode)}{" "}
                            | {doc.scheduleLabel}
                          </p>
                        </div>
                      </div>

                      {/* Quick Toggle Active / On Leave */}
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleToggleDoctorActive(doc)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all shrink-0 ${
                          doc.isActive
                            ? "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                            : "bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100"
                        }`}
                      >
                        {doc.isActive ? "وضعیت: فعال" : "وضعیت: در مرخصی"}
                      </button>
                    </div>

                    {/* Editable Visit Fee & Doctor Share Percentage */}
                    <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            تعرفه پایه ویزیت (تومان)
                          </label>
                          <input
                            type="text"
                            value={toPersianDigits(draft.visitFee)}
                            onChange={(e) =>
                              setDoctorDrafts((prev) => ({
                                ...prev,
                                [doc.id]: {
                                  ...draft,
                                  visitFee: toEnglishDigits(e.target.value).replace(
                                    /[^\d]/g,
                                    ""
                                  ),
                                },
                              }))
                            }
                            className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs font-extrabold text-[#0F172A]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            درصد سهم پزشک از درآمد (٪)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={toEnglishDigits(draft.sharePercent)}
                            onChange={(e) =>
                              setDoctorDrafts((prev) => ({
                                ...prev,
                                [doc.id]: {
                                  ...draft,
                                  sharePercent: e.target.value,
                                },
                              }))
                            }
                            className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs font-extrabold text-[#0F766E]"
                          />
                        </div>
                      </div>

                      {/* Visual Split Indicator Bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-bold">
                          <span className="text-[#0F766E]">
                            سهم پزشک: {toPersianDigits(shareNum)}٪
                          </span>
                          <span className="text-[#0F172A]">
                            سهم خالص کلینیک: {toPersianDigits(clinicShareNum)}٪
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden flex">
                          <div
                            className="h-full bg-[#0D9488]"
                            style={{ width: `${shareNum}%` }}
                          />
                          <div
                            className="h-full bg-[#0F172A]"
                            style={{ width: `${clinicShareNum}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-500">
                          {doc.floorRoom}
                        </span>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveDoctorFinancials(doc)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                        >
                          <Save className="w-3.5 h-3.5 text-teal-400" />
                          <span>ذخیره تغییرات</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 5: ACCOUNTING, DOCTOR SETTLEMENTS & INSURANCE CLAIMS
           ============================================================ */}
        {activeTab === "accounting" && (
          <div className="space-y-6">
            {/* Header & Persian CSV Excel Download */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-medical flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                  امور مالی، تسویه حساب پزشکان و مطالبات بیمه‌های طرف قرارداد
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  محاسبه خودکار و تفکیک‌شده سهم هر پزشک، سود خالص کلینیک و اسناد
                  دریافتنی از بیمه‌های پایه و تکمیلی
                </p>
              </div>

              <button
                type="button"
                onClick={handleDownloadPersianExcelCsv}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors self-start sm:self-auto shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>خروجی اکسل فارسی (CSV با UTF-8 BOM)</span>
              </button>
            </div>

            {/* 4 Financial Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-medical">
                <span className="text-xs text-slate-500 font-bold block">
                  درآمد ناخالص ویزیت و خدمات
                </span>
                <strong className="text-lg font-extrabold text-[#0F172A] mt-1 block">
                  {formatToman(totalClinicGross)}
                </strong>
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-medical">
                <span className="text-xs text-slate-500 font-bold block">
                  جمع کل سهم قابل پرداخت به پزشکان
                </span>
                <strong className="text-lg font-extrabold text-amber-700 mt-1 block">
                  {formatToman(totalDoctorsPayout)}
                </strong>
              </div>

              <div className="bg-[#F0FDFA] rounded-2xl border border-teal-200 p-4 shadow-medical">
                <span className="text-xs text-[#0F766E] font-bold block">
                  سهم و سود خالص کلینیک نیک‌درمان
                </span>
                <strong className="text-lg font-extrabold text-[#0D9488] mt-1 block">
                  {formatToman(totalClinicNetProfit)}
                </strong>
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-medical">
                <span className="text-xs text-slate-500 font-bold block">
                  جمع کل مطالبات دریافتنی از بیمه‌ها
                </span>
                <strong className="text-lg font-extrabold text-sky-700 mt-1 block">
                  {formatToman(insuranceClaimsSummary.totalReceivable)}
                </strong>
              </div>
            </div>

            {/* Doctor Settlements Table */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-medical overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                  جدول تفکیک‌شده تسویه حساب پزشکان متخصص
                </h3>
                <span className="text-xs text-slate-500">
                  بر اساس نوبت‌های موثر (غیرلغوشده)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#F8FAFC] text-slate-600 border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3.5 px-4 font-bold">پزشک متخصص</th>
                      <th className="py-3.5 px-4 font-bold">دپارتمان</th>
                      <th className="py-3.5 px-4 font-bold">تعداد ویزیت</th>
                      <th className="py-3.5 px-4 font-bold">درآمد ناخالص</th>
                      <th className="py-3.5 px-4 font-bold">درصد سهم پزشک</th>
                      <th className="py-3.5 px-4 font-bold">مبلغ سهم پزشک</th>
                      <th className="py-3.5 px-4 font-bold">سهم خالص کلینیک</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {doctorSettlementRows.map((row) => (
                      <tr key={row.doctor.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 font-extrabold text-[#0F172A]">
                          {row.doctor.name}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {row.doctor.departmentTitle}
                        </td>
                        <td className="py-3.5 px-4 font-bold">
                          {toPersianDigits(row.visitsCount)} مورد
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#0F172A]">
                          {formatToman(row.gross)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 font-bold text-slate-700">
                            {toPersianDigits(row.sharePercent)}٪ پزشک /{" "}
                            {toPersianDigits(100 - row.sharePercent)}٪ کلینیک
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-amber-700">
                          {formatToman(row.doctorShareAmount)}
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-[#0F766E]">
                          {formatToman(row.clinicNetAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[#0F172A] text-white font-extrabold">
                    <tr>
                      <td className="py-3.5 px-4" colSpan={2}>
                        جمع کل صورت‌وضعیت مالی کلینیک
                      </td>
                      <td className="py-3.5 px-4">
                        {toPersianDigits(effectiveAppointments.length)} مورد
                      </td>
                      <td className="py-3.5 px-4">
                        {formatToman(totalClinicGross)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-300">میانگین موزون</td>
                      <td className="py-3.5 px-4 text-amber-300">
                        {formatToman(totalDoctorsPayout)}
                      </td>
                      <td className="py-3.5 px-4 text-teal-300">
                        {formatToman(totalClinicNetProfit)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Insurance Claims Breakdown (Base & Supplementary) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Base Insurances Claims */}
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-medical space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#0D9488]" />
                  <h3 className="text-sm font-extrabold text-[#0F172A]">
                    مطالبات دریافتنی از سازمان‌های بیمه پایه
                  </h3>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {insuranceClaimsSummary.baseClaims.map((item) => (
                    <div
                      key={item.id}
                      className="py-3 flex items-center justify-between"
                    >
                      <div>
                        <strong className="text-[#0F172A] block">
                          {item.title}
                        </strong>
                        <span className="text-slate-500 text-[11px]">
                          تعداد نسخ و پذیرش:{" "}
                          {toPersianDigits(item.count)} پرونده الکترونیک
                        </span>
                      </div>
                      <span className="font-extrabold text-[#0F766E]">
                        {formatToman(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Supplementary Insurances Claims */}
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-medical space-y-4">
                <div className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[#0D9488]" />
                  <h3 className="text-sm font-extrabold text-[#0F172A]">
                    مطالبات دریافتنی از شرکت‌های بیمه تکمیلی
                  </h3>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {insuranceClaimsSummary.suppClaims.map((item) => (
                    <div
                      key={item.id}
                      className="py-3 flex items-center justify-between"
                    >
                      <div>
                        <strong className="text-[#0F172A] block">
                          {item.title}
                        </strong>
                        <span className="text-slate-500 text-[11px]">
                          تعداد پرونده ارسالی:{" "}
                          {toPersianDigits(item.count)} پرونده
                        </span>
                      </div>
                      <span className="font-extrabold text-sky-700">
                        {formatToman(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ==================== MODAL 1: QUICK PRESCRIPTION & DOCTOR NOTE ==================== */}
      {rxModalApt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] max-w-2xl w-full overflow-hidden shadow-2xl my-8">
            <div className="bg-[#0F172A] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold">
                  ثبت سریع شرح حال، تشخیص و نسخه الکترونیک پزشک
                </h3>
                <p className="text-xs text-teal-400">
                  بیمار: {rxModalApt.patientName} | کد نوبت:{" "}
                  {rxModalApt.trackingCode} | {rxModalApt.doctorName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRxModalApt(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePrescription} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  تشخیص بالینی پزشک (نمایش فوری در پورتال بیمار) *
                </label>
                <input
                  type="text"
                  required
                  value={rxDiagnosis}
                  onChange={(e) => setRxDiagnosis(e.target.value)}
                  placeholder="مثلاً: کنترل مطلوب فشار خون شریانی؛ ریتم سینوسی نرمال"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#0D9488] text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  یادداشت، شرح معاینه و دستورات مراقبتی پزشک
                </label>
                <textarea
                  rows={2}
                  value={rxNotes}
                  onChange={(e) => setRxNotes(e.target.value)}
                  placeholder="توصیه‌های درمانی، زمان مراجعه بعدی و دستورات دارویی..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#0D9488] text-xs sm:text-sm"
                />
              </div>

              {/* Electronic Prescription Drug Items */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                    <Pill className="w-4 h-4 text-[#0D9488]" />
                    <span>اقلام دارویی نسخه الکترونیک بیمه</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setRxItems((prev) => [
                        ...prev,
                        {
                          name: "",
                          genericName: "Electronic Rx",
                          dosage: "",
                          instruction: "",
                          count: "",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0D9488] hover:text-[#0F766E]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>افزودن دارو</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {rxItems.map((med, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200"
                    >
                      <input
                        type="text"
                        value={med.name}
                        onChange={(e) =>
                          setRxItems((list) =>
                            list.map((it, i) =>
                              i === idx ? { ...it, name: e.target.value } : it
                            )
                          )
                        }
                        placeholder="نام دارو (مثلاً قرص لوزارتان ۵۰)"
                        className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                      <input
                        type="text"
                        value={med.dosage}
                        onChange={(e) =>
                          setRxItems((list) =>
                            list.map((it, i) =>
                              i === idx ? { ...it, dosage: e.target.value } : it
                            )
                          )
                        }
                        placeholder="دوز (۵۰ میلی‌گرم)"
                        className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                      <input
                        type="text"
                        value={med.instruction}
                        onChange={(e) =>
                          setRxItems((list) =>
                            list.map((it, i) =>
                              i === idx
                                ? { ...it, instruction: e.target.value }
                                : it
                            )
                          )
                        }
                        placeholder="دستور مصرف (روزی ۱ عدد)"
                        className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                      <div className="sm:col-span-2 flex items-center gap-1">
                        <input
                          type="text"
                          value={med.count}
                          onChange={(e) =>
                            setRxItems((list) =>
                              list.map((it, i) =>
                                i === idx ? { ...it, count: e.target.value } : it
                              )
                            )
                          }
                          placeholder="تعداد (۳۰)"
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                        {rxItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setRxItems((list) =>
                                list.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-rose-500 hover:text-rose-700 p-1"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rxMarkCompleted}
                  onChange={(e) => setRxMarkCompleted(e.target.checked)}
                  className="w-4 h-4 accent-[#0D9488]"
                />
                <span>
                  تغییر هم‌زمان وضعیت این نوبت به «تکمیل ویزیت» در پورتال بیمار
                </span>
              </label>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setRxModalApt(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={savingRx}
                  className="px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-extrabold"
                >
                  {savingRx
                    ? "در حال ثبت..."
                    : "ثبت نهایی نسخه و همگام‌سازی پرونده"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: WALK-IN PATIENT REGISTRATION ==================== */}
      {walkInOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] max-w-xl w-full overflow-hidden shadow-2xl my-8">
            <div className="bg-[#0F172A] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-teal-400" />
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold">
                    پذیرش سریع بیمار حضوری جدید (Walk-in)
                  </h3>
                  <p className="text-xs text-slate-300">
                    قفل آنی سانس پزشک، تشکیل پرونده الکترونیک و ورود به صف انتظار
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWalkInOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateWalkIn} className="p-6 space-y-4 text-xs">
              {wiError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                  {wiError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    پزشک معالج *
                  </label>
                  <select
                    value={wiDoctorId}
                    onChange={(e) => setWiDoctorId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  >
                    {db.doctors
                      .filter((d) => d.isActive)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.departmentTitle})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    خدمت درمانی *
                  </label>
                  <select
                    value={wiServiceId}
                    onChange={(e) => setWiServiceId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  >
                    {wiSelectedDoctor?.services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({formatToman(s.price)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    روز پذیرش
                  </label>
                  <select
                    value={wiDate}
                    onChange={(e) => setWiDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  >
                    <option value={TODAY_JALALI}>
                      امروز (چهارشنبه ۹ دی ۱۴۰۵)
                    </option>
                    <option value={TOMORROW_JALALI}>
                      فردا (پنج‌شنبه ۱۰ دی ۱۴۰۵)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    سانس آزاد پزشک *
                  </label>
                  <select
                    value={wiTime}
                    onChange={(e) => setWiTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold text-[#0F766E]"
                  >
                    {wiAvailableSlots.length === 0 ? (
                      <option value="">ظرفیت این روز تکمیل است</option>
                    ) : (
                      wiAvailableSlots.map((slot) => (
                        <option key={slot} value={slot}>
                          ساعت {toPersianDigits(slot)} (آزاد)
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    نام و نام خانوادگی بیمار *
                  </label>
                  <input
                    type="text"
                    required
                    value={wiName}
                    onChange={(e) => setWiName(e.target.value)}
                    placeholder="مثلاً: فرهاد شمسایی"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    کد ملی ۱۰ رقمی *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={wiNationalId}
                    onChange={(e) => setWiNationalId(e.target.value)}
                    placeholder={toPersianDigits("0074819203")}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    شماره موبایل ۱۱ رقمی *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    value={wiPhone}
                    onChange={(e) => setWiPhone(e.target.value)}
                    placeholder={toPersianDigits("09125109482")}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    بیمه پایه
                  </label>
                  <select
                    value={wiBaseIns}
                    onChange={(e) =>
                      setWiBaseIns(e.target.value as BaseInsuranceId)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {BASE_INSURANCES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    بیمه تکمیلی
                  </label>
                  <select
                    value={wiSuppIns}
                    onChange={(e) =>
                      setWiSuppIns(e.target.value as SuppInsuranceId)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {SUPP_INSURANCES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    گروه خونی
                  </label>
                  <select
                    value={wiBlood}
                    onChange={(e) => setWiBlood(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map(
                      (bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    حساسیت دارویی (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={wiAllergy}
                    onChange={(e) => setWiAllergy(e.target.value)}
                    placeholder="مثلاً پنی‌سیلین..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F0FDFA] border border-teal-200 flex items-center justify-between">
                <span className="font-bold text-[#0F172A]">
                  مبلغ دریافتی از بیمار در صندوق پذیرش:
                </span>
                <strong className="text-sm font-extrabold text-[#0F766E]">
                  {formatToman(wiTariffCalc.patientPayable)}
                </strong>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setWalkInOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={savingWalkIn}
                  className="px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-extrabold"
                >
                  {savingWalkIn
                    ? "در حال ثبت..."
                    : "ثبت پذیرش حضوری و صدور کد رهگیری"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: COMPLETE PATIENT EHR VIEWER ==================== */}
      {viewingPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] max-w-2xl w-full overflow-hidden shadow-2xl my-8">
            <div className="bg-[#0F172A] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold">
                  پرونده الکترونیک سلامت: {viewingPatient.fullName}
                </h3>
                <p className="text-xs text-teal-400">
                  کد ملی: {toPersianDigits(viewingPatient.nationalId)} | گروه
                  خونی: {viewingPatient.bloodGroup} | تماس:{" "}
                  {toPersianDigits(viewingPatient.phone)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingPatient(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              {/* Allergies + Quick Add */}
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                <div className="font-extrabold text-amber-900 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  <span>حساسیت‌های دارویی ثبت‌شده در پرونده:</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {viewingPatient.allergies.map((al) => (
                    <span
                      key={al}
                      className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-900 font-bold"
                    >
                      {al}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newAllergyInput}
                    onChange={(e) => setNewAllergyInput(e.target.value)}
                    placeholder="ثبت هشدار حساسیت دارویی جدید..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddPatientAllergy}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                  >
                    افزودن هشدار
                  </button>
                </div>
              </div>

              {/* Clinical Diagnosis & Notes */}
              <div className="p-4 rounded-xl bg-[#F0FDFA] border border-teal-200 space-y-1.5">
                <div className="font-extrabold text-[#0F172A]">
                  آخرین تشخیص بالینی و شرح حال:
                </div>
                <p className="text-slate-800 font-semibold leading-6">
                  {viewingPatient.clinicalDiagnosis}
                </p>
                <p className="text-slate-600 leading-6">
                  {viewingPatient.doctorNotes}
                </p>
              </div>

              {/* Electronic Prescription Summary */}
              {viewingPatient.prescription && (
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <strong className="text-[#0F172A]">
                      نسخه الکترونیک دارویی ({viewingPatient.prescription.doctorName})
                    </strong>
                    <span className="font-mono font-bold text-[#0F766E]">
                      {viewingPatient.prescription.trackingCode}
                    </span>
                  </div>
                  <ul className="space-y-1 text-slate-700 list-disc list-inside">
                    {viewingPatient.prescription.items.map((m, i) => (
                      <li key={i}>
                        <strong>{m.name}</strong> — {m.instruction} ({m.count})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Lab Summary */}
              {viewingPatient.labReport && (
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <strong className="text-[#0F172A]">
                      آخرین نتایج آزمایشگاه ({viewingPatient.labReport.testDate})
                    </strong>
                    <span className="font-mono text-slate-500">
                      {viewingPatient.labReport.reportCode}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {viewingPatient.labReport.items.map((it) => (
                      <div
                        key={it.englishCode}
                        className={`p-2 rounded-lg border ${
                          it.status === "normal"
                            ? "bg-white border-slate-200"
                            : "bg-amber-50 border-amber-300"
                        }`}
                      >
                        <span className="text-[11px] text-slate-500 block truncate">
                          {it.parameter}
                        </span>
                        <strong className="text-[#0F172A]">
                          {toPersianDigits(it.value)} {it.unit}
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <Link
                  href={`/patient?code=${viewingPatient.nationalId}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 text-[#0D9488] font-extrabold hover:underline"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>مشاهده نمای کامل پرونده در پورتال بیمار</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setViewingPatient(null)}
                  className="px-4 py-2 rounded-xl bg-[#0F172A] text-white font-bold"
                >
                  بستن پنجره
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
