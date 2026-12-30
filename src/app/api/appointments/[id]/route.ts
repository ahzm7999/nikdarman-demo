import { NextRequest, NextResponse } from "next/server";
import { mutateDb } from "@/lib/db";
import { AppointmentStatus, MedicationItem } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_STATUSES: AppointmentStatus[] = [
  "reserved",
  "checked_in",
  "in_progress",
  "completed",
  "no_show",
  "cancelled",
];

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const targetId = params.id;

    const result = await mutateDb((db) => {
      const apt = db.appointments.find(
        (a) =>
          a.id === targetId ||
          a.trackingCode.toUpperCase() === targetId.toUpperCase()
      );
      if (!apt) {
        return { error: "نوبت موردنظر یافت نشد.", status: 404 as const };
      }

      if (body.status && VALID_STATUSES.includes(body.status)) {
        apt.status = body.status;
      }

      if (body.action === "send_sms") {
        apt.smsSentCount = (apt.smsSentCount || 0) + 1;
        apt.lastSmsAt = "چهارشنبه ۹ دی ۱۴۰۵ (یادآور پیامکی ارسال شد)";
      }

      if (
        typeof body.visitDiagnosis === "string" ||
        typeof body.visitNotes === "string" ||
        Array.isArray(body.prescriptionItems)
      ) {
        if (typeof body.visitDiagnosis === "string" && body.visitDiagnosis.trim()) {
          apt.visitDiagnosis = body.visitDiagnosis.trim();
        }
        if (typeof body.visitNotes === "string" && body.visitNotes.trim()) {
          apt.visitNotes = body.visitNotes.trim();
        }

        const rxCode =
          apt.prescriptionCode ||
          `RX-1405-${88500 + Math.floor(Math.random() * 400)}`;
        apt.prescriptionCode = rxCode;

        const cleanItems: MedicationItem[] = Array.isArray(body.prescriptionItems)
          ? body.prescriptionItems
              .filter(
                (item: Partial<MedicationItem>) =>
                  item && typeof item.name === "string" && item.name.trim()
              )
              .map((item: Partial<MedicationItem>) => ({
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

        if (body.markCompleted) {
          apt.status = "completed";
        }

        // Sync directly with Patient EHR record so /patient reflects it immediately!
        let patient = db.patients.find((p) => p.nationalId === apt.nationalId);
        if (!patient) {
          patient = {
            id: `pat-${Date.now()}`,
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

      return { appointment: apt, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({ appointment: result.appointment });
  } catch {
    return NextResponse.json(
      { error: "خطا در بروزرسانی وضعیت نوبت." },
      { status: 500 }
    );
  }
}
