import type { NextRequest } from "next/server";
import { handleRouteError, jsonResponse, readAddressParam } from "@/lib/api";
import { getPortfolio } from "@/lib/portfolio";

export async function GET(request: NextRequest) {
  const address = readAddressParam(request.nextUrl.searchParams);
  if (address instanceof Response) return address;

  try {
    return jsonResponse(await getPortfolio(address));
  } catch (err) {
    return handleRouteError("portfolio", err);
  }
}
