import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await req.json();
    const {
      displayName,
      bio,
      college,
      department,
      academicYear,
      interests,
      skills,
      socialLinks,
      avatarUrl,
      showDepartment,
      showYear,
      showInterests,
      showSkills,
      showSocials,
    } = body;

    const updatedProfile = await prisma.userProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        displayName: displayName || user.username,
        bio: bio || null,
        college: (typeof college === "string" && college.trim()) ? college.trim().slice(0, 100) : "CampusLoop Member",
        department: department || "Computer Science & Engineering",
        academicYear: academicYear || "1st Year",
        interests: JSON.stringify(interests || []),
        skills: JSON.stringify(skills || []),
        socialLinks: JSON.stringify(socialLinks || {}),
        avatarUrl: avatarUrl || null,
        showDepartment: showDepartment ?? true,
        showYear: showYear ?? true,
        showInterests: showInterests ?? true,
        showSkills: showSkills ?? true,
        showSocials: showSocials ?? true,
      },
      update: {
        ...(displayName && { displayName: displayName.trim() }),
        ...(bio !== undefined && { bio: bio?.trim() || null }),
        ...(typeof college === "string" && college.trim() && { college: college.trim().slice(0, 100) }),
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
