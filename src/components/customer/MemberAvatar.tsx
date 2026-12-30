"use client";

import React, { useState } from "react";
import { getMemberInitials } from "@/lib/customer-experience";

export interface MemberAvatarProps {
  name: string;
  avatarUrl?: string | null;
  initials?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
  showVerifiedRing?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<MemberAvatarProps["size"]>, string> = {
  xs: "w-6 h-6 text-[10px]",
  sm: "w-8 h-8 text-[11px]",
  md: "w-10 h-10 text-xs",
  lg: "w-14 h-14 text-base",
  xl: "w-20 h-20 text-xl",
};

export function MemberAvatar({
  name,
  avatarUrl,
  initials,
  size = "md",
  className = "",
  showVerifiedRing = false,
}: MemberAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const label = (initials || getMemberInitials(name)).slice(0, 2).toUpperCase();
  const hasImage = Boolean(avatarUrl) && !imgFailed;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden font-mono font-bold select-none bg-vx-surface-elevated text-vx-heading border ${
        showVerifiedRing ? "border-vx-accent ring-2 ring-vx-accent/25" : "border-vx-divider"
      } ${SIZE_CLASSES[size]} ${className}`}
      aria-label={name ? `${name} avatar` : "Member avatar"}
    >
      {hasImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl!}
          alt={name || "Member avatar"}
          className="w-full h-full object-cover"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span aria-hidden="true">{label}</span>
      )}
    </span>
  );
}
