import { NextRequest, NextResponse } from "next/server";
import { mutateDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const patientId = params.id;

    const result = await mutateDb((db) => {
      const patient = db.patients.find(
        (p) => p.id === patientId || p.nationalId === patientId
      );
      if (!patient) {
        return { error: "پرونده بیمار یافت نشد.", status: 404 as const };
      }

      if (Array.isArray(body.allergies)) {
        patient.allergies = body.allergies
          .map((a: unknown) => String(a).trim())
          .filter(Boolean);
      }
      if (typeof body.clinicalDiagnosis === "string") {
        patient.clinicalDiagnosis = body.clinicalDiagnosis.trim();
      }
      if (typeof body.doctorNotes === "string") {
        patient.doctorNotes = body.doctorNotes.trim();
      }

      return { patient, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({ patient: result.patient });
  } catch {
    return NextResponse.json(
      { error: "خطا در بروزرسانی پرونده الکترونیک بیمار." },
      { status: 500 }
    );
  }
}
