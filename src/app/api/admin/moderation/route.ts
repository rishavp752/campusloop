import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const logs = await prisma.moderationAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        admin: {
          select: {
            username: true,
            profile: { select: { displayName: true } },
          },
        },
      },
    });

    return NextResponse.json({ logs });
  } catch (error) {
    console.error("Moderation logs GET error:", error);
    return NextResponse.json({ error: "Failed to fetch audit logs." }, { status: 500 });
  }
}
