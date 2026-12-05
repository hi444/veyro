import { useId } from "react";

/* The Veyro V mark, redrawn from the brand logo. */
export function VMark({ size = 36 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 540 296" width={size} aria-hidden="true">
      <defs>
        <linearGradient id={`a${id}`} x1="0" y1="0" x2=".75" y2="1">
          <stop offset="0" stopColor="#1d0cf5" />
          <stop offset=".55" stopColor="#3b16ff" />
          <stop offset="1" stopColor="#b42cff" />
        </linearGradient>
        <linearGradient id={`b${id}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#2f4dff" />
          <stop offset="1" stopColor="#00e5ff" />
        </linearGradient>
      </defs>
      <path fill={`url(#a${id})`} d="M0 2H130Q142 2 150 12L292 189L330 141Q336 135 345 135H432L310 292H225Z" />
      <path fill={`url(#b${id})`} d="M280 122L358 16Q368 3 386 2H538L448 112H300Q290 112 280 122Z" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <a className="logo" href={href}>
      <VMark />
      veyro
    </a>
  );
}
