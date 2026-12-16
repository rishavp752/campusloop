import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";

    let avatarUrl = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;

      if (!file) {
        return NextResponse.json({ error: "No image file provided." }, { status: 400 });
      }

      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        return NextResponse.json(
          { error: "Invalid file format. Please upload a JPEG, PNG, or WebP image." },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: "Image size exceeds the 5MB limit. Please choose a smaller image." },
          { status: 400 }
        );
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      // Ensure upload directory exists
      const uploadsDir = path.join(process.cwd(), "public", "uploads", "avatars");
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
      const filename = `avatar-${user.id}-${Date.now()}.${ext}`;
      const filePath = path.join(uploadsDir, filename);

      await fs.promises.writeFile(filePath, buffer);
      avatarUrl = `/uploads/avatars/${filename}`;
    } else if (contentType.includes("application/json")) {
      const body = await req.json();
      const { dataUrl } = body;

      if (!dataUrl || typeof dataUrl !== "string") {
        return NextResponse.json({ error: "Invalid image data." }, { status: 400 });
      }

      // Validate base64 data URL
      const matches = dataUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (!matches || matches.length !== 3) {
        return NextResponse.json({ error: "Invalid image payload." }, { status: 400 });
      }

      const mimeType = matches[1];
      if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
        return NextResponse.json(
          { error: "Invalid image format. Allowed: JPEG, PNG, WebP." },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(matches[2], "base64");
      if (buffer.length > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: "Image size exceeds the 5MB limit." },
          { status: 400 }
        );
      }

      const uploadsDir = path.join(process.cwd(), "public", "uploads", "avatars");
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      const ext = mimeType.split("/")[1]?.replace("jpeg", "jpg") || "png";
      const filename = `avatar-${user.id}-${Date.now()}.${ext}`;
      const filePath = path.join(uploadsDir, filename);

      await fs.promises.writeFile(filePath, buffer);
      avatarUrl = `/uploads/avatars/${filename}`;
    } else {
      return NextResponse.json({ error: "Unsupported content type." }, { status: 400 });
    }

    // Update database
    const updatedProfile = await prisma.userProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        displayName: user.username,
        avatarUrl,
      },
      update: {
        avatarUrl,
      },
    });

    return NextResponse.json({
      success: true,
      avatarUrl,
      profile: updatedProfile,
      message: "Profile photo updated successfully.",
    });
  } catch (error) {
    console.error("Avatar upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload profile photo." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const currentProfile = await prisma.userProfile.findUnique({
      where: { userId: user.id },
    });

    // If there was an existing local file, clean it up safely
    if (currentProfile?.avatarUrl && currentProfile.avatarUrl.startsWith("/uploads/avatars/")) {
      try {
        const existingPath = path.join(process.cwd(), "public", currentProfile.avatarUrl);
        if (fs.existsSync(existingPath)) {
          fs.unlinkSync(existingPath);
        }
      } catch (err) {
        console.warn("Could not delete old avatar file:", err);
      }
    }

    const updatedProfile = await prisma.userProfile.update({
      where: { userId: user.id },
      data: {
        avatarUrl: null,
      },
    });

    return NextResponse.json({
      success: true,
      avatarUrl: null,
      profile: updatedProfile,
      message: "Profile photo removed.",
    });
  } catch (error) {
    console.error("Avatar delete error:", error);
    return NextResponse.json(
      { error: "Failed to remove profile photo." },
      { status: 500 }
    );
  }
}
