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
import { invalidateServerCache } from "@/lib/server-cache";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_UPLOAD_SIZE = 5 * 1024 * 1024; // 5 MB raw upload accepted
const MAX_DB_AVATAR_BYTES = 500 * 1024; // 500 KB max stored in DB (client compresses to ~15-40KB)

const MIME_BY_EXTENSION = {
  jpg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
} as const;

function safeUnlinkLegacyLocalAvatar(avatarUrl: string | null | undefined): void {
  if (!avatarUrl || !avatarUrl.startsWith("/uploads/avatars/")) return;
  try {
    const uploadsDir = path.resolve(process.cwd(), "public", "uploads", "avatars");
    const filename = avatarUrl.slice("/uploads/avatars/".length);
    if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename) || filename.includes("..")) {
      return;
    }
    const resolved = path.resolve(uploadsDir, filename);
    if (!resolved.startsWith(uploadsDir + path.sep)) return;
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch {
    // Ignore on read-only serverless filesystems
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

      if (file.size > MAX_UPLOAD_SIZE) {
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

      const matches = body.dataUrl.match(/^data:([A-Za-z-+\/]+);base64,([A-Za-z0-9+/=\s]+)$/);
      if (!matches || matches.length !== 3) {
        return NextResponse.json({ error: "Invalid image payload." }, { status: 400 });
      }

      const mimeType = matches[1].toLowerCase();
      if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
        return NextResponse.json(
          { error: "Invalid image format. Allowed: JPEG, PNG, GIF, WebP." },
          { status: 400 }
        );
      }

      buffer = Buffer.from(matches[2].replace(/\s+/g, ""), "base64");
      if (buffer.length > MAX_UPLOAD_SIZE) {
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

    // Keep stored DB avatars compact so directory/feed/chat payloads remain blazingly fast
    if (buffer.length > MAX_DB_AVATAR_BYTES) {
      return NextResponse.json(
        { error: "Compressed image is too large (max 500KB). Please choose a smaller photo." },
        { status: 400 }
      );
    }

    const previousProfile = await prisma.userProfile.findUnique({
      where: { userId: user.id },
      select: { avatarUrl: true },
    });

    const avatarUrl = `data:${MIME_BY_EXTENSION[detectedExt]};base64,${buffer.toString("base64")}`;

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

    if (previousProfile?.avatarUrl?.startsWith("/uploads/avatars/")) {
      safeUnlinkLegacyLocalAvatar(previousProfile.avatarUrl);
    }

    invalidateServerCache("discover:");
    invalidateServerCache("leaderboard:");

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

    safeUnlinkLegacyLocalAvatar(currentProfile.avatarUrl);

    const updatedProfile = await prisma.userProfile.update({
      where: { userId: user.id },
      data: {
        avatarUrl: null,
      },
    });

    invalidateServerCache("discover:");
    invalidateServerCache("leaderboard:");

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
