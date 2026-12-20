import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  detectImageExtensionFromBytes,
  safeParseJson,
  verifySameOrigin,
} from "@/lib/security";
export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
// Avatars are stored inline in the database because serverless filesystems are read-only.
const MAX_FILE_SIZE = 2 * 1024 * 1024;

const MIME_BY_EXTENSION = {
  jpg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
} as const;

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
          { error: "Image size exceeds the 2MB limit. Please choose a smaller image." },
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
          { error: "Image size exceeds the 2MB limit." },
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

    const avatarUrl = `data:${MIME_BY_EXTENSION[detectedExt]};base64,${buffer.toString("base64")}`;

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
