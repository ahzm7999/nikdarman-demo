import { NextRequest, NextResponse } from "next/server";
import { mutateDb, readDb } from "@/lib/db";
import {
  calculateInsuranceBreakdown,
  getJalaliDayInfo,
  isSlotBooked,
  toEnglishDigits,
  toPersianDigits,
} from "@/lib/jalali";
import {
  Appointment,
  AppointmentStatus,
  BaseInsuranceId,
  SuppInsuranceId,
  VisitType,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = readDb();
  return NextResponse.json(
    { appointments: db.appointments },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const doctorId = String(body.doctorId || "").trim();
    const serviceId = String(body.serviceId || "").trim();
    const visitType: VisitType =
      body.visitType === "online" ? "online" : "in_person";
    const date = toEnglishDigits(String(body.date || "").trim());
    const time = toEnglishDigits(String(body.time || "").trim());
    const patientName = String(body.patientName || "").trim();
    const nationalId = toEnglishDigits(String(body.nationalId || "").trim());
    const phone = toEnglishDigits(String(body.phone || "").trim());
    const symptoms = String(
      body.symptoms || "مراجعه جهت ویزیت و بررسی تخصصی"
    ).trim();
    const baseInsurance = (body.baseInsurance || "none") as BaseInsuranceId;
    const suppInsurance = (body.suppInsurance || "none") as SuppInsuranceId;
    const initialStatus: AppointmentStatus =
      body.initialStatus === "checked_in" ? "checked_in" : "reserved";
    const bloodGroup = String(body.bloodGroup || "O+").trim();
    const allergyNote = String(body.allergyNote || "").trim();

    if (!doctorId || !date || !time || !patientName || !nationalId || !phone) {
      return NextResponse.json(
        { error: "لطفاً تمامی فیلدهای الزامی بیمار، پزشک و زمان نوبت را تکمیل نمایید." },
        { status: 400 }
      );
    }

    if (!/^\d{10}$/.test(nationalId)) {
      return NextResponse.json(
        { error: "کد ملی بیمار باید دقیقاً ۱۰ رقم عددی باشد." },
        { status: 400 }
      );
    }

    if (!/^09\d{9}$/.test(phone)) {
      return NextResponse.json(
        { error: "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود." },
        { status: 400 }
      );
    }

    const createdResult = await mutateDb((db) => {
      const doctor = db.doctors.find((d) => d.id === doctorId);
      if (!doctor) {
        return { error: "پزشک انتخاب‌شده یافت نشد.", status: 404 as const };
      }

      if (!doctor.isActive) {
        return {
          error: "این پزشک هم‌اکنون در مرخصی است. لطفاً پزشک دیگری انتخاب نمایید.",
          status: 400 as const,
        };
      }

      if (isSlotBooked(db.appointments, doctorId, date, time)) {
        return {
          error:
            "این سانس زمانی لحظاتی پیش رزرو شد و قفل گردید. لطفاً سانس آزاد دیگری انتخاب فرمایید.",
          status: 409 as const,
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

      const trackingNumber = db.nextTrackingNumber;
      db.nextTrackingNumber += 1;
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
        createdAt: `۹ دی ۱۴۰۵`,
        smsSentCount: 1,
        lastSmsAt: `۹ دی ۱۴۰۵ (پیامک تایید رزرو)`,
      };

      db.appointments.unshift(newAppointment);

      // Ensure patient has an EHR record in db.patients
      const existingPatient = db.patients.find(
        (p) => p.nationalId === nationalId
      );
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

      return { appointment: newAppointment, status: 201 as const };
    });

    if ("error" in createdResult) {
      return NextResponse.json(
        { error: createdResult.error },
        { status: createdResult.status }
      );
    }

    return NextResponse.json(
      { appointment: createdResult.appointment },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "خطا در ثبت نوبت. لطفاً دوباره تلاش کنید." },
      { status: 500 }
    );
  }
}
