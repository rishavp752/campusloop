import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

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
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      allowAnonymousMessages,
      allowSecretLovers,
      notifyOnVotes,
      notifyOnSecretLover,
      notifyOnConnections,
      notifyOnComments,
    } = body;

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
