"use client";

import { useState } from "react";
import { cn } from "@/frontend/lib/cn";

type AvatarProps = {
  avatarUrl: string | null;
  fullName: string | null;
  email: string | null;
  className?: string;
};

/** The member's picture, or a circle with the first letter of their name (or email). */
export function Avatar({ avatarUrl, fullName, email, className }: AvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = !!avatarUrl && avatarUrl.startsWith("https://") && failedUrl !== avatarUrl;
  const letter = (fullName?.trim() || email?.trim() || "?").charAt(0).toUpperCase();

  return (
    <span
      className={cn(
        "relative inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-cream text-body font-semibold text-green-dark",
        className,
      )}
    >
      {showImage ? (
        // A plain <img>: provider pictures (Google) come from arbitrary hosts, and they refuse
        // requests that send a referrer, so the image optimiser cannot be used here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(avatarUrl)}
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{letter}</span>
      )}
    </span>
  );
}
