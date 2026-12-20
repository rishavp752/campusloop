import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

// GET user settings
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const settings = await prisma.userSettings.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        allowSecretLovers: true,
        allowAnonymousMessages: true,
        notifyOnVotes: true,
        notifyOnSecretLover: true,
        notifyOnConnections: true,
        notifyOnComments: true,
      },
      update: {},
    });

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("GET user settings error:", error);
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 });
  }
}

// PUT user settings
export async function PUT(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await safeParseJson<Record<string, unknown>>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const allowAnonymousMessages = typeof body.allowAnonymousMessages === "boolean" ? body.allowAnonymousMessages : undefined;
    const allowSecretLovers = typeof body.allowSecretLovers === "boolean" ? body.allowSecretLovers : undefined;
    const notifyOnVotes = typeof body.notifyOnVotes === "boolean" ? body.notifyOnVotes : undefined;
    const notifyOnSecretLover = typeof body.notifyOnSecretLover === "boolean" ? body.notifyOnSecretLover : undefined;
    const notifyOnConnections = typeof body.notifyOnConnections === "boolean" ? body.notifyOnConnections : undefined;
    const notifyOnComments = typeof body.notifyOnComments === "boolean" ? body.notifyOnComments : undefined;

    const settings = await prisma.userSettings.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        allowAnonymousMessages: allowAnonymousMessages ?? true,
        allowSecretLovers: allowSecretLovers ?? true,
        notifyOnVotes: notifyOnVotes ?? true,
        notifyOnSecretLover: notifyOnSecretLover ?? true,
        notifyOnConnections: notifyOnConnections ?? true,
        notifyOnComments: notifyOnComments ?? true,
      },
      update: {
        ...(allowAnonymousMessages !== undefined && { allowAnonymousMessages }),
        ...(allowSecretLovers !== undefined && { allowSecretLovers }),
        ...(notifyOnVotes !== undefined && { notifyOnVotes }),
        ...(notifyOnSecretLover !== undefined && { notifyOnSecretLover }),
        ...(notifyOnConnections !== undefined && { notifyOnConnections }),
        ...(notifyOnComments !== undefined && { notifyOnComments }),
      },
    });

    return NextResponse.json({ success: true, settings });
  } catch (error) {
    console.error("PUT user settings error:", error);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
