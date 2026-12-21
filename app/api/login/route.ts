import { NextResponse } from "next/server";
import { COOKIE, makeSession, safeEqual } from "@/lib/auth";
import { fail } from "@/lib/http";

export async function POST(req: Request) {
  const { passcode } = (await req.json().catch(() => ({}))) as { passcode?: string };
  const expected = process.env.APP_PASSCODE;
  if (!expected) return fail("APP_PASSCODE is not set in Vercel.", 500);
  if (!passcode || !safeEqual(passcode, expected)) return fail("That passcode isn't right.", 401);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await makeSession(), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return res;
}
