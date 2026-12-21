"use client";

import React, { useState, useRef, useEffect } from "react";
import { Camera, Trash2, Upload, AlertCircle, Check, Loader2 } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { useAuth } from "@/context/AuthContext";

interface AvatarUploadProps {
  currentAvatarUrl?: string | null;
  displayName: string;
  username: string;
  onAvatarUpdated?: (newUrl: string | null) => void;
}

const MAX_AVATAR_DIM = 256;
const MAX_COMPRESSED_DATA_URL_LEN = 650_000;

async function compressImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not read image."));
      image.src = objectUrl;
    });

    const srcSize = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = Math.max(0, (img.naturalWidth - srcSize) / 2);
    const sy = Math.max(0, (img.naturalHeight - srcSize) / 2);
    const targetSize = Math.min(MAX_AVATAR_DIM, srcSize || MAX_AVATAR_DIM);

    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable.");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, srcSize, srcSize, 0, 0, targetSize, targetSize);

    let dataUrl = canvas.toDataURL("image/webp", 0.82);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    }
    if (dataUrl.length > MAX_COMPRESSED_DATA_URL_LEN) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.65);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function AvatarUpload({
  currentAvatarUrl,
  displayName,
  username,
  onAvatarUpdated,
}: AvatarUploadProps) {
  const { refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmDelete(false);
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!validTypes.includes(file.type)) {
      setErrorMessage("Please select a valid image file (JPEG, PNG, GIF, or WebP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("Image exceeds 5MB size limit. Please choose a smaller photo.");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
  };

  const handleUpload = async () => {
    if (!selectedFile || isUploading) return;

    setIsUploading(true);
    setErrorMessage(null);

    try {
      const dataUrl = await compressImageToDataUrl(selectedFile);

      const res = await fetch("/api/users/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(data?.error || "Failed to upload photo.");
      } else {
        setSuccessMessage("Profile photo updated!");
        setSelectedFile(null);
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
        }
        setPreviewUrl(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
        await refreshUser();
        if (onAvatarUpdated) {
          onAvatarUpdated(data?.avatarUrl ?? null);
        }
        setTimeout(() => setSuccessMessage(null), 3500);
      }
    } catch {
      setErrorMessage("Could not process or upload image. Please try another photo.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleCancelPreview = () => {
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setErrorMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDeleteAvatar = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/users/avatar", {
        method: "DELETE",
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(data?.error || "Failed to remove photo.");
      } else {
        setSuccessMessage("Profile photo removed.");
        setConfirmDelete(false);
        setSelectedFile(null);
        setPreviewUrl(null);
        await refreshUser();
        if (onAvatarUpdated) {
          onAvatarUpdated(null);
        }
        setTimeout(() => setSuccessMessage(null), 3000);
      }
    } catch {
      setErrorMessage("Network error. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const displaySrc = previewUrl || currentAvatarUrl;
  const hasCustomAvatar = !!currentAvatarUrl && !currentAvatarUrl.includes("dicebear");

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-[20px] bg-input-bg border border-input-border">
      <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
        <div className="relative rounded-full ring-2 ring-primary/20 group-hover:ring-primary/60 transition-all p-1">
          <Avatar
            name={displayName}
            username={username}
            src={displaySrc}
            size="xl"
            className="w-20 h-20"
          />
          <div className="absolute inset-1 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity backdrop-blur-[2px]">
            <Camera className="w-5 h-5 mb-0.5" />
            <span className="text-[9px] font-medium tracking-tight">Change</span>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      <div className="flex-1 flex flex-col gap-2 text-center sm:text-left">
        <div>
          <h3 className="font-sora font-semibold text-sm text-text">
            Profile Photo
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Accepts JPEG, PNG, GIF, or WebP up to 5MB. Automatically compressed for fast loading.
          </p>
        </div>

        {errorMessage && (
          <div className="flex items-center gap-1.5 text-xs text-coral">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="flex items-center gap-1.5 text-xs text-green">
            <Check className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <div className="flex items-center gap-2 pt-1 flex-wrap justify-center sm:justify-start">
          {previewUrl ? (
            <>
              <button
                type="button"
                onClick={handleUpload}
                disabled={isUploading}
                className="px-4 py-2 rounded-full bg-primary text-on-primary text-xs font-medium hover:opacity-95 disabled:opacity-50 transition-all flex items-center gap-1.5 shadow-sm"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    <span>Save Photo</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleCancelPreview}
                disabled={isUploading}
                className="px-3.5 py-2 rounded-full border border-border text-xs text-muted hover:text-text hover:border-primary/40 transition-colors"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-full bg-soft border border-border hover:border-primary/50 text-xs font-medium text-text hover:text-primary transition-all flex items-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Upload Photo</span>
              </button>

              {hasCustomAvatar && !confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={isDeleting}
                  className="px-3.5 py-2 rounded-full border border-coral/30 hover:bg-coral/10 text-xs text-coral transition-colors flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}

              {hasCustomAvatar && confirmDelete && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDeleteAvatar}
                    disabled={isDeleting}
                    className="px-3.5 py-2 rounded-full bg-coral text-white text-xs font-medium hover:opacity-90 disabled:opacity-50 transition-colors flex items-center gap-1.5"
                  >
                    {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Confirm remove</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={isDeleting}
                    className="px-3 py-2 rounded-full border border-border text-xs text-muted hover:text-text transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
