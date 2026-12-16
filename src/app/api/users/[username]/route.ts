import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculateRating } from "@/lib/utils";

export async function GET(
  req: Request,
  { params }: { params: { username: string } }
) {
  try {
    const rawUsername = params.username.toLowerCase();
    const currentUser = await getCurrentUser();

    const targetUser = await prisma.user.findUnique({
      where: { username: rawUsername },
      include: {
        profile: true,
      },
    });

    if (!targetUser || targetUser.status === "SUSPENDED") {
      return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
    }

    const [greenCount, redCount, secretLoverCount] = await Promise.all([
      prisma.vote.count({
        where: { targetUserId: targetUser.id, type: "GREEN" },
      }),
      prisma.vote.count({
        where: { targetUserId: targetUser.id, type: "RED" },
      }),
      prisma.secretLover.count({
        where: { recipientId: targetUser.id },
      }),
    ]);

    const rating = calculateRating(greenCount, redCount);

    let userVote: "GREEN" | "RED" | null = null;
    let hasSentSecretLover = false;
    let connectionStatus: "NONE" | "PENDING_SENT" | "PENDING_RECEIVED" | "CONNECTED" = "NONE";
    const isSelf = currentUser?.id === targetUser.id;

    if (currentUser && !isSelf) {
      const [vote, secretLover, connection, sentReq, recReq] = await Promise.all([
        prisma.vote.findUnique({
          where: {
            voterId_targetUserId: {
              voterId: currentUser.id,
              targetUserId: targetUser.id,
            },
          },
        }),
        prisma.secretLover.findUnique({
          where: {
            senderId_recipientId: {
              senderId: currentUser.id,
              recipientId: targetUser.id,
            },
          },
        }),
        prisma.connection.findFirst({
          where: {
            OR: [
              { userAId: currentUser.id, userBId: targetUser.id },
              { userAId: targetUser.id, userBId: currentUser.id },
            ],
          },
        }),
        prisma.connectionRequest.findUnique({
          where: {
            senderId_receiverId: {
              senderId: currentUser.id,
              receiverId: targetUser.id,
            },
          },
        }),
        prisma.connectionRequest.findUnique({
          where: {
            senderId_receiverId: {
              senderId: targetUser.id,
              receiverId: currentUser.id,
            },
          },
        }),
      ]);

      if (vote) userVote = vote.type as "GREEN" | "RED";
      if (secretLover) hasSentSecretLover = true;

      if (connection) {
        connectionStatus = "CONNECTED";
      } else if (sentReq && sentReq.status === "PENDING") {
        connectionStatus = "PENDING_SENT";
      } else if (recReq && recReq.status === "PENDING") {
        connectionStatus = "PENDING_RECEIVED";
      }
    }

    // Parse interests & skills safely
    let parsedInterests: string[] = [];
    let parsedSkills: string[] = [];
    let parsedSocials: Record<string, string> = {};

    try {
      parsedInterests = JSON.parse(targetUser.profile?.interests || "[]");
    } catch {}
    try {
      parsedSkills = JSON.parse(targetUser.profile?.skills || "[]");
    } catch {}
    try {
      parsedSocials = JSON.parse(targetUser.profile?.socialLinks || "{}");
    } catch {}

    return NextResponse.json({
      student: {
        id: targetUser.id,
        username: targetUser.username,
        displayName: targetUser.profile?.displayName || targetUser.username,
        bio: targetUser.profile?.bio,
        college: targetUser.profile?.college || "Asansol Engineering College",
        department: targetUser.profile?.showDepartment ? targetUser.profile?.department : null,
        academicYear: targetUser.profile?.showYear ? targetUser.profile?.academicYear : null,
        interests: targetUser.profile?.showInterests ? parsedInterests : [],
        skills: targetUser.profile?.showSkills ? parsedSkills : [],
        socialLinks: targetUser.profile?.showSocials ? parsedSocials : {},
        avatarUrl: targetUser.profile?.avatarUrl,
        createdAt: targetUser.createdAt,
        membershipStatus: targetUser.collegeMembershipStatus,
      },
      stats: {
        ...rating,
        secretLoverCount,
      },
      viewerState: {
        isAuthenticated: !!currentUser,
        isSelf,
        userVote,
        hasSentSecretLover,
        connectionStatus,
      },
    });
  } catch (error) {
    console.error("Profile GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch student profile." },
      { status: 500 }
    );
  }
}
