import crypto from "crypto";

/**
 * Safely parse a JSON request body. Returns null if the body is missing,
 * malformed, or not a plain JSON object.
 */
export async function safeParseJson<T = Record<string, unknown>>(
  req: Request
): Promise<T | null> {
  try {
    const data = await req.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return null;
    }
    return data as T;
  } catch {
    return null;
  }
}

/**
 * Validate that a URL uses only http: or https: and is well-formed.
 * Blocks javascript:, data:, vbscript:, file:, etc.
 */
export function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Sanitize a social links object, allowing only known platforms and safe HTTP(S) URLs.
 */
export function sanitizeSocialLinks(raw: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return result;
  }
  const allowed = ["github", "linkedin", "instagram", "twitter"];
  const record = raw as Record<string, unknown>;
  for (const key of allowed) {
    const clean = sanitizeHttpUrl(record[key]);
    if (clean) {
      result[key] = clean;
    }
  }
  return result;
}

/**
 * Validate that an avatar URL is a safe raster data URL, a legacy local upload path, or an HTTP(S) URL.
 * Strictly blocks SVG, HTML, and non-raster protocols.
 */
export function sanitizeAvatarUrl(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Allow safe raster base64 data URLs stored directly in database (max ~500KB binary => ~700k chars)
  if (trimmed.startsWith("data:image/")) {
    if (trimmed.length > 700_000) return null;
    const match = trimmed.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return null;
    try {
      const buf = Buffer.from(match[2].slice(0, 64), "base64");
      if (!detectImageExtensionFromBytes(buf)) return null;
    } catch {
      return null;
    }
    return trimmed;
  }

  if (trimmed.length > 500) return null;
  if (trimmed.startsWith("/uploads/avatars/")) {
    const filename = trimmed.slice("/uploads/avatars/".length);
    if (/^[a-zA-Z0-9._-]+$/.test(filename) && !filename.includes("..")) {
      return `/uploads/avatars/${filename}`;
    }
    return null;
  }
  return sanitizeHttpUrl(trimmed);
}

/**
 * Verify that the uploaded image buffer actually matches a supported raster image signature.
 */
export function detectImageExtensionFromBytes(buffer: Buffer): "jpg" | "png" | "gif" | "webp" | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }
  // GIF: GIF87a or GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return "gif";
  }
  // WebP: RIFF????WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "webp";
  }
  return null;
}

/**
 * Constant-time string comparison for hashed tokens/recovery keys.
 */
export function safeEqualHex(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Reject cross-origin cookie-authenticated state-changing requests when an Origin header is sent.
 */
export function verifySameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const forwardedHost = req.headers.get("x-forwarded-host");
  const host = (forwardedHost || req.headers.get("host") || "").split(",")[0].trim().toLowerCase();
  if (!host) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    return originHost === host;
  } catch {
    return false;
  }
}

/**
 * Trim and cap a string value cleanly. Returns empty string if non-string.
 */
export function safeTrim(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw.trim().slice(0, maxLen);
}
