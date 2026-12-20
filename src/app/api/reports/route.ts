import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";

const ALLOWED_TARGET_TYPES = ["POST", "USER", "COMMENT", "MESSAGE"];

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await safeParseJson<{
      targetType?: unknown;
      targetId?: unknown;
      reason?: unknown;
    }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const targetType = typeof body.targetType === "string" ? body.targetType.toUpperCase() : "";
    const targetId = typeof body.targetId === "string" ? body.targetId.trim() : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (!ALLOWED_TARGET_TYPES.includes(targetType) || !targetId || !reason) {
      return NextResponse.json({ error: "Missing or invalid report fields." }, { status: 400 });
    }

    if (reason.length > 500) {
      return NextResponse.json({ error: "Report reason must be 500 characters or fewer." }, { status: 400 });
    }

    if (targetType === "POST") {
      const post = await prisma.post.findUnique({ where: { id: targetId }, select: { id: true } });
      if (!post) {
        return NextResponse.json({ error: "Post not found." }, { status: 404 });
      }
    } else if (targetType === "USER") {
      const targetUser = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } });
      if (!targetUser) {
        return NextResponse.json({ error: "Student not found." }, { status: 404 });
      }
    }

    const existingPending = await prisma.report.findFirst({
      where: {
        reporterId: currentUser.id,
        targetType,
        targetId,
        status: "PENDING",
      },
      select: { id: true },
    });
    if (existingPending) {
      return NextResponse.json(
        { error: "You have already submitted a pending report for this item." },
        { status: 409 }
      );
    }

    const report = await prisma.report.create({
      data: {
        reporterId: currentUser.id,
        targetType,
        targetId,
        reason,
        postId: targetType === "POST" ? targetId : null,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Report received. Our moderation team will review this shortly.",
      reportId: report.id,
    });
  } catch (error) {
    console.error("Report error:", error);
    return NextResponse.json({ error: "Failed to submit report." }, { status: 500 });
  }
}
