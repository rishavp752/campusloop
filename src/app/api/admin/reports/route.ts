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

    const reports = await prisma.report.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        reporter: {
          select: {
            username: true,
            profile: { select: { displayName: true } },
          },
        },
        post: {
          select: {
            id: true,
            content: true,
            isHidden: true,
            authorId: true,
            author: { select: { username: true } },
          },
        },
      },
    });

    return NextResponse.json({ reports });
  } catch (error) {
    console.error("Reports GET error:", error);
    return NextResponse.json({ error: "Failed to fetch reports." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const { reportId, action, reason } = await req.json(); // action: "HIDE_POST" | "UNHIDE_POST" | "DELETE_COMMENT" | "DISMISS"
    if (!reportId || !action) {
      return NextResponse.json({ error: "Report ID and action required." }, { status: 400 });
    }

    const report = await prisma.report.findUnique({
      where: { id: reportId },
      include: { post: true },
    });

    if (!report) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    if (action === "HIDE_POST" && report.postId) {
      await prisma.$transaction([
        prisma.post.update({
          where: { id: report.postId },
          data: { isHidden: true },
        }),
        prisma.report.update({
          where: { id: report.id },
          data: { status: "ACTION_TAKEN" },
        }),
        prisma.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "HIDE_POST",
            targetType: "POST",
            targetId: report.postId,
            reason: reason || "Harmful / inappropriate content reported by community",
          },
        }),
      ]);
      return NextResponse.json({ success: true, message: "Post hidden and report resolved." });
    }

    if (action === "DISMISS") {
      await prisma.$transaction([
        prisma.report.update({
          where: { id: report.id },
          data: { status: "DISMISSED" },
        }),
        prisma.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "DISMISS_REPORT",
            targetType: report.targetType,
            targetId: report.targetId,
            reason: reason || "Reviewed and determined non-violative",
          },
        }),
      ]);
      return NextResponse.json({ success: true, message: "Report dismissed." });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("Report action error:", error);
    return NextResponse.json({ error: "Failed to process report." }, { status: 500 });
  }
}
