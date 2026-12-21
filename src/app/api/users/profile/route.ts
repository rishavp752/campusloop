import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  safeParseJson,
  safeTrim,
  sanitizeAvatarUrl,
  sanitizeSocialLinks,
  verifySameOrigin,
} from "@/lib/security";
import { invalidateServerCache } from "@/lib/server-cache";

function sanitizeStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => safeTrim(item, 30))
    .filter((item) => item.length > 0)
    .slice(0, 12);
}

export async function PUT(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await safeParseJson<Record<string, unknown>>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const displayName = body.displayName !== undefined ? safeTrim(body.displayName, 60) : undefined;
    if (body.displayName !== undefined && !displayName) {
      return NextResponse.json({ error: "Display name cannot be empty." }, { status: 400 });
    }

    const bio = body.bio !== undefined ? (safeTrim(body.bio, 300) || null) : undefined;
    const college = body.college !== undefined ? safeTrim(body.college, 100) : undefined;
    const department = body.department !== undefined ? safeTrim(body.department, 80) : undefined;
    const academicYear = body.academicYear !== undefined ? safeTrim(body.academicYear, 40) : undefined;
    const interests = body.interests !== undefined ? sanitizeStringList(body.interests) : undefined;
    const skills = body.skills !== undefined ? sanitizeStringList(body.skills) : undefined;
    const socialLinks = body.socialLinks !== undefined ? sanitizeSocialLinks(body.socialLinks) : undefined;
    const avatarUrl = body.avatarUrl !== undefined ? sanitizeAvatarUrl(body.avatarUrl) : undefined;

    const showDepartment = typeof body.showDepartment === "boolean" ? body.showDepartment : undefined;
    const showYear = typeof body.showYear === "boolean" ? body.showYear : undefined;
    const showInterests = typeof body.showInterests === "boolean" ? body.showInterests : undefined;
    const showSkills = typeof body.showSkills === "boolean" ? body.showSkills : undefined;
    const showSocials = typeof body.showSocials === "boolean" ? body.showSocials : undefined;

    const updatedProfile = await prisma.userProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        displayName: displayName || user.username,
        bio: bio ?? null,
        college: college || "Hive Member",
        department: department || "Computer Science & Engineering",
        academicYear: academicYear || "1st Year",
        interests: JSON.stringify(interests || []),
        skills: JSON.stringify(skills || []),
        socialLinks: JSON.stringify(socialLinks || {}),
        avatarUrl: avatarUrl ?? null,
        showDepartment: showDepartment ?? true,
        showYear: showYear ?? true,
        showInterests: showInterests ?? true,
        showSkills: showSkills ?? true,
        showSocials: showSocials ?? true,
      },
      update: {
        ...(displayName && { displayName }),
        ...(bio !== undefined && { bio }),
        ...(college && { college }),
        ...(department && { department }),
        ...(academicYear && { academicYear }),
        ...(interests !== undefined && { interests: JSON.stringify(interests) }),
        ...(skills !== undefined && { skills: JSON.stringify(skills) }),
        ...(socialLinks !== undefined && { socialLinks: JSON.stringify(socialLinks) }),
        ...(avatarUrl !== undefined && { avatarUrl }),
        ...(showDepartment !== undefined && { showDepartment }),
        ...(showYear !== undefined && { showYear }),
        ...(showInterests !== undefined && { showInterests }),
        ...(showSkills !== undefined && { showSkills }),
        ...(showSocials !== undefined && { showSocials }),
      },
    });

    invalidateServerCache("discover:");
    invalidateServerCache("leaderboard:");

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully.",
      profile: updatedProfile,
    });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}
