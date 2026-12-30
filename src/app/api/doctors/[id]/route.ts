import { NextRequest, NextResponse } from "next/server";
import { mutateDb } from "@/lib/db";
import { toEnglishDigits } from "@/lib/jalali";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const doctorId = params.id;

    const result = await mutateDb((db) => {
      const doc = db.doctors.find((d) => d.id === doctorId);
      if (!doc) {
        return { error: "پزشک موردنظر یافت نشد.", status: 404 as const };
      }

      if (typeof body.isActive === "boolean") {
        doc.isActive = body.isActive;
      }

      if (body.visitFee !== undefined) {
        const parsedFee = Number(toEnglishDigits(String(body.visitFee)));
        if (!Number.isNaN(parsedFee) && parsedFee >= 50000) {
          doc.visitFee = parsedFee;
          if (doc.services.length > 0) {
            doc.services[0].price = parsedFee;
          }
        }
      }

      if (body.doctorSharePercent !== undefined) {
        const parsedShare = Number(
          toEnglishDigits(String(body.doctorSharePercent))
        );
        if (!Number.isNaN(parsedShare) && parsedShare >= 0 && parsedShare <= 100) {
          doc.doctorSharePercent = Math.round(parsedShare);
        }
      }

      return { doctor: doc, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({ doctor: result.doctor });
  } catch {
    return NextResponse.json(
      { error: "خطا در بروزرسانی اطلاعات پزشک." },
      { status: 500 }
    );
  }
}
