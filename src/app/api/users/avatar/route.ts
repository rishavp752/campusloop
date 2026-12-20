import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  detectImageExtensionFromBytes,
  safeParseJson,
  verifySameOrigin,
} from "@/lib/security";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

function getUploadsDir(): string {
  return path.resolve(process.cwd(), "public", "uploads", "avatars");
}

function safeUnlinkLocalAvatar(avatarUrl: string | null | undefined): void {
  if (!avatarUrl || !avatarUrl.startsWith("/uploads/avatars/")) return;
  try {
    const uploadsDir = getUploadsDir();
    const filename = avatarUrl.slice("/uploads/avatars/".length);
    if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename) || filename.includes("..")) {
      return;
    }
    const resolved = path.resolve(uploadsDir, filename);
    if (!resolved.startsWith(uploadsDir + path.sep)) return;
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch (err) {
    console.warn("Could not delete old avatar file:", err);
  }
}

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";
    let buffer: Buffer;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");

      if (!file || typeof file === "string") {
        return NextResponse.json({ error: "No image file provided." }, { status: 400 });
      }

      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        return NextResponse.json(
          { error: "Invalid file format. Please upload a JPEG, PNG, GIF, or WebP image." },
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
      buffer = Buffer.from(bytes);
    } else if (contentType.includes("application/json")) {
      const body = await safeParseJson<{ dataUrl?: unknown }>(req);
      if (!body || typeof body.dataUrl !== "string") {
        return NextResponse.json({ error: "Invalid image data." }, { status: 400 });
      }

      // Validate base64 data URL
      const matches = body.dataUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (!matches || matches.length !== 3) {
        return NextResponse.json({ error: "Invalid image payload." }, { status: 400 });
      }

      const mimeType = matches[1];
      if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
        return NextResponse.json(
          { error: "Invalid image format. Allowed: JPEG, PNG, GIF, WebP." },
          { status: 400 }
        );
      }

      buffer = Buffer.from(matches[2], "base64");
      if (buffer.length > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: "Image size exceeds the 5MB limit." },
          { status: 400 }
        );
      }
    } else {
      return NextResponse.json({ error: "Unsupported content type." }, { status: 400 });
    }

    // Verify actual image file signature (prevents disguised HTML/SVG/script uploads)
    const detectedExt = detectImageExtensionFromBytes(buffer);
    if (!detectedExt) {
      return NextResponse.json(
        { error: "File contents do not match a valid JPEG, PNG, GIF, or WebP image." },
        { status: 400 }
      );
    }

    const uploadsDir = getUploadsDir();
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const previousProfile = await prisma.userProfile.findUnique({
      where: { userId: user.id },
      select: { avatarUrl: true },
    });

    const filename = `avatar-${user.id}-${Date.now()}.${detectedExt}`;
    const filePath = path.resolve(uploadsDir, filename);
    if (!filePath.startsWith(uploadsDir + path.sep)) {
      return NextResponse.json({ error: "Invalid upload path." }, { status: 400 });
    }

    await fs.promises.writeFile(filePath, buffer);
    const avatarUrl = `/uploads/avatars/${filename}`;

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

    // Clean up replaced local avatar file to avoid disk buildup
    if (previousProfile?.avatarUrl && previousProfile.avatarUrl !== avatarUrl) {
      safeUnlinkLocalAvatar(previousProfile.avatarUrl);
    }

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

export async function DELETE(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const currentProfile = await prisma.userProfile.findUnique({
      where: { userId: user.id },
    });

    if (!currentProfile) {
      return NextResponse.json({
        success: true,
        avatarUrl: null,
        message: "Profile photo removed.",
      });
    }

    safeUnlinkLocalAvatar(currentProfile.avatarUrl);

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
