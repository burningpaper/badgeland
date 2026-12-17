/**
 * Sliding idle timeout for the parent view. Every request to /parent/* with a
 * valid parent cookie gets a freshly signed one, so the 15-minute clock only
 * runs while nobody is using it. (Who may see what is decided in the page
 * layouts, which can reach the database; this file only refreshes the cookie.)
 */
import { NextResponse, type NextRequest } from "next/server";
import { PARENT_COOKIE, parentCookieOptions, readParentSession, signParentSession } from "@/auth/session";

export async function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const token = request.cookies.get(PARENT_COOKIE)?.value;
  if (token && (await readParentSession(token))) {
    response.cookies.set(PARENT_COOKIE, await signParentSession(), parentCookieOptions);
  }
  return response;
}

export const config = {
  matcher: ["/parent/:path*", "/api/generate/:path*"],
};
