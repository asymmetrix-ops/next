import { NextRequest, NextResponse } from "next/server";
import {
  isPlausibleEmail,
  rateLimited,
  requestFreshLink,
} from "@/lib/contributorCrm/server/requestLink";

export const dynamic = "force-dynamic";

// The answer is the same whether or not the address was ever emailed, so the form
// cannot be used to find out who is on a company's contact list.
const SAME_ANSWER = { ok: true };

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    companyId?: unknown;
    email?: unknown;
  } | null;
  const companyId = Number(body?.companyId);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

  if (!Number.isSafeInteger(companyId) || companyId <= 0 || !isPlausibleEmail(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (
    rateLimited(`ip:${ip}`, 10) ||
    rateLimited(`email:${companyId}:${email}`, 3) ||
    rateLimited(`company:${companyId}`, 20)
  ) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 }
    );
  }

  try {
    await requestFreshLink(companyId, email);
  } catch (error) {
    // Logged for us, never shown: the visitor always gets the same answer.
    console.error("contributor link request failed:", (error as Error).message);
  }
  return NextResponse.json(SAME_ANSWER);
}
