import { NextRequest, NextResponse } from "next/server";
import { getContributorSessionCompany } from "@/lib/contributorCrm/server/contributorCrmRequestGuard";
import { proxyContributorXanoRequest } from "@/lib/contributorCrm/server/xanoProxy";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  // Only a visitor with a valid signed link gets data, and only for that link's company.
  const companyId = getContributorSessionCompany(request);
  if (companyId === null) {
    return NextResponse.json(
      { error: "This link has expired or is not valid. Please use the link in your email." },
      { status: 403 }
    );
  }

  try {
    const payload = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    return await proxyContributorXanoRequest(payload, companyId);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          (error as Error).message || "Failed to load contributor data",
      },
      { status: 500 }
    );
  }
}
