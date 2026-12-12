// The icon and the full-bleed login artwork share the same folded blue wave.
export function MusicMark() {
  return (
    <span className="musicMark" aria-hidden="true">
      <svg viewBox="0 0 80 80" fill="none">
        <path d="M-4 43C18 17 43 75 84 19V86H-4Z" fill="#fff" opacity=".19" />
        <path d="M-4 61C17 36 51 78 84 36V86H-4Z" fill="#fff" opacity=".12" />
        <g stroke="white" strokeWidth="5.5" strokeLinecap="round">
          <path d="M16 36v8M25 28v24M34 20v40" />
          <path d="M54 48V24l12 4" strokeLinejoin="round" />
        </g>
        <ellipse cx="49" cy="50" rx="7.5" ry="6" transform="rotate(-20 49 50)" fill="white" />
      </svg>
    </span>
  );
}

export function Soundscape() {
  return (
    <svg className="soundscape" aria-hidden="true" viewBox="0 0 1440 940" preserveAspectRatio="none">
      <defs>
        <linearGradient id="glass-tide" x1="0" y1=".65" x2=".95" y2=".25">
          <stop stopColor="#9ae5ff" />
          <stop offset=".36" stopColor="#f9fffc" stopOpacity=".32" />
          <stop offset=".74" stopColor="#9eece6" />
          <stop offset="1" stopColor="#47c9ec" />
        </linearGradient>
        <linearGradient id="glass-crest" x1=".35" y1=".5" x2=".15" y2="1">
          <stop stopColor="#fff" stopOpacity=".6" />
          <stop offset=".28" stopColor="#d0faff" stopOpacity=".42" />
          <stop offset=".68" stopColor="#73d5fa" stopOpacity=".68" />
          <stop offset="1" stopColor="#3799fb" />
        </linearGradient>
        <linearGradient id="glass-rim" x1=".03" y1=".13" x2=".94" y2=".2">
          <stop stopColor="#f9feff" />
          <stop offset=".32" stopColor="#ecf7ff" stopOpacity=".36" />
          <stop offset=".65" stopColor="#fff" stopOpacity=".16" />
          <stop offset="1" stopColor="#f7ffff" />
        </linearGradient>
        <linearGradient id="glass-swell" x1=".12" y1=".08" x2=".88" y2=".82">
          <stop stopColor="#84ccff" />
          <stop offset=".25" stopColor="#c7efff" />
          <stop offset=".6" stopColor="#ecfaff" stopOpacity=".45" />
          <stop offset=".85" stopColor="#abaef9" />
          <stop offset="1" stopColor="#7c93fe" />
        </linearGradient>
        <linearGradient id="glass-foam" x1=".94" y1=".72" x2=".7" y2=".3">
          <stop stopColor="#4297fa" />
          <stop offset=".5" stopColor="#83e4ff" stopOpacity=".6" />
          <stop offset="1" stopColor="#fff" stopOpacity=".38" />
        </linearGradient>
        <radialGradient id="glass-light" cx=".53" cy=".43" r=".58">
          <stop stopColor="#fff" stopOpacity=".8" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g stroke="url(#glass-rim)" strokeWidth="2">
        <path fill="url(#glass-tide)" d="M-4 467C380 840 770 694 1128 308Q1368 49 1444 105V944H-4Z" />
        <path fill="url(#glass-crest)" d="M-4 152C377 279 414 831 1096 472Q1350 339 1444 109V944H-4Z" />
        <path fill="url(#glass-swell)" d="M-4 344C243 349 401 793 918 578C1146 483 1312 514 1444 679V944H-4Z" />
        <path fill="url(#glass-foam)" d="M-4 554C359 1026 876 697 1228 820Q1380 866 1444 942V944H-4Z" />
      </g>
      <rect width="1440" height="940" fill="url(#glass-light)" />
    </svg>
  );
}
