import {siGithub} from 'simple-icons'

export function Orbit(){
  return <svg viewBox="0 0 510 262" className="orbit" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="ledge" x1="0" x2="1" y1="0" y2=".3">
        <stop stopColor="#8260f9"/><stop offset=".19" stopColor="#b5acff"/>
        <stop offset=".7" stopColor="#8861fa"/><stop offset="1" stopColor="#5c38c7"/>
      </linearGradient>
      <linearGradient id="top" x1=".26" x2=".8" y1="0" y2="1">
        <stop stopColor="#fff"/><stop offset=".73" stopColor="#f8f6ff"/><stop offset="1" stopColor="#ddd6ff"/>
      </linearGradient>
      <linearGradient id="purple" x1="0" y1="0" x2=".75" y2="1"><stop stopColor="#b09bff"/><stop offset="1" stopColor="#6940f4"/></linearGradient>
      <linearGradient id="star" x1=".2" y1="0" x2=".6" y2="1"><stop stopColor="#ffed96"/><stop offset=".55" stopColor="#ffcd3c"/><stop offset="1" stopColor="#ffab23"/></linearGradient>
      <linearGradient id="green" x1="0" y1="0" x2=".75" y2="1"><stop stopColor="#65f1dd"/><stop offset="1" stopColor="#21bba7"/></linearGradient>
      <filter id="shadow" x="-60%" y="-60%" width="220%" height="250%"><feDropShadow dx="0" dy="13" stdDeviation="11" floodColor="#5936c8" floodOpacity=".24"/></filter>
      <filter id="small" x="-90%" y="-90%" width="280%" height="310%"><feDropShadow dx="2" dy="7" stdDeviation="5" floodColor="#5c49ce" floodOpacity=".22"/></filter>
      <path id="five" d="M0 -29 Q3 -29 5 -25 L12 -12 27 -10 Q34 -9 29 -3 L18 9 21 24 Q22 31 16 28 L0 20 -15 28 Q-22 31 -21 23 L-18 9 -29 -3 Q-34 -9 -27 -10 L-11 -12 -5 -25 Q-3 -29 0 -29Z"/>
      <path id="spark" d="M0 -9 Q.7 -1 8 0 Q1 1 0 9 Q-1 1 -8 0 Q-1 -1 0 -9Z"/>
    </defs>
    <g transform="translate(270 140) rotate(-13)" stroke="currentColor">
      <ellipse rx="217" ry="78" strokeDasharray="4 5" opacity=".8"/>
      <ellipse rx="170" ry="58" opacity=".65"/>
      <ellipse rx="249" ry="100" opacity=".35"/>
      <g fill="#927afa" stroke="#fff" strokeWidth="1.2"><circle cx="-165" cy="-14" r="4.3"/><circle cx="140" cy="48" r="4.2"/><circle cx="-78" cy="72" r="5"/><circle cx="206" cy="-26" r="4.5"/></g>
    </g>
    <g fill="#8366f5"><use href="#spark" transform="translate(180 51) scale(.98)"/><use href="#spark" transform="translate(388 126) scale(1.05)"/><use href="#spark" transform="translate(95 197) scale(.72)"/><use href="#spark" transform="translate(327 217) scale(.7)"/></g>
    <g filter="url(#shadow)" transform="translate(260 123) rotate(-12) skewX(5)">
      <rect x="-71" y="-58" width="142" height="139" rx="35" fill="url(#ledge)"/>
      <rect x="-71" y="-66" width="142" height="138" rx="35" fill="#c6b8ff"/>
      <rect x="-70" y="-70" width="140" height="137" rx="34" fill="url(#top)" stroke="white" strokeWidth="2"/>
      <path d={siGithub.path} fill="#201b34" transform="translate(-44 -46) scale(3.66)"/>
    </g>
    <g transform="translate(124 130) rotate(-14)" filter="url(#small)">
      <rect x="-29" y="-25" width="58" height="56" rx="15" fill="#5431c8"/>
      <rect x="-29" y="-30" width="58" height="56" rx="15" fill="url(#purple)" stroke="#c3b4ff"/>
      <path d="M-11 -11 -19 -3 -11 5M11 -11 19 -3 11 5 M4 -15 -3 10" stroke="white" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
    <g filter="url(#small)" transform="translate(388 62) rotate(15)">
      <use href="#five" transform="translate(1 5)" fill="#f69720"/><use href="#five" fill="url(#star)" stroke="#ffed9a" strokeWidth="1.6"/>
    </g>
    <g transform="translate(387 185) rotate(13)" filter="url(#small)">
      <rect x="-23" y="-19" width="46" height="45" rx="12" fill="#12998a"/>
      <rect x="-23" y="-23" width="46" height="45" rx="12" fill="url(#green)" stroke="#9bffef"/>
      <g stroke="white" strokeWidth="3" strokeLinecap="round"><path d="M-8 -12V6M-8 7Q-8 -2 0 -2T8 -7"/>
      <circle cx="-8" cy="10" r="3.5"/><circle cx="8" cy="-10" r="3.5"/></g>
    </g>
  </svg>
}
