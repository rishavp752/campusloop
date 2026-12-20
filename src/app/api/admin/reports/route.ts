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
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const body = await safeParseJson<{
      reportId?: unknown;
      action?: unknown;
      reason?: unknown;
    }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const reportId = typeof body.reportId === "string" ? body.reportId.trim() : "";
    const action = typeof body.action === "string" ? body.action : "";
    const cleanReason = safeTrim(body.reason, 300);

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

    if (report.status !== "PENDING") {
      return NextResponse.json({ error: "This report has already been resolved." }, { status: 409 });
    }

    if (action === "HIDE_POST") {
      if (!report.postId) {
        return NextResponse.json({ error: "This report is not linked to a post." }, { status: 400 });
      }
      const postId = report.postId;

      const resolved = await prisma.$transaction(async (tx) => {
        const updateRes = await tx.report.updateMany({
          where: { id: report.id, status: "PENDING" },
          data: { status: "ACTION_TAKEN" },
        });
        if (updateRes.count === 0) return false;

        await tx.post.update({
          where: { id: postId },
          data: { isHidden: true },
        });
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "HIDE_POST",
            targetType: "POST",
            targetId: postId,
            reason: cleanReason || "Harmful / inappropriate content reported by community",
          },
        });
        return true;
      });

      if (!resolved) {
        return NextResponse.json({ error: "This report has already been resolved." }, { status: 409 });
      }
      return NextResponse.json({ success: true, message: "Post hidden and report resolved." });
    }

    if (action === "DISMISS") {
      const resolved = await prisma.$transaction(async (tx) => {
        const updateRes = await tx.report.updateMany({
          where: { id: report.id, status: "PENDING" },
          data: { status: "DISMISSED" },
        });
        if (updateRes.count === 0) return false;

        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "DISMISS_REPORT",
            targetType: report.targetType,
            targetId: report.targetId,
            reason: cleanReason || "Reviewed and determined non-violative",
          },
        });
        return true;
      });

      if (!resolved) {
        return NextResponse.json({ error: "This report has already been resolved." }, { status: 409 });
      }
      return NextResponse.json({ success: true, message: "Report dismissed." });
    }

    if (action === "DELETE_POST") {
      if (!report.postId) {
        return NextResponse.json({ error: "This report is not linked to a post." }, { status: 400 });
      }
      const postId = report.postId;

      const resolved = await prisma.$transaction(async (tx) => {
        const updateRes = await tx.report.updateMany({
          where: { id: report.id, status: "PENDING" },
          data: { status: "ACTION_TAKEN" },
        });
        if (updateRes.count === 0) return false;

        await tx.post.delete({ where: { id: postId } }).catch(() => {});
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "DELETE_POST",
            targetType: "POST",
            targetId: postId,
            reason: cleanReason || "Deleted reported post permanently",
          },
        });
        return true;
      });

      if (!resolved) {
        return NextResponse.json({ error: "This report has already been resolved." }, { status: 409 });
      }
      return NextResponse.json({ success: true, message: "Reported post permanently deleted." });
    }

    if (action === "SUSPEND_AUTHOR") {
      const authorId = report.post?.authorId;
      if (!authorId) {
        return NextResponse.json({ error: "No linked post author found for this report." }, { status: 400 });
      }
      if (authorId === currentUser.id) {
        return NextResponse.json({ error: "Cannot suspend your own admin account." }, { status: 400 });
      }
      const author = await prisma.user.findUnique({ where: { id: authorId } });
      if (!author || author.role === "ADMIN") {
        return NextResponse.json({ error: "Cannot suspend this account." }, { status: 400 });
      }

      const resolved = await prisma.$transaction(async (tx) => {
        const updateRes = await tx.report.updateMany({
          where: { id: report.id, status: "PENDING" },
          data: { status: "ACTION_TAKEN" },
        });
        if (updateRes.count === 0) return false;

        if (report.postId) {
          await tx.post.update({ where: { id: report.postId }, data: { isHidden: true } });
        }
        await tx.user.update({ where: { id: authorId }, data: { status: "SUSPENDED" } });
        await tx.session.deleteMany({ where: { userId: authorId } });
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "SUSPEND_USER",
            targetType: "USER",
            targetId: authorId,
            reason: cleanReason || `Suspended @${author.username} from report`,
          },
        });
        return true;
      });

      if (!resolved) {
        return NextResponse.json({ error: "This report has already been resolved." }, { status: 409 });
      }
      return NextResponse.json({ success: true, message: `Post hidden and @${author.username} suspended.` });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("Report action error:", error);
    return NextResponse.json({ error: "Failed to process report." }, { status: 500 });
  }
}
