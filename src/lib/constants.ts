import {
  AppointmentStatus,
  BaseInsuranceId,
  DepartmentId,
  SuppInsuranceId,
} from "./types";

export interface DepartmentMeta {
  id: DepartmentId;
  title: string;
  shortTitle: string;
  description: string;
}

export const DEPARTMENTS: DepartmentMeta[] = [
  {
    id: "all",
    title: "همه دپارتمان‌ها",
    shortTitle: "همه بخش‌ها",
    description: "تمامی کلینیک‌های تخصصی و فوق‌تخصصی نیک‌درمان",
  },
  {
    id: "dental",
    title: "دندانپزشکی و ایمپلنت",
    shortTitle: "دندانپزشکی",
    description: "ایمپلنت دیجیتال، طراحی لبخند، جراحی لثه و درمان ریشه",
  },
  {
    id: "dermatology",
    title: "پوست، مو و زیبایی",
    shortTitle: "پوست و زیبایی",
    description: "لیزر درمانی، تزریق تخصصی بوتاکس و فیلر، جوانسازی و اسکن پوست",
  },
  {
    id: "cardiology",
    title: "قلب و عروق",
    shortTitle: "قلب و عروق",
    description: "اکوکاردیوگرافی رنگی، نوار قلب، تست ورزش و کنترل فشار خون",
  },
  {
    id: "orthopedics",
    title: "ارتوپدی و ستون فقرات",
    shortTitle: "ارتوپدی",
    description: "درمان دیسک و ستون فقرات، مفاصل، زانو و تزریقات داخل مفصلی",
  },
  {
    id: "ophthalmology",
    title: "چشم‌پزشکی",
    shortTitle: "چشم‌پزشکی",
    description: "جراحی لیزیک و فمتولیزیک، معاینه قرنیه، شبکیه و اپتومتری",
  },
  {
    id: "lab_imaging",
    title: "آزمایشگاه و تصویربرداری",
    shortTitle: "آزمایشگاه",
    description: "چکاپ کامل خون و بیوشیمی، سونوگرافی تخصصی و پاتولوژی",
  },
];

export interface BaseInsuranceMeta {
  id: BaseInsuranceId;
  title: string;
  coverageRate: number; // fraction of gross tariff covered when contracted
}

export const BASE_INSURANCES: BaseInsuranceMeta[] = [
  { id: "tamin", title: "بیمه تامین اجتماعی", coverageRate: 0.3 },
  { id: "salamat", title: "بیمه سلامت ایرانیان", coverageRate: 0.3 },
  { id: "armed_forces", title: "بیمه نیروهای مسلح", coverageRate: 0.4 },
  { id: "none", title: "آزاد (بدون بیمه پایه)", coverageRate: 0 },
];

export interface SuppInsuranceMeta {
  id: SuppInsuranceId;
  title: string;
  coverageRateOnRemainder: number; // fraction of remaining amount after base insurance
}

export const SUPP_INSURANCES: SuppInsuranceMeta[] = [
  { id: "none", title: "بدون بیمه تکمیلی", coverageRateOnRemainder: 0 },
  { id: "dana", title: "بیمه تکمیلی دانا", coverageRateOnRemainder: 0.7 },
  { id: "asia", title: "بیمه تکمیلی آسیا", coverageRateOnRemainder: 0.7 },
  { id: "iran", title: "بیمه تکمیلی ایران", coverageRateOnRemainder: 0.75 },
  { id: "sos", title: "بیمه کمک‌رسان ایران (SOS)", coverageRateOnRemainder: 0.8 },
];

export const BASE_INSURANCE_LABELS: Record<BaseInsuranceId, string> = {
  tamin: "تامین اجتماعی",
  salamat: "بیمه سلامت",
  armed_forces: "نیروهای مسلح",
  none: "تعرفه آزاد",
};

export const SUPP_INSURANCE_LABELS: Record<SuppInsuranceId, string> = {
  none: "ندارد",
  dana: "تکمیلی دانا",
  asia: "تکمیلی آسیا",
  iran: "تکمیلی ایران",
  sos: "کمک‌رسان SOS",
};

export interface StatusMeta {
  id: AppointmentStatus;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
  description: string;
}

export const STATUS_META: Record<AppointmentStatus, StatusMeta> = {
  reserved: {
    id: "reserved",
    label: "رزروشده (تایید نوبت)",
    shortLabel: "رزروشده",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-200",
    dotClass: "bg-teal-600",
    description: "نوبت بیمار در سامانه ثبت و زمان ویزیت رزرو شده است.",
  },
  checked_in: {
    id: "checked_in",
    label: "پذیرش در کلینیک (سالن انتظار)",
    shortLabel: "پذیرش‌شده",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
    description: "بیمار در پذیرش کلینیک حضور یافته و در نوبت ورود به اتاق پزشک است.",
  },
  in_progress: {
    id: "in_progress",
    label: "در حال ویزیت پزشک",
    shortLabel: "در حال ویزیت",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    dotClass: "bg-sky-600",
    description: "بیمار هم‌اکنون در اتاق پزشک تحت معاینه و ویزیت تخصصی است.",
  },
  completed: {
    id: "completed",
    label: "تکمیل ویزیت و صدور نسخه",
    shortLabel: "تکمیل ویزیت",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
    description: "معاینه پایان یافته و شرح حال و نسخه الکترونیک ثبت شده است.",
  },
  no_show: {
    id: "no_show",
    label: "عدم حضور بیمار",
    shortLabel: "عدم حضور",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
    dotClass: "bg-rose-500",
    description: "بیمار در ساعت مقرر در کلینیک حضور نیافته است.",
  },
  cancelled: {
    id: "cancelled",
    label: "لغو / جابه‌جایی نوبت",
    shortLabel: "لغوشده",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-300",
    dotClass: "bg-slate-400",
    description: "این نوبت لغو شده و سانس زمانی آن آزاد گردیده است.",
  },
};
