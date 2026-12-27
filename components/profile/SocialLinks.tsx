import React from "react";

export function InstagramIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="2" />
      <circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function FacebookIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.87.24-1.46 1.5-1.46h1.6V4.95c-.28-.04-1.24-.12-2.36-.12-2.33 0-3.94 1.42-3.94 4.04V11H7.6v3h2.7v8h3.2z" />
    </svg>
  );
}

export function XIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function LinkedInIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  );
}

export interface SocialLinksValues {
  instagramUrl?: string | null;
  facebookUrl?: string | null;
  xUrl?: string | null;
  linkedinUrl?: string | null;
}

export function SocialLinksBadges({
  instagramUrl,
  facebookUrl,
  xUrl,
  linkedinUrl,
}: SocialLinksValues) {
  const items = [
    {
      label: "Instagram",
      href: instagramUrl,
      icon: <InstagramIcon className="w-4 h-4" />,
      colorClass:
        "bg-pink-50 text-pink-600 border-pink-200 hover:bg-pink-100 hover:border-pink-300",
    },
    {
      label: "Facebook",
      href: facebookUrl,
      icon: <FacebookIcon className="w-4 h-4" />,
      colorClass:
        "bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-100 hover:border-blue-300",
    },
    {
      label: "X",
      href: xUrl,
      icon: <XIcon className="w-3.5 h-3.5" />,
      colorClass:
        "bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200 hover:border-slate-300",
    },
    {
      label: "LinkedIn",
      href: linkedinUrl,
      icon: <LinkedInIcon className="w-4 h-4" />,
      colorClass:
        "bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100 hover:border-sky-300",
    },
  ].filter((item) => Boolean(item.href && item.href.trim()));

  if (items.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item) => (
        <a
          key={item.label}
          href={item.href!}
          target="_blank"
          rel="noopener noreferrer"
          title={item.label}
          aria-label={item.label}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${item.colorClass}`}
        >
          {item.icon}
          <span>{item.label}</span>
        </a>
      ))}
    </div>
  );
}

interface SocialLinksInputsProps {
  instagramUrl: string;
  setInstagramUrl: (val: string) => void;
  facebookUrl: string;
  setFacebookUrl: (val: string) => void;
  xUrl: string;
  setXUrl: (val: string) => void;
  linkedinUrl: string;
  setLinkedinUrl: (val: string) => void;
}

export function SocialLinksInputs({
  instagramUrl,
  setInstagramUrl,
  facebookUrl,
  setFacebookUrl,
  xUrl,
  setXUrl,
  linkedinUrl,
  setLinkedinUrl,
}: SocialLinksInputsProps) {
  return (
    <div className="pt-2 space-y-3">
      <div>
        <h4 className="text-xs font-bold text-dark-600 uppercase tracking-wider">
          Social Media Links
        </h4>
        <p className="text-[11px] text-dark-400 mt-0.5">
          Optional — visitors viewing your profile can open these social links.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="relative">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-pink-600 pointer-events-none">
            <InstagramIcon className="w-4 h-4" />
          </div>
          <input
            type="url"
            value={instagramUrl}
            onChange={(e) => setInstagramUrl(e.target.value)}
            placeholder="https://instagram.com/username"
            aria-label="Instagram URL"
            className="input pl-9 text-xs"
          />
        </div>

        <div className="relative">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-600 pointer-events-none">
            <FacebookIcon className="w-4 h-4" />
          </div>
          <input
            type="url"
            value={facebookUrl}
            onChange={(e) => setFacebookUrl(e.target.value)}
            placeholder="https://facebook.com/username"
            aria-label="Facebook URL"
            className="input pl-9 text-xs"
          />
        </div>

        <div className="relative">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-800 pointer-events-none">
            <XIcon className="w-3.5 h-3.5" />
          </div>
          <input
            type="url"
            value={xUrl}
            onChange={(e) => setXUrl(e.target.value)}
            placeholder="https://x.com/username"
            aria-label="X URL"
            className="input pl-9 text-xs"
          />
        </div>

        <div className="relative">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-sky-700 pointer-events-none">
            <LinkedInIcon className="w-4 h-4" />
          </div>
          <input
            type="url"
            value={linkedinUrl}
            onChange={(e) => setLinkedinUrl(e.target.value)}
            placeholder="https://linkedin.com/in/username"
            aria-label="LinkedIn URL"
            className="input pl-9 text-xs"
          />
        </div>
      </div>
    </div>
  );
}
