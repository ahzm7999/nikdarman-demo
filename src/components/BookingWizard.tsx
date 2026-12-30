"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileHeart,
  Lock,
  MapPin,
  MessageSquareText,
  Printer,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Stethoscope,
  User,
  Video,
} from "lucide-react";
import {
  BASE_INSURANCES,
  BASE_INSURANCE_LABELS,
  DEPARTMENTS,
  SUPP_INSURANCES,
  SUPP_INSURANCE_LABELS,
} from "@/lib/constants";
import {
  PERSIAN_WEEKDAYS_SHORT,
  TODAY_JALALI,
  calculateInsuranceBreakdown,
  formatToman,
  getDoctorNextAvailableSlot,
  getDoctorSlotsForDay,
  getJalaliMonthSheet,
  isSlotBooked,
  toEnglishDigits,
  toPersianDigits,
} from "@/lib/jalali";
import { notifyClinicSync, subscribeClinicSync } from "@/lib/sync";
import {
  Appointment,
  BaseInsuranceId,
  DepartmentId,
  Doctor,
  SuppInsuranceId,
  VisitType,
} from "@/lib/types";
import {
  AppointmentBarcode,
  AppointmentQrCode,
  DoctorAvatar,
  NikDarmanLogo,
} from "./MedicalIllustrations";

interface BookingWizardProps {
  initialDoctors: Doctor[];
  initialAppointments: Appointment[];
  preselectedDoctorId?: string;
  preselectedServiceId?: string;
  externalSelectionKey?: number;
}

export function BookingWizard({
  initialDoctors,
  initialAppointments,
  preselectedDoctorId,
  preselectedServiceId,
  externalSelectionKey,
}: BookingWizardProps) {
  const [doctors, setDoctors] = useState<Doctor[]>(initialDoctors);
  const [appointments, setAppointments] =
    useState<Appointment[]>(initialAppointments);

  // Wizard Step (1..4)
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1 State
  const [selectedDept, setSelectedDept] = useState<DepartmentId>("all");
  const firstActiveDoc =
    initialDoctors.find((d) => d.id === preselectedDoctorId && d.isActive) ??
    initialDoctors.find((d) => d.isActive) ??
    initialDoctors[0];

  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(
    firstActiveDoc?.id || "doc-cardio"
  );
  const [visitType, setVisitType] = useState<VisitType>("in_person");
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    preselectedServiceId || firstActiveDoc?.services[0]?.id || ""
  );

  // Step 2 State (Jalali Calendar Month 10 = دی ۱۴۰۵, 11 = بهمن ۱۴۰۵)
  const [activeMonth, setActiveMonth] = useState<10 | 11>(10);
  const [selectedDate, setSelectedDate] = useState<string>(TODAY_JALALI);
  const [selectedTime, setSelectedTime] = useState<string>("");

  // Step 3 State (Patient & Insurance)
  const [patientName, setPatientName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [phone, setPhone] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [baseInsurance, setBaseInsurance] = useState<BaseInsuranceId>("tamin");
  const [suppInsurance, setSuppInsurance] = useState<SuppInsuranceId>("dana");

  // Step 4 State (Payment Sandbox & Official Card)
  const [isPaying, setIsPaying] = useState(false);
  const [bookedAppointment, setBookedAppointment] =
    useState<Appointment | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refreshLiveDb = useCallback(async () => {
    try {
      const res = await fetch("/api/clinic", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.doctors) setDoctors(data.doctors);
      if (data.appointments) setAppointments(data.appointments);
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    refreshLiveDb();
    const unsub = subscribeClinicSync(() => {
      refreshLiveDb();
    });
    return unsub;
  }, [refreshLiveDb]);

  // Apply external pre-selection when user clicks "رزرو آنلاین نوبت" on a doctor card or search result
  useEffect(() => {
    if (!preselectedDoctorId) return;
    const targetDoc = doctors.find((d) => d.id === preselectedDoctorId);
    if (!targetDoc) return;
    setSelectedDept("all");
    setSelectedDoctorId(targetDoc.id);
    const srv =
      targetDoc.services.find((s) => s.id === preselectedServiceId) ??
      targetDoc.services[0];
    if (srv) setSelectedServiceId(srv.id);

    const nextSlot = getDoctorNextAvailableSlot(targetDoc, appointments);
    if (nextSlot.date) {
      setSelectedDate(nextSlot.date);
      setActiveMonth(nextSlot.date.startsWith("1405-11") ? 11 : 10);
      setSelectedTime(nextSlot.time || "");
    }
    setBookedAppointment(null);
    setErrorMessage(null);
    setStep(1);
  }, [preselectedDoctorId, preselectedServiceId, externalSelectionKey, doctors, appointments]);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) ?? doctors[0],
    [doctors, selectedDoctorId]
  );

  const filteredDoctors = useMemo(() => {
    if (selectedDept === "all") return doctors;
    return doctors.filter((d) => d.departmentId === selectedDept);
  }, [doctors, selectedDept]);

  // Keep service synced when doctor changes
  useEffect(() => {
    if (!selectedDoctor) return;
    const exists = selectedDoctor.services.some(
      (s) => s.id === selectedServiceId
    );
    if (!exists && selectedDoctor.services[0]) {
      setSelectedServiceId(selectedDoctor.services[0].id);
    }
  }, [selectedDoctor, selectedServiceId]);

  // Ensure selectedDate has open slots or pick doctor's earliest available date when entering Step 2
  const ensureValidDateForDoctor = useCallback(
    (doc: Doctor) => {
      const nextSlot = getDoctorNextAvailableSlot(doc, appointments);
      if (nextSlot.date) {
        setSelectedDate(nextSlot.date);
        setActiveMonth(nextSlot.date.startsWith("1405-11") ? 11 : 10);
        setSelectedTime(nextSlot.time || "");
      } else {
        setSelectedTime("");
      }
    },
    [appointments]
  );

  const selectedService = useMemo(() => {
    if (!selectedDoctor) return undefined;
    return (
      selectedDoctor.services.find((s) => s.id === selectedServiceId) ??
      selectedDoctor.services[0]
    );
  }, [selectedDoctor, selectedServiceId]);

  const monthSheet = useMemo(
    () => getJalaliMonthSheet(activeMonth),
    [activeMonth]
  );

  const selectedDayObj = useMemo(() => {
    const sheet10 = getJalaliMonthSheet(10);
    const sheet11 = getJalaliMonthSheet(11);
    return [...sheet10.days, ...sheet11.days].find(
      (d) => d.date === selectedDate
    );
  }, [selectedDate]);

  const daySlots = useMemo(() => {
    if (!selectedDoctor || !selectedDayObj) return [];
    return getDoctorSlotsForDay(selectedDoctor, selectedDayObj);
  }, [selectedDoctor, selectedDayObj]);

  // If currently chosen selectedTime becomes booked by someone else, clear it
  useEffect(() => {
    if (
      selectedDoctor &&
      selectedTime &&
      isSlotBooked(appointments, selectedDoctor.id, selectedDate, selectedTime)
    ) {
      setSelectedTime("");
    }
  }, [appointments, selectedDoctor, selectedDate, selectedTime]);

  const insuranceBreakdown = useMemo(() => {
    const gross = selectedService?.price ?? selectedDoctor?.visitFee ?? 500000;
    return calculateInsuranceBreakdown(
      gross,
      baseInsurance,
      suppInsurance,
      selectedDoctor
    );
  }, [selectedService, selectedDoctor, baseInsurance, suppInsurance]);

  const handleSelectDoctor = (doc: Doctor) => {
    if (!doc.isActive) return;
    setSelectedDoctorId(doc.id);
    if (doc.services[0]) {
      setSelectedServiceId(doc.services[0].id);
    }
    ensureValidDateForDoctor(doc);
    setErrorMessage(null);
  };

  const goNextFromStep1 = () => {
    if (!selectedDoctor || !selectedDoctor.isActive) {
      setErrorMessage("لطفاً یک پزشک فعال را جهت رزرو نوبت انتخاب نمایید.");
      return;
    }
    if (!selectedTime) {
      ensureValidDateForDoctor(selectedDoctor);
    }
    setErrorMessage(null);
    setStep(2);
  };

  const goNextFromStep2 = () => {
    if (!selectedDate || !selectedTime) {
      setErrorMessage("لطفاً روز و یکی از سانس‌های آزاد (سبزرنگ) را انتخاب کنید.");
      return;
    }
    setErrorMessage(null);
    setStep(3);
  };

  const goNextFromStep3 = () => {
    const cleanNid = toEnglishDigits(nationalId).trim();
    const cleanPhone = toEnglishDigits(phone).trim();
    if (!patientName.trim() || patientName.trim().length < 3) {
      setErrorMessage("لطفاً نام و نام خانوادگی بیمار را به صورت کامل وارد نمایید.");
      return;
    }
    if (!/^\d{10}$/.test(cleanNid)) {
      setErrorMessage("کد ملی باید دقیقاً ۱۰ رقم عددی باشد.");
      return;
    }
    if (!/^09\d{9}$/.test(cleanPhone)) {
      setErrorMessage("شماره موبایل باید ۱۱ رقم بوده و با ۰۹ شروع شود.");
      return;
    }
    setErrorMessage(null);
    setStep(4);
  };

  const fillQuickTestPatient = () => {
    setPatientName("کیانوش بهبهانی");
    setNationalId(toPersianDigits("0069412853"));
    setPhone(toPersianDigits("09123984120"));
    setSymptoms("مراجعه جهت چکاپ تخصصی و بررسی مدارک پزشکی قبلی");
    setErrorMessage(null);
  };

  const handleConfirmPaymentAndBook = async () => {
    if (!selectedDoctor || !selectedService) return;
    setIsPaying(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId: selectedDoctor.id,
          serviceId: selectedService.id,
          visitType,
          date: selectedDate,
          time: selectedTime,
          patientName: patientName.trim(),
          nationalId: toEnglishDigits(nationalId).trim(),
          phone: toEnglishDigits(phone).trim(),
          symptoms:
            symptoms.trim() ||
            `مراجعه جهت ${selectedService.title}`,
          baseInsurance,
          suppInsurance,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "خطا در ثبت نهایی نوبت.");
        if (res.status === 409) {
          await refreshLiveDb();
          setStep(2);
        }
        setIsPaying(false);
        return;
      }

      setBookedAppointment(data.appointment);
      await refreshLiveDb();
      notifyClinicSync("new_appointment");
    } catch {
      setErrorMessage("خطا در ارتباط با سرور کلینیک. لطفاً مجدداً تلاش کنید.");
    } finally {
      setIsPaying(false);
    }
  };

  const handleResetWizard = () => {
    setBookedAppointment(null);
    setSelectedTime("");
    setPatientName("");
    setNationalId("");
    setPhone("");
    setSymptoms("");
    setErrorMessage(null);
    setStep(1);
    refreshLiveDb();
  };

  const stepsHeader = [
    { num: 1, title: "پزشک و خدمت درمانی" },
    { num: 2, title: "تقویم شمسی و سانس" },
    { num: 3, title: "اطلاعات بیمار و بیمه" },
    { num: 4, title: "پرداخت و کارت نوبت" },
  ] as const;

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-medical overflow-hidden">
      {/* Top Stepper Bar */}
      <div className="bg-[#0F172A] text-white px-4 sm:px-8 py-5 no-print">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-teal-400 text-xs font-bold mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>موتور هوشمند نوبت‌دهی آنلاین در ۴ گام</span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white">
              رزرو آنی نوبت ویزیت و خدمات فوق‌تخصصی نیک‌درمان
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300 bg-slate-800/90 px-3 py-1.5 rounded-xl border border-slate-700 self-start md:self-auto">
            <Lock className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            <span>قفل آنی سانس در دیتابیس مرکزی کلینیک</span>
          </div>
        </div>

        {/* 4 Steps Indicator */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5">
          {stepsHeader.map((s) => {
            const isCurrent = step === s.num;
            const isDone =
              step > s.num || (s.num === 4 && bookedAppointment !== null);
            return (
              <button
                key={s.num}
                type="button"
                disabled={bookedAppointment !== null}
                onClick={() => {
                  if (s.num < step && !bookedAppointment) {
                    setErrorMessage(null);
                    setStep(s.num);
                  }
                }}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-right transition-all ${
                  isCurrent
                    ? "bg-[#0D9488] border-teal-400 text-white shadow-sm"
                    : isDone
                    ? "bg-slate-800/90 border-teal-500/50 text-teal-300 hover:bg-slate-800"
                    : "bg-slate-800/40 border-slate-700/80 text-slate-400"
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                    isCurrent
                      ? "bg-white text-[#0F172A]"
                      : isDone
                      ? "bg-teal-500/20 text-teal-300 border border-teal-400/40"
                      : "bg-slate-700 text-slate-300"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    toPersianDigits(s.num)
                  )}
                </span>
                <span className="text-xs font-bold truncate">{s.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="mx-4 sm:mx-8 mt-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-center gap-2.5 no-print">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ==================== STEP 1: DOCTOR, VISIT TYPE & SERVICE ==================== */}
      {step === 1 && (
        <div className="p-4 sm:p-8 space-y-7">
          {/* 1A: Department Filter */}
          <div>
            <label className="block text-sm font-bold text-[#0F172A] mb-3">
              ۱. انتخاب دپارتمان تخصصی:
            </label>
            <div className="flex flex-wrap gap-2">
              {DEPARTMENTS.map((dept) => {
                const active = selectedDept === dept.id;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => setSelectedDept(dept.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all whitespace-nowrap ${
                      active
                        ? "bg-[#0D9488] text-white border-[#0D9488] shadow-sm"
                        : "bg-[#F8FAFC] text-slate-700 border-[#E2E8F0] hover:border-teal-300"
                    }`}
                  >
                    {dept.title}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1B: Doctor Selection */}
          <div>
            <label className="block text-sm font-bold text-[#0F172A] mb-3">
              ۲. انتخاب پزشک فوق‌تخصص / متخصص:
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredDoctors.map((doc) => {
                const isSelected = selectedDoctor?.id === doc.id;
                const nextSlot = getDoctorNextAvailableSlot(doc, appointments);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    disabled={!doc.isActive}
                    onClick={() => handleSelectDoctor(doc)}
                    className={`text-right p-4 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                      !doc.isActive
                        ? "bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed"
                        : isSelected
                        ? "bg-[#F0FDFA] border-[#0D9488] ring-2 ring-[#0D9488]/20"
                        : "bg-white border-[#E2E8F0] hover:border-teal-300"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <DoctorAvatar
                        variant={doc.avatarVariant}
                        className="w-14 h-14 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="text-sm font-extrabold text-[#0F172A] truncate">
                            {doc.name}
                          </h3>
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-200 shrink-0">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                            {toPersianDigits(doc.rating.toFixed(1))}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">
                          {doc.title}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          نظام پزشکی: {toPersianDigits(doc.medicalCouncilCode)}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-200/70 flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0F766E]">
                        {formatToman(doc.visitFee)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                          !doc.isActive
                            ? "bg-rose-50 text-rose-700"
                            : nextSlot.hasTodaySlot
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {nextSlot.badgeText}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1C: Visit Type & Medical Service */}
          {selectedDoctor && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 border-t border-slate-100">
              {/* Visit Type */}
              <div className="lg:col-span-5">
                <label className="block text-sm font-bold text-[#0F172A] mb-3">
                  ۳. نوع ویزیت و پذیرش:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setVisitType("in_person")}
                    className={`p-3.5 rounded-xl border text-right transition-all flex items-start gap-2.5 ${
                      visitType === "in_person"
                        ? "bg-[#F0FDFA] border-[#0D9488] ring-1 ring-[#0D9488]"
                        : "bg-white border-[#E2E8F0] hover:border-teal-300"
                    }`}
                  >
                    <Building2 className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-extrabold text-[#0F172A]">
                        ویزیت حضوری در کلینیک
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {selectedDoctor.floorRoom}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVisitType("online")}
                    className={`p-3.5 rounded-xl border text-right transition-all flex items-start gap-2.5 ${
                      visitType === "online"
                        ? "bg-[#F0FDFA] border-[#0D9488] ring-1 ring-[#0D9488]"
                        : "bg-white border-[#E2E8F0] hover:border-teal-300"
                    }`}
                  >
                    <Video className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-extrabold text-[#0F172A]">
                        مشاوره آنلاین تصویری / تلفنی
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        تماس امن ویدیویی و صدور نسخه الکترونیک
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Service Selection */}
              <div className="lg:col-span-7">
                <label className="block text-sm font-bold text-[#0F172A] mb-3">
                  ۴. انتخاب خدمت درمانی / تشخیصی ({selectedDoctor.name}):
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {selectedDoctor.services.map((srv) => {
                    const active = selectedService?.id === srv.id;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => setSelectedServiceId(srv.id)}
                        className={`p-3 rounded-xl border text-right transition-all flex flex-col justify-between gap-1.5 ${
                          active
                            ? "bg-[#F0FDFA] border-[#0D9488] ring-1 ring-[#0D9488]"
                            : "bg-[#F8FAFC] border-[#E2E8F0] hover:bg-white hover:border-teal-300"
                        }`}
                      >
                        <div className="text-xs font-bold text-[#0F172A] leading-5">
                          {srv.title}
                        </div>
                        <div className="flex items-center justify-between text-[11px] pt-1">
                          <span className="text-slate-500">
                            زمان تقریبی: {toPersianDigits(srv.durationMin)} دقیقه
                          </span>
                          <span className="font-extrabold text-[#0F766E]">
                            {formatToman(srv.price)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Step 1 Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <div className="text-xs text-slate-500">
              پزشک انتخابی:{" "}
              <strong className="text-[#0F172A]">
                {selectedDoctor?.name}
              </strong>{" "}
              —{" "}
              <span className="text-[#0F766E] font-bold">
                {formatToman(selectedService?.price || 0)}
              </span>
            </div>
            <button
              type="button"
              onClick={goNextFromStep1}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold shadow-sm transition-colors"
            >
              <span>ادامه و انتخاب تاریخ شمسی</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 2: REAL JALALI CALENDAR & LIVE SLOTS ==================== */}
      {step === 2 && selectedDoctor && (
        <div className="p-4 sm:p-8 space-y-6">
          {/* Selected Doctor Banner */}
          <div className="p-3.5 rounded-xl bg-[#F0FDFA] border border-teal-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <DoctorAvatar
                variant={selectedDoctor.avatarVariant}
                className="w-11 h-11 shrink-0"
              />
              <div>
                <div className="text-sm font-extrabold text-[#0F172A]">
                  {selectedDoctor.name} —{" "}
                  <span className="text-[#0F766E] font-bold">
                    {selectedService?.title}
                  </span>
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {visitType === "in_person"
                    ? `ویزیت حضوری (${selectedDoctor.floorRoom})`
                    : "مشاوره آنلاین ویدیویی / تلفنی"}{" "}
                  | تعرفه پایه: {formatToman(selectedService?.price || 0)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => refreshLiveDb()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-teal-200 text-xs font-semibold text-[#0F766E] hover:bg-teal-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>بروزرسانی زنده ظرفیت</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Jalali Calendar Grid (دی و بهمن ۱۴۰۵) */}
            <div className="lg:col-span-7 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0D9488]" />
                  <h3 className="text-sm font-extrabold text-[#0F172A]">
                    تقویم شمسی نوبت‌دهی ({monthSheet.title})
                  </h3>
                </div>

                {/* Month Switcher: دی ۱۴۰۵ / بهمن ۱۴۰۵ */}
                <div className="inline-flex rounded-xl bg-white p-1 border border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => setActiveMonth(10)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                      activeMonth === 10
                        ? "bg-[#0D9488] text-white"
                        : "text-slate-600 hover:text-[#0F172A]"
                    }`}
                  >
                    دی {toPersianDigits(1405)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMonth(11)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                      activeMonth === 11
                        ? "bg-[#0D9488] text-white"
                        : "text-slate-600 hover:text-[#0F172A]"
                    }`}
                  >
                    بهمن {toPersianDigits(1405)}
                  </button>
                </div>
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-1.5 mb-2 text-center">
                {PERSIAN_WEEKDAYS_SHORT.map((wd, i) => (
                  <div
                    key={wd}
                    className={`text-xs font-bold py-1.5 rounded-lg ${
                      i === 6
                        ? "text-rose-600 bg-rose-50/70"
                        : "text-slate-600 bg-slate-200/50"
                    }`}
                  >
                    {wd}
                  </div>
                ))}
              </div>

              {/* Calendar Days Cells */}
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: monthSheet.startWeekdayIndex }).map(
                  (_, idx) => (
                    <div key={`empty-${idx}`} className="h-14" />
                  )
                )}

                {monthSheet.days.map((day) => {
                  const slots = getDoctorSlotsForDay(selectedDoctor, day);
                  const openCount = slots.filter(
                    (s) =>
                      !isSlotBooked(appointments, selectedDoctor.id, day.date, s)
                  ).length;
                  const isDisabled =
                    day.isPast || day.isFriday || slots.length === 0;
                  const isSelected = selectedDate === day.date;

                  return (
                    <button
                      key={day.date}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        setSelectedDate(day.date);
                        setSelectedTime("");
                        setErrorMessage(null);
                      }}
                      className={`h-14 rounded-xl border flex flex-col items-center justify-center relative transition-all ${
                        isSelected
                          ? "bg-[#0D9488] text-white border-[#0F766E] shadow-sm ring-2 ring-[#0D9488]/25"
                          : isDisabled
                          ? "bg-slate-100/70 text-slate-400 border-slate-200/60 cursor-not-allowed"
                          : openCount > 0
                          ? "bg-white text-[#0F172A] border-[#E2E8F0] hover:border-[#0D9488] hover:bg-[#F0FDFA]"
                          : "bg-slate-100 text-slate-400 border-slate-200"
                      }`}
                    >
                      {day.isToday && (
                        <span
                          className={`text-[9px] font-extrabold px-1 rounded ${
                            isSelected
                              ? "bg-white/20 text-white"
                              : "bg-teal-100 text-[#0F766E]"
                          }`}
                        >
                          امروز
                        </span>
                      )}
                      <span className="text-sm font-extrabold leading-tight">
                        {toPersianDigits(day.day)}
                      </span>
                      {!day.isPast && !day.isFriday && (
                        <span
                          className={`text-[9px] font-semibold ${
                            isSelected
                              ? "text-teal-50"
                              : openCount > 0
                              ? "text-emerald-600"
                              : "text-slate-400"
                          }`}
                        >
                          {openCount > 0
                            ? `${toPersianDigits(openCount)} نوبت`
                            : "تکمیل"}
                        </span>
                      )}
                      {day.isFriday && (
                        <span className="text-[9px] text-rose-400">تعطیل</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time Slots Picker with Explicit 3-Color Legend */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#0D9488]" />
                    <h3 className="text-sm font-extrabold text-[#0F172A]">
                      سانس‌های زمانی
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-[#0F766E] bg-[#F0FDFA] px-2.5 py-1 rounded-lg border border-teal-200">
                    {selectedDayObj?.fullLabel}
                  </span>
                </div>

                {/* Color Legend: سبز = آزاد | خاکستری = رزروشده | فیروزه‌ای = انتخاب‌شده */}
                <div className="flex flex-wrap items-center gap-3 my-3.5 text-[11px] font-semibold text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200/70">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-400 inline-block" />
                    <span>سبز: آزاد</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-slate-200 border border-slate-300 inline-block" />
                    <span>خاکستری: رزروشده (قفل)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-[#0D9488] inline-block" />
                    <span>فیروزه‌ای: انتخاب‌شده</span>
                  </span>
                </div>

                {daySlots.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <p className="text-sm font-bold text-slate-600">
                      در این روز سانس فعالی برای این پزشک وجود ندارد.
                    </p>
                    <p className="text-xs text-slate-500">
                      لطفاً روز دیگری (مثلاً فردا ۱۰ دی ۱۴۰۵) را از تقویم انتخاب
                      نمایید.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-2">
                    {daySlots.map((slot) => {
                      const booked = isSlotBooked(
                        appointments,
                        selectedDoctor.id,
                        selectedDate,
                        slot
                      );
                      const chosen = selectedTime === slot && !booked;

                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={booked}
                          onClick={() => {
                            setSelectedTime(slot);
                            setErrorMessage(null);
                          }}
                          className={`py-3 px-3 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-0.5 ${
                            booked
                              ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                              : chosen
                              ? "bg-[#0D9488] text-white border-[#0F766E] shadow-sm ring-2 ring-[#0D9488]/30"
                              : "bg-emerald-50/90 text-emerald-900 border-emerald-300 hover:bg-emerald-100"
                          }`}
                        >
                          <span
                            className={`text-sm font-extrabold ${
                              booked ? "line-through" : ""
                            }`}
                          >
                            {toPersianDigits(slot)}
                          </span>
                          <span
                            className={`text-[10px] font-bold ${
                              booked
                                ? "text-slate-400"
                                : chosen
                                ? "text-teal-50"
                                : "text-emerald-700"
                            }`}
                          >
                            {booked
                              ? "رزروشده"
                              : chosen
                              ? "انتخاب‌شده"
                              : "آزاد"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {selectedTime && (
                <div className="mt-5 p-3 rounded-xl bg-[#F0FDFA] border border-teal-200 text-xs text-[#0F766E] font-bold flex items-center justify-between">
                  <span>زمان انتخاب‌شده شما:</span>
                  <span>
                    {selectedDayObj?.shortLabel} ساعت{" "}
                    {toPersianDigits(selectedTime)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Step 2 Navigation */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setStep(1);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-bold"
            >
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت به انتخاب پزشک</span>
            </button>

            <button
              type="button"
              onClick={goNextFromStep2}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
            >
              <span>تایید زمان و تکمیل مشخصات بیمه</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 3: PATIENT INFO & LIVE INSURANCE CALCULATOR ==================== */}
      {step === 3 && selectedDoctor && (
        <div className="p-4 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
            {/* Patient Form + Insurance Selectors */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#0F172A] flex items-center gap-2">
                  <User className="w-4 h-4 text-[#0D9488]" />
                  <span>مشخصات هویتی بیمار و پوشش بیمه</span>
                </h3>
                <button
                  type="button"
                  onClick={fillQuickTestPatient}
                  className="text-xs font-bold text-[#0D9488] hover:text-[#0F766E] bg-[#F0FDFA] px-3 py-1.5 rounded-lg border border-teal-200"
                >
                  پر کردن سریع نمونه تست
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    نام و نام خانوادگی بیمار (مطابق کارت ملی) *
                  </label>
                  <input
                    type="text"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="مثلاً: کیانوش بهبهانی"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    کد ملی ۱۰ رقمی (جهت استعلام نسخه الکترونیک) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    placeholder={toPersianDigits("0069412853")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488] text-sm dir-ltr text-right"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    شماره موبایل (جهت ارسال پیامک کد رهگیری) *
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    maxLength={11}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={toPersianDigits("09123984120")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488] text-sm text-right"
                  />
                </div>

                {/* Base Insurance */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    بیمه پایه درمان
                  </label>
                  <select
                    value={baseInsurance}
                    onChange={(e) =>
                      setBaseInsurance(e.target.value as BaseInsuranceId)
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488] text-sm font-medium"
                  >
                    {BASE_INSURANCES.map((ins) => (
                      <option key={ins.id} value={ins.id}>
                        {ins.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Supplementary Insurance */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    بیمه تکمیلی درمان
                  </label>
                  <select
                    value={suppInsurance}
                    onChange={(e) =>
                      setSuppInsurance(e.target.value as SuppInsuranceId)
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488] text-sm font-medium"
                  >
                    {SUPP_INSURANCES.map((ins) => (
                      <option key={ins.id} value={ins.id}>
                        {ins.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    شرح کوتاه علائم یا علت مراجعه (اختیاری - ثبت در پرونده پزشک)
                  </label>
                  <textarea
                    rows={2}
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    placeholder="توضیح کوتاه علائم، داروهای مصرفی یا علت مراجعه..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488] text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Instant Insurance & Patient Payable Calculator Box */}
            <div className="lg:col-span-5">
              <div className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-5 space-y-4 sticky top-20">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#0D9488]" />
                    <h4 className="text-sm font-extrabold text-[#0F172A]">
                      محاسبه‌گر آنی سهم بیمه و بیمار
                    </h4>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-teal-100 text-[#0F766E]">
                    استعلام آنلاین
                  </span>
                </div>

                <div className="space-y-2 text-xs text-slate-600 bg-white p-3.5 rounded-xl border border-slate-200/80">
                  <div className="flex justify-between">
                    <span>پزشک معالج:</span>
                    <strong className="text-[#0F172A]">
                      {selectedDoctor.name}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>خدمت انتخابی:</span>
                    <strong className="text-[#0F172A] truncate max-w-[200px]">
                      {selectedService?.title}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>زمان نوبت:</span>
                    <strong className="text-[#0F766E]">
                      {selectedDayObj?.fullLabel} — ساعت{" "}
                      {toPersianDigits(selectedTime)}
                    </strong>
                  </div>
                </div>

                {/* Itemized Financial Breakdown */}
                <div className="space-y-3 text-xs pt-1">
                  <div className="flex items-center justify-between text-slate-700">
                    <span>تعرفه مصوب آزاد خدمت:</span>
                    <span className="font-bold text-[#0F172A]">
                      {formatToman(insuranceBreakdown.grossAmount)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-emerald-700">
                    <span>
                      کسر سهم بیمه پایه ({BASE_INSURANCE_LABELS[baseInsurance]}
                      {baseInsurance !== "none" &&
                        !insuranceBreakdown.baseContracted &&
                        " - غیرطرف قرارداد"}
                      ):
                    </span>
                    <span className="font-bold">
                      {insuranceBreakdown.baseInsuranceShare > 0
                        ? `− ${formatToman(insuranceBreakdown.baseInsuranceShare)}`
                        : `${toPersianDigits(0)} تومان`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-teal-700">
                    <span>
                      کسر سهم بیمه تکمیلی (
                      {SUPP_INSURANCE_LABELS[suppInsurance]}
                      {suppInsurance !== "none" &&
                        !insuranceBreakdown.suppContracted &&
                        " - غیرطرف قرارداد"}
                      ):
                    </span>
                    <span className="font-bold">
                      {insuranceBreakdown.suppInsuranceShare > 0
                        ? `− ${formatToman(insuranceBreakdown.suppInsuranceShare)}`
                        : `${toPersianDigits(0)} تومان`}
                    </span>
                  </div>

                  <div className="pt-3 border-t-2 border-dashed border-slate-200 flex items-center justify-between">
                    <span className="text-sm font-extrabold text-[#0F172A]">
                      مبلغ نهایی قابل پرداخت بیمار:
                    </span>
                    <span className="text-base font-extrabold text-[#0D9488] bg-[#F0FDFA] px-3 py-1 rounded-xl border border-teal-200">
                      {formatToman(insuranceBreakdown.patientPayable)}
                    </span>
                  </div>
                </div>

                {(baseInsurance !== "none" &&
                  !insuranceBreakdown.baseContracted) ||
                (suppInsurance !== "none" &&
                  !insuranceBreakdown.suppContracted) ? (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 p-2.5 rounded-xl leading-5">
                    توجه: پزشک انتخابی با یکی از بیمه‌های انتخاب‌شده قرارداد
                    مستقیم آنلاین ندارد؛ فاکتور رسمی ممهور جهت دریافت هزینه از
                    بیمه صادر می‌گردد.
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500 leading-5">
                    سهم بیمه به‌صورت مستقیم از طریق سامانه الکترونیک مرکز
                    نیک‌درمان از بیمه طرف قرارداد مطالبه می‌گردد و شما تنها سهم
                    بیمار را پرداخت می‌کنید.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Step 3 Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setStep(2);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-bold"
            >
              <ArrowRight className="w-4 h-4" />
              <span>تغییر تاریخ و سانس</span>
            </button>

            <button
              type="button"
              onClick={goNextFromStep3}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
            >
              <span>انتقال به درگاه پرداخت آنلاین</span>
              <CreditCard className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 4: SANDBOX PAYMENT & OFFICIAL APPOINTMENT PASS ==================== */}
      {step === 4 && (
        <div className="p-4 sm:p-8">
          {!bookedAppointment ? (
            /* 4A: Sandbox Shaparak Payment Simulator */
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-teal-200 flex items-center justify-center text-[#0D9488]">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-[#0F172A]">
                        شبیه‌ساز درگاه پرداخت اینترنتی شاپرک (Sandbox)
                      </h3>
                      <p className="text-xs text-slate-500">
                        پذیرنده: مرکز فوق‌تخصصی و بیمارستان خصوصی نیک‌درمان
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg">
                    محیط امن آزمایشی
                  </span>
                </div>

                {/* Summary Table */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white p-4 rounded-xl border border-slate-200">
                  <div className="flex justify-between sm:block">
                    <span className="text-slate-500 block">نام بیمار:</span>
                    <strong className="text-[#0F172A] text-sm">
                      {patientName}
                    </strong>
                  </div>
                  <div className="flex justify-between sm:block">
                    <span className="text-slate-500 block">کد ملی و موبایل:</span>
                    <strong className="text-[#0F172A]">
                      {toPersianDigits(nationalId)} | {toPersianDigits(phone)}
                    </strong>
                  </div>
                  <div className="flex justify-between sm:block">
                    <span className="text-slate-500 block">پزشک و خدمت:</span>
                    <strong className="text-[#0F172A]">
                      {selectedDoctor?.name} ({selectedService?.title})
                    </strong>
                  </div>
                  <div className="flex justify-between sm:block">
                    <span className="text-slate-500 block">تاریخ و ساعت نوبت:</span>
                    <strong className="text-[#0F766E]">
                      {selectedDayObj?.fullLabel} — ساعت{" "}
                      {toPersianDigits(selectedTime)}
                    </strong>
                  </div>
                </div>

                {/* Simulated Card Inputs (Pre-filled Sandbox) */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>کارت بانکی آزمایشی شاپرک (تکمیل خودکار دمو)</span>
                    <span className="text-[#0D9488] font-bold">SSL 256-Bit</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="sm:col-span-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-700 text-center tracking-widest">
                      {toPersianDigits("6037 - 9975 - 4412 - 8901")}
                    </div>
                    <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 text-center font-bold">
                      رمز پویا: {toPersianDigits("849201")}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 rounded-xl bg-[#0F172A] text-white">
                  <span className="text-sm font-bold">
                    مبلغ نهایی قابل پرداخت (پس از کسر بیمه):
                  </span>
                  <span className="text-lg font-extrabold text-teal-400">
                    {formatToman(insuranceBreakdown.patientPayable)}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isPaying}
                    onClick={() => setStep(3)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-white text-xs font-bold"
                  >
                    <ArrowRight className="w-4 h-4" />
                    <span>ویرایش مشخصات بیمار</span>
                  </button>

                  <button
                    type="button"
                    disabled={isPaying}
                    onClick={handleConfirmPaymentAndBook}
                    className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white text-sm font-extrabold shadow-sm transition-all"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isPaying
                        ? "در حال ثبت در دیتابیس و قفل سانس..."
                        : "پرداخت موفق آزمایشی و صدور کارت رسمی نوبت"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* 4B: OFFICIAL ISSUED APPOINTMENT CARD + SMS NOTIFICATION + PRINT */
            <div className="max-w-3xl mx-auto space-y-6">
              {/* Success Banner (hidden in print) */}
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                  <div>
                    <h4 className="text-sm font-extrabold text-emerald-950">
                      نوبت شما با موفقیت ثبت شد و سانس زمانی در دیتابیس قفل گردید!
                    </h4>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      کد رهگیری اختصاصی:{" "}
                      <strong className="font-mono">
                        {bookedAppointment.trackingCode}
                      </strong>{" "}
                      — هم‌اکنون در پنل پذیرش منشی و پورتال بیمار قابل مشاهده است.
                    </p>
                  </div>
                </div>
              </div>

              {/* Official Printable Appointment Card */}
              <div className="print-sheet bg-white rounded-2xl border-2 border-[#0D9488] shadow-medical overflow-hidden">
                {/* Card Header */}
                <div className="bg-[#0F172A] text-white px-6 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <NikDarmanLogo className="w-10 h-10 shrink-0" />
                    <div>
                      <h3 className="text-base font-extrabold text-white">
                        کارت رسمی پذیرش و نوبت ویزیت — مرکز فوق‌تخصصی نیک‌درمان
                      </h3>
                      <p className="text-xs text-teal-400">
                        NikDarman Specialized Medical Center & Private Hospital
                      </p>
                    </div>
                  </div>
                  <div className="text-left">
                    <span className="text-[11px] text-slate-400 block">
                      کد رهگیری اختصاصی
                    </span>
                    <span className="text-base sm:text-lg font-extrabold font-mono text-teal-400 tracking-wider">
                      {bookedAppointment.trackingCode}
                    </span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  <div className="md:col-span-8 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200">
                        <span className="text-slate-500 block mb-1">
                          نام و نام خانوادگی بیمار
                        </span>
                        <strong className="text-sm font-extrabold text-[#0F172A]">
                          {bookedAppointment.patientName}
                        </strong>
                        <span className="block text-[11px] text-slate-500 mt-0.5">
                          کد ملی: {toPersianDigits(bookedAppointment.nationalId)}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F0FDFA] border border-teal-200">
                        <span className="text-teal-800 block mb-1">
                          تاریخ و ساعت دقیق حضور
                        </span>
                        <strong className="text-sm font-extrabold text-[#0F766E]">
                          {bookedAppointment.dateLabel}
                        </strong>
                        <span className="block text-xs font-extrabold text-[#0F172A] mt-0.5">
                          ساعت پذیرش: {toPersianDigits(bookedAppointment.time)}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 sm:col-span-2">
                        <div className="flex items-center gap-1.5 text-slate-500 mb-1">
                          <Stethoscope className="w-3.5 h-3.5 text-[#0D9488]" />
                          <span>پزشک معالج و خدمت درمانی</span>
                        </div>
                        <strong className="text-sm font-extrabold text-[#0F172A] block">
                          {bookedAppointment.doctorName} —{" "}
                          {bookedAppointment.departmentTitle}
                        </strong>
                        <span className="text-xs text-slate-600 block mt-0.5">
                          {bookedAppointment.serviceTitle} (
                          {bookedAppointment.visitType === "in_person"
                            ? "ویزیت حضوری"
                            : "مشاوره آنلاین ویدیویی/تلفنی"}
                          )
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 sm:col-span-2 flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                        <div>
                          <span className="text-slate-500 block">
                            محل استقرار و اتاق پزشک:
                          </span>
                          <strong className="text-xs font-extrabold text-[#0F172A]">
                            {bookedAppointment.floorRoom}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* Financial Receipt Strip */}
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="text-slate-500">پوشش بیمه: </span>
                        <strong className="text-[#0F172A]">
                          {BASE_INSURANCE_LABELS[bookedAppointment.baseInsurance]}{" "}
                          /{" "}
                          {SUPP_INSURANCE_LABELS[bookedAppointment.suppInsurance]}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">شناسه شاپرک: </span>
                        <strong className="font-mono text-slate-700">
                          {bookedAppointment.paymentRef}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">پرداختی بیمار: </span>
                        <strong className="text-[#0F766E] font-extrabold">
                          {formatToman(bookedAppointment.patientPayable)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* SVG QR & Barcode Verification Column */}
                  <div className="md:col-span-4 flex flex-col items-center justify-center p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-center space-y-3">
                    <AppointmentQrCode
                      code={bookedAppointment.trackingCode}
                      size={126}
                    />
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold text-slate-500">
                        اسکن در کیوسک پذیرش کلینیک
                      </div>
                      <div className="text-sm font-extrabold font-mono text-[#0F172A]">
                        {bookedAppointment.trackingCode}
                      </div>
                    </div>
                    <AppointmentBarcode code={bookedAppointment.trackingCode} />
                  </div>
                </div>
              </div>

              {/* Simulated SMS Confirmation Notification Box */}
              <div className="p-4 rounded-2xl bg-[#F0FDFA] border border-teal-200 flex items-start gap-3.5 no-print">
                <div className="w-10 h-10 rounded-xl bg-[#0D9488] text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="space-y-1 text-xs flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[#0F172A] flex items-center gap-1.5">
                      <MessageSquareText className="w-3.5 h-3.5 text-[#0D9488]" />
                      <span>
                        شبیه‌ساز اعلان پیامک تایید نوبت (ارسال‌شده از سرشماره{" "}
                        {toPersianDigits("30001405")})
                      </span>
                    </span>
                    <span className="text-[11px] text-[#0F766E] font-bold">
                      تحویل به مخابرات:{" "}
                      {toPersianDigits(bookedAppointment.phone)}
                    </span>
                  </div>
                  <p className="text-slate-700 leading-6 bg-white/90 p-3 rounded-xl border border-teal-100">
                    «مراجع گرامی {bookedAppointment.patientName}؛ نوبت شما نزد{" "}
                    {bookedAppointment.doctorName} برای{" "}
                    {bookedAppointment.dateLabel} ساعت{" "}
                    {toPersianDigits(bookedAppointment.time)} ثبت شد. محل پذیرش:{" "}
                    {bookedAppointment.floorRoom}. کد رهگیری:{" "}
                    {bookedAppointment.trackingCode} — مرکز فوق‌تخصصی نیک‌درمان»
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 no-print">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
                  >
                    <Printer className="w-4 h-4 text-teal-400" />
                    <span>چاپ / دانلود PDF کارت نوبت</span>
                  </button>

                  <Link
                    href={`/patient?code=${bookedAppointment.trackingCode}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
                  >
                    <FileHeart className="w-4 h-4" />
                    <span>پیگیری زنده در پورتال بیمار</span>
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={handleResetWizard}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
                >
                  <span>رزرو نوبت جدید</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
