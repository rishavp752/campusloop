import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    const users = await prisma.user.findMany({
      where: {
        status: "ACTIVE",
        id: { not: user.id },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: {
        id: true,
        username: true,
        profile: {
          select: {
            displayName: true,
            avatarUrl: true,
            college: true,
            department: true,
          },
        },
      },
    });

    const filtered = users
      .filter((u) => {
        if (!q) return true;
        const name = (u.profile?.displayName || "").toLowerCase();
        const college = (u.profile?.college || "").toLowerCase();
        return (
          u.username.toLowerCase().includes(q) ||
          name.includes(q) ||
          college.includes(q)
        );
      })
      .slice(0, 20)
      .map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.profile?.displayName || u.username,
        avatarUrl: u.profile?.avatarUrl || null,
        college: u.profile?.college || "",
        department: u.profile?.department || "",
      }));

    return NextResponse.json({ users: filtered });
  } catch (error) {
    console.error("Group user search error:", error);
    return NextResponse.json({ error: "Failed to search users." }, { status: 500 });
  }
}
