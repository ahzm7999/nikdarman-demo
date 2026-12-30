import { BASE_INSURANCES, SUPP_INSURANCES } from "./constants";
import {
  Appointment,
  BaseInsuranceId,
  Doctor,
  SuppInsuranceId,
} from "./types";

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toPersianDigits(input: string | number | undefined | null): string {
  if (input === undefined || input === null) return "";
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function toEnglishDigits(input: string): string {
  if (!input) return "";
  return input
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

export function formatNumber(amount: number): string {
  const rounded = Math.round(amount);
  const withCommas = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
  return toPersianDigits(withCommas);
}

export function formatToman(amount: number): string {
  return `${formatNumber(amount)} تومان`;
}

/**
 * Today in Solar Hijri calendar matching 2026-12-30:
 * چهارشنبه ۹ دی ۱۴۰۵
 */
export const TODAY_JALALI = "1405-10-09";
export const TOMORROW_JALALI = "1405-10-10";
export const CURRENT_TIME_SLOTS_CUTOFF = "13:30"; // Afternoon slots on 9 Dey 1405 are open for today booking

export const PERSIAN_WEEKDAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنج‌شنبه",
  "جمعه",
];

export const PERSIAN_WEEKDAYS_SHORT = [
  "ش",
  "ی",
  "د",
  "س",
  "چ",
  "پ",
  "ج",
];

export interface JalaliDayCell {
  date: string; // e.g., '1405-10-09'
  year: number;
  month: 10 | 11;
  monthName: "دی" | "بهمن";
  day: number;
  weekdayIndex: number; // 0 = شنبه ... 6 = جمعه
  weekdayName: string;
  fullLabel: string; // e.g. 'چهارشنبه ۹ دی ۱۴۰۵'
  shortLabel: string; // e.g. '۹ دی'
  isToday: boolean;
  isTomorrow: boolean;
  isPast: boolean;
  isFriday: boolean;
}

export interface JalaliMonthSheet {
  year: number;
  month: 10 | 11;
  monthName: "دی" | "بهمن";
  title: string; // 'دی ۱۴۰۵' | 'بهمن ۱۴۰۵'
  startWeekdayIndex: number; // 0 = شنبه ... 6 = جمعه
  days: JalaliDayCell[];
}

/**
 * Astronomical alignment for 1405:
 * ۱ دی ۱۴۰۵ (2026-12-22) = سه‌شنبه (weekdayIndex = 3)
 * ۱ بهمن ۱۴۰۵ (2027-01-21) = پنج‌شنبه (weekdayIndex = 5)
 */
export function getJalaliMonthSheet(month: 10 | 11): JalaliMonthSheet {
  const year = 1405;
  const monthName = month === 10 ? "دی" : "بهمن";
  const startWeekdayIndex = month === 10 ? 3 : 5;
  const daysCount = 30;
  const days: JalaliDayCell[] = [];

  for (let d = 1; d <= daysCount; d++) {
    const mm = String(month).padStart(2, "0");
    const dd = String(d).padStart(2, "0");
    const date = `${year}-${mm}-${dd}`;
    const weekdayIndex = (startWeekdayIndex + (d - 1)) % 7;
    const weekdayName = PERSIAN_WEEKDAYS[weekdayIndex];
    const fullLabel = `${weekdayName} ${toPersianDigits(d)} ${monthName} ${toPersianDigits(year)}`;
    const shortLabel = `${toPersianDigits(d)} ${monthName}`;
    const isToday = date === TODAY_JALALI;
    const isTomorrow = date === TOMORROW_JALALI;
    const isPast = date < TODAY_JALALI;
    const isFriday = weekdayIndex === 6;

    days.push({
      date,
      year,
      month,
      monthName,
      day: d,
      weekdayIndex,
      weekdayName,
      fullLabel,
      shortLabel,
      isToday,
      isTomorrow,
      isPast,
      isFriday,
    });
  }

  return {
    year,
    month,
    monthName,
    title: `${monthName} ${toPersianDigits(year)}`,
    startWeekdayIndex,
    days,
  };
}

export function getAllCalendarDays(): JalaliDayCell[] {
  return [
    ...getJalaliMonthSheet(10).days,
    ...getJalaliMonthSheet(11).days,
  ];
}

export function getJalaliDayInfo(dateStr: string): JalaliDayCell | undefined {
  return getAllCalendarDays().find((d) => d.date === dateStr);
}

export function getDoctorSlotsForDay(doctor: Doctor, day: JalaliDayCell): string[] {
  if (!doctor.isActive || day.isFriday || day.isPast) return [];
  if (!doctor.availableDaysOfWeek.includes(day.weekdayIndex)) return [];
  const baseSlots =
    doctor.weekdaySlotsOverride?.[day.weekdayIndex] ?? doctor.shiftSlots;
  if (day.isToday) {
    return baseSlots.filter((slot) => slot > CURRENT_TIME_SLOTS_CUTOFF);
  }
  return baseSlots;
}

export function isSlotBooked(
  appointments: Appointment[],
  doctorId: string,
  date: string,
  time: string
): boolean {
  return appointments.some(
    (apt) =>
      apt.doctorId === doctorId &&
      apt.date === date &&
      apt.time === time &&
      apt.status !== "cancelled"
  );
}

export interface NextAvailableSlotInfo {
  available: boolean;
  hasTodaySlot: boolean;
  date?: string;
  dateLabel?: string;
  time?: string;
  badgeText: string;
}

export function getDoctorNextAvailableSlot(
  doctor: Doctor,
  appointments: Appointment[]
): NextAvailableSlotInfo {
  if (!doctor.isActive) {
    return {
      available: false,
      hasTodaySlot: false,
      badgeText: "در مرخصی موقت",
    };
  }

  const allDays = getAllCalendarDays().filter((d) => !d.isPast && !d.isFriday);

  for (const day of allDays) {
    const slots = getDoctorSlotsForDay(doctor, day);
    for (const slot of slots) {
      if (!isSlotBooked(appointments, doctor.id, day.date, slot)) {
        let prefix = day.shortLabel;
        if (day.isToday) prefix = "امروز";
        else if (day.isTomorrow) prefix = "فردا";
        else prefix = `${day.weekdayName} ${day.shortLabel}`;

        return {
          available: true,
          hasTodaySlot: day.isToday,
          date: day.date,
          dateLabel: day.fullLabel,
          time: slot,
          badgeText: `${prefix} ساعت ${toPersianDigits(slot)}`,
        };
      }
    }
  }

  return {
    available: false,
    hasTodaySlot: false,
    badgeText: "تکمیل ظرفیت",
  };
}

export interface InsuranceCalculationResult {
  grossAmount: number;
  baseInsuranceShare: number;
  suppInsuranceShare: number;
  patientPayable: number;
  baseContracted: boolean;
  suppContracted: boolean;
  basePercentApplied: number;
  suppPercentApplied: number;
}

export function calculateInsuranceBreakdown(
  grossAmount: number,
  baseInsurance: BaseInsuranceId,
  suppInsurance: SuppInsuranceId,
  doctor?: Pick<Doctor, "contractedBaseInsurances" | "contractedSuppInsurances">
): InsuranceCalculationResult {
  const baseMeta =
    BASE_INSURANCES.find((b) => b.id === baseInsurance) ?? BASE_INSURANCES[3];
  const suppMeta =
    SUPP_INSURANCES.find((s) => s.id === suppInsurance) ?? SUPP_INSURANCES[0];

  const baseContracted =
    baseInsurance === "none"
      ? false
      : doctor
      ? doctor.contractedBaseInsurances.includes(baseInsurance)
      : true;

  const suppContracted =
    suppInsurance === "none"
      ? false
      : doctor
      ? doctor.contractedSuppInsurances.includes(suppInsurance)
      : true;

  const baseRate = baseContracted ? baseMeta.coverageRate : 0;
  const baseInsuranceShare = Math.round((grossAmount * baseRate) / 1000) * 1000;
  const remainingAfterBase = Math.max(0, grossAmount - baseInsuranceShare);

  const suppRate = suppContracted ? suppMeta.coverageRateOnRemainder : 0;
  const suppInsuranceShare =
    Math.round((remainingAfterBase * suppRate) / 1000) * 1000;

  const patientPayable = Math.max(
    0,
    grossAmount - baseInsuranceShare - suppInsuranceShare
  );

  return {
    grossAmount,
    baseInsuranceShare,
    suppInsuranceShare,
    patientPayable,
    baseContracted,
    suppContracted,
    basePercentApplied: Math.round(baseRate * 100),
    suppPercentApplied: Math.round(suppRate * 100),
  };
}
