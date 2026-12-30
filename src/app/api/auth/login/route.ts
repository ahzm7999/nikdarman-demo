import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_DEMO_PASS,
  ADMIN_DEMO_USER,
  ADMIN_SESSION_VALUE,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = String(body.username || "").trim();
    const password = String(body.password || "").trim();

    if (username !== ADMIN_DEMO_USER || password !== ADMIN_DEMO_PASS) {
      return NextResponse.json(
        { error: "نام کاربری یا رمز عبور مدیریت نادرست است." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.set(ADMIN_COOKIE_NAME, ADMIN_SESSION_VALUE, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "خطا در احراز هویت." },
      { status: 500 }
    );
  }
}
