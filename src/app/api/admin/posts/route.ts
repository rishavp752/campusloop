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

    const posts = await prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        author: {
          select: {
            id: true,
            username: true,
            role: true,
            status: true,
            profile: { select: { displayName: true, college: true } },
          },
        },
        poll: {
          include: {
            options: {
              include: { _count: { select: { votes: true } } },
            },
          },
        },
        comments: {
          orderBy: { createdAt: "desc" },
          take: 25,
          include: {
            author: {
              select: {
                id: true,
                username: true,
                profile: { select: { displayName: true } },
              },
            },
          },
        },
        _count: {
          select: {
            reactions: true,
            comments: true,
            reports: true,
          },
        },
      },
    });

    return NextResponse.json({
      posts: posts.map((p) => ({
        id: p.id,
        content: p.content,
        isHidden: p.isHidden,
        createdAt: p.createdAt,
        author: {
          id: p.author.id,
          username: p.author.username,
          displayName: p.author.profile?.displayName || p.author.username,
          college: p.author.profile?.college || "",
          role: p.author.role,
          status: p.author.status,
        },
        poll: p.poll
          ? {
              id: p.poll.id,
              question: p.poll.question,
              options: p.poll.options.map((o) => ({
                id: o.id,
                text: o.text,
                votes: o._count.votes,
              })),
            }
          : null,
        comments: p.comments.map((c) => ({
          id: c.id,
          content: c.content,
          isHidden: c.isHidden,
          createdAt: c.createdAt,
          author: {
            id: c.author.id,
            username: c.author.username,
            displayName: c.author.profile?.displayName || c.author.username,
          },
        })),
        reactionsCount: p._count.reactions,
        commentsCount: p._count.comments,
        reportsCount: p._count.reports,
      })),
    });
  } catch (error) {
    console.error("Admin posts GET error:", error);
    return NextResponse.json({ error: "Failed to fetch posts." }, { status: 500 });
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
      postId?: unknown;
      commentId?: unknown;
      reason?: unknown;
    }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const action = typeof body.action === "string" ? body.action.toUpperCase() : "";
    const postId = typeof body.postId === "string" ? body.postId.trim() : "";
    const commentId = typeof body.commentId === "string" ? body.commentId.trim() : "";
    const cleanReason = safeTrim(body.reason, 300);

    if (action === "HIDE_POST" || action === "RESTORE_POST" || action === "DELETE_POST") {
      if (!postId) {
        return NextResponse.json({ error: "Post ID is required." }, { status: 400 });
      }
      const post = await prisma.post.findUnique({ where: { id: postId } });
      if (!post) {
        return NextResponse.json({ error: "Post not found." }, { status: 404 });
      }

      if (action === "DELETE_POST") {
        await prisma.$transaction(async (tx) => {
          await tx.post.delete({ where: { id: postId } });
          await tx.moderationAuditLog.create({
            data: {
              adminId: currentUser.id,
              action: "DELETE_POST",
              targetType: "POST",
              targetId: postId,
              reason: cleanReason || `Permanently deleted post (${post.content.slice(0, 60)})`,
            },
          });
        });
        return NextResponse.json({ success: true, message: "Post permanently deleted." });
      }

      const nextHidden = action === "HIDE_POST";
      await prisma.$transaction(async (tx) => {
        await tx.post.update({ where: { id: postId }, data: { isHidden: nextHidden } });
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action,
            targetType: "POST",
            targetId: postId,
            reason: cleanReason || (nextHidden ? "Hidden post from public feed" : "Restored post to public feed"),
          },
        });
      });
      return NextResponse.json({
        success: true,
        isHidden: nextHidden,
        message: nextHidden ? "Post hidden from feed." : "Post restored to feed.",
      });
    }

    if (action === "HIDE_COMMENT" || action === "RESTORE_COMMENT" || action === "DELETE_COMMENT") {
      if (!commentId) {
        return NextResponse.json({ error: "Comment ID is required." }, { status: 400 });
      }
      const comment = await prisma.comment.findUnique({ where: { id: commentId } });
      if (!comment) {
        return NextResponse.json({ error: "Comment not found." }, { status: 404 });
      }

      if (action === "DELETE_COMMENT") {
        await prisma.$transaction(async (tx) => {
          await tx.comment.delete({ where: { id: commentId } });
          await tx.moderationAuditLog.create({
            data: {
              adminId: currentUser.id,
              action: "DELETE_COMMENT",
              targetType: "COMMENT",
              targetId: commentId,
              reason: cleanReason || `Deleted comment (${comment.content.slice(0, 60)})`,
            },
          });
        });
        return NextResponse.json({ success: true, message: "Comment permanently deleted." });
      }

      const nextHidden = action === "HIDE_COMMENT";
      await prisma.$transaction(async (tx) => {
        await tx.comment.update({ where: { id: commentId }, data: { isHidden: nextHidden } });
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action,
            targetType: "COMMENT",
            targetId: commentId,
            reason: cleanReason || (nextHidden ? "Hidden comment" : "Restored comment"),
          },
        });
      });
      return NextResponse.json({
        success: true,
        isHidden: nextHidden,
        message: nextHidden ? "Comment hidden." : "Comment restored.",
      });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("Admin posts POST error:", error);
    return NextResponse.json({ error: "Failed to moderate content." }, { status: 500 });
  }
}
