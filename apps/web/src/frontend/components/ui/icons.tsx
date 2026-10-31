import type { SVGProps } from "react";
import { cn } from "@/frontend/lib/cn";

type IconProps = SVGProps<SVGSVGElement>;

/** Figma: Media/Placeholder > Image Icon (64x52). */
export function ImageIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 52"
      width={64}
      height={52}
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0 opacity-55", className)}
      {...props}
    >
      <path
        d="M56 2H8C4.68629 2 2 4.68629 2 8V44C2 47.3137 4.68629 50 8 50H56C59.3137 50 62 47.3137 62 44V8C62 4.68629 59.3137 2 56 2Z"
        className="stroke-cream"
        strokeWidth={2.5}
      />
      <path
        d="M45 21C47.7614 21 50 18.7614 50 16C50 13.2386 47.7614 11 45 11C42.2386 11 40 13.2386 40 16C40 18.7614 42.2386 21 45 21Z"
        className="fill-cream"
      />
      <path d="M4.5 47.5L22 26L33 38L41 30L59.5 47.5H4.5Z" className="fill-cream" />
    </svg>
  );
}

/** Figma: Icon/Arrow Tile (32, accent) and Icon/Arrow Tile Green (40, green). "cream" is a 32 tile with a green arrow. */
export function ArrowTile({
  tone = "accent",
  className,
  ...props
}: IconProps & { tone?: "accent" | "green" | "cream" }) {
  const size = tone === "green" ? 40 : 32;
  const offset = tone === "green" ? 4 : 0;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect
        width={size}
        height={size}
        rx={4}
        className={{ accent: "fill-accent", green: "fill-green", cream: "fill-cream" }[tone]}
      />
      <path
        d={`M${9 + offset} ${23 + offset}L${23 + offset} ${9 + offset}M${23 + offset} ${19.5 + offset}V${9 + offset}H${12.5 + offset}`}
        className={tone === "cream" ? "stroke-green" : "stroke-cream"}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Figma: Icon/Chevron Tile. Closed = filled green tile with a down chevron, open = outlined tile with an up chevron. */
export function ChevronTile({
  direction,
  className,
  ...props
}: IconProps & { direction: "down" | "up" }) {
  return (
    <svg
      viewBox="0 0 36 28"
      width={36}
      height={28}
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      {direction === "down" ? (
        <rect width={36} height={28} rx={4} className="fill-green" />
      ) : (
        <rect x={0.5} y={0.5} width={35} height={27} rx={3.5} className="stroke-cream" />
      )}
      <path
        d={direction === "down" ? "M10 10L18 18L26 10" : "M10 18L18 10L26 18"}
        className="stroke-cream"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Figma: Nav/Menu Button, Closed state. */
export function MenuLinesIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 72 48"
      width={72}
      height={48}
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M31 15H46M26 24H46M36 33H46"
        className="stroke-cream"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Figma: Nav/Menu Button, Open state. */
export function CloseIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 72 48"
      width={72}
      height={48}
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M27 15L45 33M45 15L27 33"
        className="stroke-cream"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Figma: Check (20, peach ring with a tick), used for the benefit lists. */
export function CheckCircleIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      width={20}
      height={20}
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path
        d="M10 19.25C15.1086 19.25 19.25 15.1086 19.25 10C19.25 4.89137 15.1086 0.75 10 0.75C4.89137 0.75 0.75 4.89137 0.75 10C0.75 15.1086 4.89137 19.25 10 19.25Z"
        className="stroke-accent-soft"
        strokeWidth={1.2}
      />
      <path
        d="M6 10.2L8.6 12.8L14 7.5"
        className="stroke-accent-soft"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const lineIcon = {
  viewBox: "0 0 28 28",
  width: 28,
  height: 28,
  fill: "none",
  "aria-hidden": true,
} as const;
const lineStroke = {
  className: "stroke-green",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Figma: Practitioner > Credential icon (mountains): training under Himalayan Gurus. */
export function MountainIcon({ className, ...props }: IconProps) {
  return (
    <svg {...lineIcon} className={cn("shrink-0", className)} {...props}>
      <path d="M3 22L10.5 9L15 16.5L18 12L25 22H3Z" {...lineStroke} />
    </svg>
  );
}

/** Figma: Practitioner > Credential icon (scroll): the Master's degree. */
export function ScrollIcon({ className, ...props }: IconProps) {
  return (
    <svg {...lineIcon} className={cn("shrink-0", className)} {...props}>
      <path d="M8 4H20C21.1 4 22 4.9 22 6V19.5C22 21.4 20.4 23 18.5 23H8" {...lineStroke} />
      <path d="M8 4C6.3 4 5 5.3 5 7V21C5 22.1 5.9 23 7 23C8.1 23 9 22.1 9 21V7" {...lineStroke} />
      <path d="M12 9H18M12 13H18" {...lineStroke} />
    </svg>
  );
}

/** Figma: Practitioner > Credential icon (leaf): a decade treating root causes. */
export function LeafIcon({ className, ...props }: IconProps) {
  return (
    <svg {...lineIcon} className={cn("shrink-0", className)} {...props}>
      <path d="M5 23C5 12 11 5 24 4C24 17 17 23 5 23Z" {...lineStroke} />
      <path d="M5 23L16 12" {...lineStroke} />
    </svg>
  );
}

/** Google "G" mark (brand colours are mandated by Google's branding guidelines). */
export function GoogleIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={20}
      height={20}
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
      />
    </svg>
  );
}

/** 24px line icons for the footer's social links. Paths from Lucide (ISC licence). */
function SocialIcon({ className, children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      {children}
    </svg>
  );
}

export function InstagramIcon(props: IconProps) {
  return (
    <SocialIcon {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <path d="M17.5 6.5h.01" />
    </SocialIcon>
  );
}

export function FacebookIcon(props: IconProps) {
  return (
    <SocialIcon {...props}>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </SocialIcon>
  );
}

export function LinkedInIcon(props: IconProps) {
  return (
    <SocialIcon {...props}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </SocialIcon>
  );
}

export function YouTubeIcon(props: IconProps) {
  return (
    <SocialIcon {...props}>
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3z" />
    </SocialIcon>
  );
}

const eyeIcon = {
  viewBox: "0 0 24 24",
  width: 24,
  height: 24,
  fill: "none",
  "aria-hidden": true,
} as const;
const eyeStroke = {
  className: "stroke-current",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Show-password toggle, password hidden: an open eye. */
export function EyeIcon({ className, ...props }: IconProps) {
  return (
    <svg {...eyeIcon} className={cn("shrink-0", className)} {...props}>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" {...eyeStroke} />
      <circle cx={12} cy={12} r={3} {...eyeStroke} />
    </svg>
  );
}

/** Show-password toggle, password shown: an eye with a slash. */
export function EyeOffIcon({ className, ...props }: IconProps) {
  return (
    <svg {...eyeIcon} className={cn("shrink-0", className)} {...props}>
      <path
        d="M9.9 5.2A9.6 9.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.1 6.6C3.7 8.3 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.5 4.5-1.2"
        {...eyeStroke}
      />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" {...eyeStroke} />
    </svg>
  );
}

/** An empty ring: a checklist item not met yet (the met one is CheckCircleIcon). */
export function CircleIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      width={20}
      height={20}
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      <circle cx={10} cy={10} r={9.25} className="stroke-cream/50" strokeWidth={1.2} />
    </svg>
  );
}

const outline = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

/** Phone handset, 18px line icon (menu contact bar). */
export function PhoneIcon({ className, ...props }: IconProps) {
  return (
    <svg
      {...outline}
      width={18}
      height={18}
      strokeWidth={1.8}
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
    </svg>
  );
}

/** Envelope, 18px line icon. */
export function MailIcon({ className, ...props }: IconProps) {
  return (
    <svg
      {...outline}
      width={18}
      height={18}
      strokeWidth={1.8}
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </svg>
  );
}

/** Clock, 18px line icon. */
export function ClockIcon({ className, ...props }: IconProps) {
  return (
    <svg
      {...outline}
      width={18}
      height={18}
      strokeWidth={1.8}
      className={cn("shrink-0", className)}
      {...props}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

/** Right arrow for calls to action. */
export function ArrowRightIcon({ className, ...props }: IconProps) {
  return (
    <svg
      {...outline}
      width={18}
      height={18}
      strokeWidth={2}
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/** Down chevron; turn it with `rotate-180` for the open state. */
export function ChevronDownIcon({ className, ...props }: IconProps) {
  return (
    <svg
      {...outline}
      width={20}
      height={20}
      strokeWidth={2}
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
