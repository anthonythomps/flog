export function CourseArt({ small = false }: { small?: boolean }) {
  return (
    <svg
      className={`course-art ${small ? "small" : ""}`}
      viewBox="0 0 800 330"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="A peaceful illustrated golf course with sage trees and a little orange flag"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#e0e8e9" />
          <stop offset="1" stopColor="#f9f5e9" />
        </linearGradient>
        <linearGradient id="grass" x2="0" y2="1">
          <stop stopColor="#c7d09e" />
          <stop offset="1" stopColor="#8fa675" />
        </linearGradient>
        <radialGradient id="tree" cx=".32" cy=".2" r=".9">
          <stop stopColor="#c2d098" />
          <stop offset=".65" stopColor="#8fa875" />
          <stop offset="1" stopColor="#6e8a60" />
        </radialGradient>
        <filter id="shadow">
          <feDropShadow
            dx="0"
            dy="5"
            stdDeviation="4"
            floodColor="#405b3a"
            floodOpacity=".12"
          />
        </filter>
      </defs>
      <path d="M0 0H800V330H0z" fill="url(#sky)" />
      <g fill="#fffdf6" opacity=".8">
        <path d="M73 95q8-23 30-15q22-33 47-6q26-6 30 21z" />
        <path d="M505 56q18-22 36-8q20-29 47-2q27-9 39 10z" />
        <path d="M650 127q15-26 37-9q22-37 50-8q30-6 35 17z" />
      </g>
      <path d="M0 208Q100 129 228 178T457 164T800 169V330H0" fill="#b7c5ac" />
      <path
        d="M0 225Q180 161 335 209T645 179T800 184V330H0"
        fill="url(#grass)"
      />
      <path d="M0 285Q129 195 362 245T800 227V330H0" fill="#d9dcae" />
      <path d="M0 319Q161 255 343 280T800 264V330H0" fill="#a5b780" />
      <ellipse cx="551" cy="225" rx="133" ry="27" fill="#e3e3b0" />
      <ellipse cx="604" cy="229" rx="10" ry="3" fill="#657757" />
      <path d="M604 228V117" stroke="#687568" strokeWidth="5" />
      <path
        d="M607 119l50 18-50 18"
        fill="#df9a6d"
        stroke="#f7c099"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <g filter="url(#shadow)">
        {[
          [75, 176, 1.2],
          [174, 169, 0.9],
          [272, 186, 0.65],
        ].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <path
              d="M0 67V-5M0 30l-25-23M0 17l24-20"
              stroke="#7b7950"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <ellipse cx="-23" cy="-7" rx="29" ry="32" fill="url(#tree)" />
            <ellipse cx="20" cy="-17" rx="35" ry="36" fill="url(#tree)" />
            <ellipse cx="-8" cy="-34" rx="32" ry="32" fill="url(#tree)" />
            <ellipse cx="4" cy="0" rx="28" ry="29" fill="url(#tree)" />
          </g>
        ))}
      </g>
      <path
        d="M700 305q12-37 37-23q22-39 44-9q23-10 36 10v47H700"
        fill="#849c6c"
      />
      <circle cx="475" cy="289" r="8" fill="#fffdf4" />
      <circle cx="472" cy="286" r="1" fill="#d5d7c5" />
      <circle cx="478" cy="291" r="1" fill="#d5d7c5" />
    </svg>
  );
}
export function TrophyArt() {
  return (
    <div className="trophy-art" aria-hidden="true">
      <span className="spark one">✦</span>
      <span className="cup">🏆</span>
      <span className="spark two">✧</span>
      <div className="trophy-ground" />
    </div>
  );
}
