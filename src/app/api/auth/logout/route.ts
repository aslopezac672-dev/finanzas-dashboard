import { NextResponse } from "next/server";
import { COOKIE_SESION } from "@/lib/auth/session";

// POST /api/auth/logout
export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE_SESION, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
  return response;
}
