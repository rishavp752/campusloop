import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  await destroySession();
  return NextResponse.json({ success: true, message: "Logged out successfully." });
}
