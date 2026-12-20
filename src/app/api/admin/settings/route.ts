import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, safeTrim, verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const paused = await prisma.systemSetting.findUnique({
      where: { key: "anon_posting_paused" },
    });

    return NextResponse.json({
      anonPostingPaused: paused?.value === "true",
    });
  } catch (error) {
    console.error("Admin settings GET error:", error);
    return NextResponse.json({ error: "Failed to load admin controls." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const body = await safeParseJson<{
      action?: unknown;
      paused?: unknown;
      title?: unknown;
      message?: unknown;
    }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const action = typeof body.action === "string" ? body.action.toUpperCase() : "";

    if (action === "TOGGLE_ANON_POSTING") {
      const nextPaused = Boolean(body.paused);
      await prisma.$transaction(async (tx) => {
        await tx.systemSetting.upsert({
          where: { key: "anon_posting_paused" },
          update: { value: nextPaused ? "true" : "false" },
          create: { key: "anon_posting_paused", value: nextPaused ? "true" : "false" },
        });
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: nextPaused ? "PAUSE_PUBLIC_POSTS" : "RESUME_PUBLIC_POSTS",
            targetType: "SYSTEM",
            targetId: "anon_posting_paused",
            reason: nextPaused
              ? "Paused public anonymous posting across campus"
              : "Resumed public anonymous posting across campus",
          },
        });
      });
      return NextResponse.json({
        success: true,
        anonPostingPaused: nextPaused,
        message: nextPaused
          ? "Public anonymous posting is now paused. Personal messaging still works."
          : "Public anonymous posting has been resumed.",
      });
    }

    if (action === "BROADCAST") {
      const title = safeTrim(body.title, 80) || "Campus Announcement";
      const message = safeTrim(body.message, 500);
      if (!message) {
        return NextResponse.json({ error: "Broadcast message cannot be empty." }, { status: 400 });
      }

      const activeStudents = await prisma.user.findMany({
        where: { status: "ACTIVE", role: "STUDENT" },
        select: { id: true },
      });

      await prisma.$transaction(async (tx) => {
        if (activeStudents.length > 0) {
          await tx.notification.createMany({
            data: activeStudents.map((s) => ({
              userId: s.id,
              type: "SYSTEM",
              title,
              message,
              link: "/anonymous",
            })),
          });
        }
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "BROADCAST_ALERT",
            targetType: "SYSTEM",
            targetId: "ALL_STUDENTS",
            reason: `${title}: ${message.slice(0, 180)} (${activeStudents.length} students notified)`,
          },
        });
      });

      return NextResponse.json({
        success: true,
        notifiedCount: activeStudents.length,
        message: `Broadcast sent to ${activeStudents.length} active student${activeStudents.length === 1 ? "" : "s"}.`,
      });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("Admin settings POST error:", error);
    return NextResponse.json({ error: "Failed to execute control action." }, { status: 500 });
  }
}
