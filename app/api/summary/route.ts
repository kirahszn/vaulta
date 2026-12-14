import type { NextRequest } from "next/server";
import { errorResponse, handleRouteError, jsonResponse, readAddressParam } from "@/lib/api";
import { MONTHS_BACK, availableMonths, getMonthSummary, isAllowedMonth } from "@/lib/summary";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const address = readAddressParam(params);
  if (address instanceof Response) return address;

  const month = params.get("month")?.trim() || availableMonths()[0];
  if (!isAllowedMonth(month)) {
    return errorResponse(400, "INVALID_MONTH", `Pick this month or one of the ${MONTHS_BACK} months before it (format YYYY-MM).`);
  }

  try {
    return jsonResponse(await getMonthSummary(address, month));
  } catch (err) {
    return handleRouteError("summary", err);
  }
}
