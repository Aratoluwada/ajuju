import { NextResponse } from "next/server";
import { GUEST_COOKIE } from "@/lib/supabase/guard";

export async function GET() {
  // Use a relative Location header so the browser stays on the public host
  // instead of following an internal localhost URL behind a hosting proxy.
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: "/" },
  });

  response.cookies.set(GUEST_COOKIE, "enabled", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });

  return response;
}
