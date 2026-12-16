import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { targetType, targetId, reason } = await req.json();
    if (!targetType || !targetId || !reason) {
      return NextResponse.json({ error: "Missing required report fields." }, { status: 400 });
    }

    const report = await prisma.report.create({
      data: {
        reporterId: currentUser.id,
        targetType,
        targetId,
        reason: reason.trim(),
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
