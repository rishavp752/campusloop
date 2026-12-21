import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";
import { maskProfanity } from "@/lib/profanity";
import { invalidateServerCache } from "@/lib/server-cache";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const comments = await prisma.comment.findMany({
      where: { postId: params.id, isHidden: false },
      orderBy: { createdAt: "asc" },
      include: {
        author: {
          select: {
            username: true,
            profile: {
              select: {
                displayName: true,
                avatarUrl: true,
                department: true,
              },
            },
          },
        },
      },
    });

    const formatted = comments.map((c) => ({
      id: c.id,
      content: maskProfanity(c.content).text,
      createdAt: c.createdAt,
      author: {
        username: c.author.username,
        displayName: c.author.profile?.displayName || c.author.username,
        avatarUrl: c.author.profile?.avatarUrl,
        department: c.author.profile?.department,
      },
    }));

    return NextResponse.json({ comments: formatted });
  } catch (error) {
    console.error("Comments GET error:", error);
    return NextResponse.json({ error: "Failed to fetch comments." }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Only signed-in students can comment." },
        { status: 401 }
      );
    }

    const body = await safeParseJson<{ content?: unknown }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    const { content } = body;
    if (!content || typeof content !== "string" || content.trim().length === 0) {
      return NextResponse.json({ error: "Comment cannot be empty." }, { status: 400 });
    }

    if (content.trim().length > 1000) {
      return NextResponse.json({ error: "Comment exceeds the 1,000 character limit." }, { status: 400 });
    }

    const maskedComment = maskProfanity(content.trim());

    const post = await prisma.post.findUnique({
      where: { id: params.id },
    });

    if (!post || post.isHidden) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const comment = await prisma.comment.create({
      data: {
        postId: post.id,
        authorId: currentUser.id,
        content: maskedComment.text,
      },
      include: {
        author: {
          select: {
            username: true,
            profile: {
              select: {
                displayName: true,
                avatarUrl: true,
                department: true,
              },
            },
          },
        },
      },
    });

    invalidateServerCache("posts:");

    // Notify post author without blocking comment response
    if (post.authorId !== currentUser.id) {
      void prisma.notification
        .create({
          data: {
            userId: post.authorId,
            type: "POST_COMMENT",
            title: "New Comment on Your Post",
            message: `${currentUser.profile?.displayName || currentUser.username} commented on your campus discussion.`,
            link: "/anonymous",
          },
        })
        .catch(() => {});
    }

    return NextResponse.json({
      success: true,
      comment: {
        id: comment.id,
        content: comment.content,
        createdAt: comment.createdAt,
        author: {
          username: comment.author.username,
          displayName: comment.author.profile?.displayName || comment.author.username,
          avatarUrl: comment.author.profile?.avatarUrl,
          department: comment.author.profile?.department,
        },
      },
    });
  } catch (error) {
    console.error("Comment POST error:", error);
    return NextResponse.json({ error: "Failed to add comment." }, { status: 500 });
  }
}
