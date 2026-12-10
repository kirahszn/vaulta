import type { NextRequest } from "next/server";
import { getActivity, isValidCursor } from "@/lib/activity";
import { errorResponse, handleRouteError, jsonResponse, readAddressParam } from "@/lib/api";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const address = readAddressParam(params);
  if (address instanceof Response) return address;

  const cursor = params.get("cursor")?.trim() || null;
  if (cursor !== null && !isValidCursor(cursor)) {
    return errorResponse(400, "INVALID_CURSOR", "That page link is not valid. Reload the activity and try again.");
  }

  try {
    return jsonResponse(await getActivity(address, cursor));
  } catch (err) {
    return handleRouteError("activity", err);
  }
}
