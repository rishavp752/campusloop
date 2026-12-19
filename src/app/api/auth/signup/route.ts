import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  hashPassword,
  generateRecoveryKey,
  hashRecoveryKey,
  createSession,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      username,
      password,
      displayName,
      college,
      department,
      academicYear,
      acceptTerms,
    } = body;

    // Validate acceptance of public visibility & guidelines
    if (!acceptTerms) {
      return NextResponse.json(
        { error: "You must accept the community guidelines and public visibility notice." },
        { status: 400 }
      );
    }

    // Validate username
    if (!username || typeof username !== "string") {
      return NextResponse.json({ error: "Username is required." }, { status: 400 });
    }

    const cleanUsername = username.trim().toLowerCase().replace(/^@/, "");
    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      return NextResponse.json(
        { error: "Username must be 3-20 characters long and contain only letters, numbers, and underscores." },
        { status: 400 }
      );
    }

    // Validate password
    if (!password || typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    // Check if username is already taken
    const existingUser = await prisma.user.findUnique({
      where: { username: cleanUsername },
    });
    if (existingUser) {
      return NextResponse.json(
        { error: "Username is already taken. Please choose another." },
        { status: 409 }
      );
    }

    // Hash password & generate recovery key
    const passwordHash = await hashPassword(password);
    const rawRecoveryKey = generateRecoveryKey();
    const recoveryKeyHash = hashRecoveryKey(rawRecoveryKey);

    // Profile details
    const finalDisplayName = displayName?.trim() || cleanUsername;
    const finalCollege =
      typeof college === "string" && college.trim()
        ? college.trim().slice(0, 100)
        : "Independent Campus";
    const finalDept = department?.trim() || "Computer Science & Engineering";
    const finalYear = academicYear?.trim() || "1st Year";

    // Transaction to create User, Profile, Settings
    const newUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: cleanUsername,
          passwordHash,
          recoveryKeyHash,
          role: "STUDENT",
          status: "ACTIVE",
          collegeMembershipStatus: "VERIFIED_STUDENT",
          profile: {
            create: {
              displayName: finalDisplayName,
              college: finalCollege,
              department: finalDept,
              academicYear: finalYear,
              avatarUrl: null,
              interests: JSON.stringify(["Campus Life", "Tech", "Community"]),
              skills: JSON.stringify([]),
              socialLinks: JSON.stringify({}),
              isPublic: true,
            },
          },
          settings: {
            create: {
              allowSecretLovers: true,
              allowAnonymousMessages: true,
              notifyOnVotes: true,
              notifyOnSecretLover: true,
              notifyOnConnections: true,
              notifyOnComments: true,
            },
          },
        },
        include: {
          profile: true,
        },
      });

      // Welcome Notification
      await tx.notification.create({
        data: {
          userId: user.id,
          type: "SYSTEM",
          title: "Welcome to CampusLoop!",
          message: "Your student account is live. Explore profiles across campuses, set your bio, and join the conversation.",
          link: `/u/${user.username}`,
        },
      });

      return user;
    });

    // Create session and set cookie
    await createSession(newUser.id);

    return NextResponse.json(
      {
        success: true,
        message: "Account created successfully.",
        user: {
          id: newUser.id,
          username: newUser.username,
          role: newUser.role,
          status: newUser.status,
          collegeMembershipStatus: newUser.collegeMembershipStatus,
          createdAt: newUser.createdAt,
          displayName: newUser.profile?.displayName,
          avatarUrl: newUser.profile?.avatarUrl,
          profile: newUser.profile,
        },
        // Raw recovery key is returned EXACTLY ONCE here for user backup
        recoveryKey: rawRecoveryKey,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while creating your account." },
      { status: 500 }
    );
  }
}
