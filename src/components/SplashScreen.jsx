import { useEffect, useState } from 'react';
import { CM_KEYS } from '../utils/constants';

const LANGUAGES = ['Telugu', 'Hindi', 'Tamil', 'Kannada', 'Malayalam', 'English'];
const SPLASH_DURATION_MS = 4000;

export default function SplashScreen() {
  const [visible, setVisible] = useState(() => {
    try {
      return !sessionStorage.getItem(CM_KEYS.splashDone);
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(CM_KEYS.splashDone, '1');
    } catch {
      // ignore storage quota / privacy mode errors
    }
    const timer = setTimeout(() => setVisible(false), SPLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div id="cmSplash" role="status" aria-label="Loading CineMantra">
      {/* Deep black + crimson radial atmospheric backdrop */}
      <div className="splash-bg" />

      {/* Subtle background cinema reel (left) */}
      <svg className="splash-bg-reel" viewBox="0 0 260 260" fill="none" aria-hidden="true">
        <circle cx="130" cy="130" r="118" fill="#0d0d12" stroke="#1b1b24" strokeWidth="6" />
        <circle cx="130" cy="130" r="100" stroke="#16161f" strokeWidth="3" />
        <circle cx="130" cy="130" r="24" fill="#050507" stroke="#22222d" strokeWidth="4" />
        <circle cx="130" cy="130" r="8" fill="#1b1b24" />
        <circle cx="130" cy="58" r="24" fill="#040406" />
        <circle cx="192" cy="94" r="24" fill="#040406" />
        <circle cx="192" cy="166" r="24" fill="#040406" />
        <circle cx="130" cy="202" r="24" fill="#040406" />
        <circle cx="68" cy="166" r="24" fill="#040406" />
        <circle cx="68" cy="94" r="24" fill="#040406" />
      </svg>

      {/* Subtle background curved film strip & reel (right) */}
      <svg className="splash-bg-strip" viewBox="0 0 360 440" fill="none" aria-hidden="true">
        <path
          d="M 40 30 Q 250 10 340 165"
          stroke="rgba(255,255,255,0.045)"
          strokeWidth="44"
          fill="none"
        />
        <path
          d="M 40 30 Q 250 10 340 165"
          stroke="#060608"
          strokeWidth="36"
          fill="none"
        />
        <path
          d="M 40 30 Q 250 10 340 165"
          stroke="rgba(255,255,255,0.04)"
          strokeWidth="28"
          strokeDasharray="10 12"
          fill="none"
        />
        <path
          d="M 40 30 Q 250 10 340 165"
          stroke="#060608"
          strokeWidth="16"
          fill="none"
        />
        <circle cx="245" cy="300" r="108" fill="#0a0a0f" stroke="rgba(255,255,255,0.035)" strokeWidth="5" />
        <circle cx="245" cy="236" r="22" fill="#030305" />
        <circle cx="300" cy="268" r="22" fill="#030305" />
        <circle cx="300" cy="332" r="22" fill="#030305" />
        <circle cx="245" cy="364" r="22" fill="#030305" />
        <circle cx="190" cy="332" r="22" fill="#030305" />
        <circle cx="190" cy="268" r="22" fill="#030305" />
        <circle cx="245" cy="300" r="20" fill="#030305" />
      </svg>

      {/* Main animated stage */}
      <div className="splash-content">
        {/* Hero graphic: Halo + Clapperboard + Swooping Film Ribbon + Sparkle */}
        <div className="splash-hero">
          <div className="splash-aura" aria-hidden="true" />
          <svg
            className="splash-hero-svg"
            viewBox="0 0 460 280"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="cmBoardBody" x1="150" y1="90" x2="310" y2="220" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#2c2e38" />
                <stop offset="45%" stopColor="#14151c" />
                <stop offset="100%" stopColor="#090a0e" />
              </linearGradient>
              <linearGradient id="cmBoardRim" x1="150" y1="100" x2="300" y2="210" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="rgba(255,255,255,0.75)" />
                <stop offset="40%" stopColor="rgba(255,255,255,0.18)" />
                <stop offset="100%" stopColor="rgba(255,50,50,0.45)" />
              </linearGradient>
              <linearGradient id="cmPlayGrad" x1="205" y1="138" x2="256" y2="188" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ff5142" />
                <stop offset="45%" stopColor="#ff1212" />
                <stop offset="100%" stopColor="#9c0008" />
              </linearGradient>
              <linearGradient id="cmHingeGrad" x1="150" y1="95" x2="188" y2="132" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#585a64" />
                <stop offset="50%" stopColor="#2c2d34" />
                <stop offset="100%" stopColor="#16171d" />
              </linearGradient>
              <linearGradient id="cmHaloGrad" x1="120" y1="30" x2="340" y2="220" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ff3b2f" stopOpacity="0.95" />
                <stop offset="55%" stopColor="#e50914" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#ff0014" stopOpacity="0.1" />
              </linearGradient>
              <linearGradient id="cmTrailGrad" x1="88" y1="220" x2="348" y2="115" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ff1a1a" stopOpacity="0.15" />
                <stop offset="30%" stopColor="#ff1e1e" />
                <stop offset="55%" stopColor="#ffffff" />
                <stop offset="80%" stopColor="#ff1414" />
                <stop offset="100%" stopColor="#ff1a1a" stopOpacity="0" />
              </linearGradient>
              <filter id="cmRedGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="7" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="cmPlayGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="6" result="blur1" />
                <feColorMatrix
                  in="blur1"
                  type="matrix"
                  values="1 0 0 0 0.4  0 0 0 0 0  0 0 0 0 0  0 0 0 0.95 0"
                  result="redBlur"
                />
                <feMerge>
                  <feMergeNode in="redBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="cmStarGlow" x="-80%" y="-80%" width="260%" height="260%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <clipPath id="cmBodyStripClip">
                <rect x="155" y="106" width="144" height="22" rx="3" />
              </clipPath>
              <clipPath id="cmTopArmClip">
                <rect x="153" y="79" width="146" height="23" rx="4" />
              </clipPath>
            </defs>

            {/* Glowing red circular halo arc behind clapperboard */}
            <path
              className="splash-halo-arc"
              d="M 122 186 A 110 110 0 1 1 328 190"
              stroke="url(#cmHaloGrad)"
              strokeWidth="4"
              strokeLinecap="round"
              filter="url(#cmRedGlow)"
            />

            {/* Back half of the swooping film trail (behind board) */}
            <path
              className="splash-trail-back"
              d="M 96 205 C 88 158, 165 118, 286 112"
              stroke="rgba(255,26,26,0.45)"
              strokeWidth="3"
              strokeLinecap="round"
              filter="url(#cmRedGlow)"
            />

            {/* Tilted clapperboard assembly */}
            <g className="splash-clapper">
              {/* Soft board drop shadow */}
              <rect x="153" y="110" width="148" height="106" rx="12" fill="rgba(0,0,0,0.65)" />

              {/* Lower board body */}
              <rect
                x="154"
                y="106"
                width="146"
                height="104"
                rx="11"
                fill="url(#cmBoardBody)"
                stroke="url(#cmBoardRim)"
                strokeWidth="1.6"
              />

              {/* Lower board top striped bar */}
              <g clipPath="url(#cmBodyStripClip)">
                <rect x="154" y="106" width="146" height="22" fill="#111218" />
                <polygon points="170,106 188,106 176,128 158,128" fill="#f3f4f6" />
                <polygon points="200,106 218,106 206,128 188,128" fill="#f3f4f6" />
                <polygon points="230,106 248,106 236,128 218,128" fill="#f3f4f6" />
                <polygon points="260,106 278,106 266,128 248,128" fill="#f3f4f6" />
                <polygon points="290,106 306,106 294,128 278,128" fill="#f3f4f6" />
              </g>

              {/* Hinged top clapper arm (animated clap snap!) */}
              <g className="splash-clapper-arm">
                <rect
                  x="153"
                  y="79"
                  width="146"
                  height="23"
                  rx="4"
                  fill="#121319"
                  stroke="rgba(255,255,255,0.65)"
                  strokeWidth="1.2"
                />
                <g clipPath="url(#cmTopArmClip)">
                  <polygon points="158,79 176,79 190,102 172,102" fill="#f8f9fa" />
                  <polygon points="188,79 206,79 220,102 202,102" fill="#f8f9fa" />
                  <polygon points="218,79 236,79 250,102 232,102" fill="#f8f9fa" />
                  <polygon points="248,79 266,79 280,102 262,102" fill="#f8f9fa" />
                  <polygon points="278,79 296,79 306,102 292,102" fill="#f8f9fa" />
                </g>
              </g>

              {/* Metallic hinge bracket + 3 rivets */}
              <path
                d="M 152 100 L 172 100 L 191 124 L 185 137 L 154 137 Q 152 137 152 134 Z"
                fill="url(#cmHingeGrad)"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1"
              />
              <circle cx="161" cy="110" r="2.7" fill="#d1d5db" />
              <circle cx="161" cy="127" r="2.7" fill="#9ca3af" />
              <circle cx="177" cy="129" r="2.7" fill="#b8bec9" />

              {/* Center glowing red Play triangle */}
              <g className="splash-play-btn" filter="url(#cmPlayGlow)">
                <path
                  d="M 212 142 Q 212 137 217 140 L 254 161 Q 259 164 254 167 L 217 188 Q 212 191 212 186 Z"
                  fill="url(#cmPlayGrad)"
                  stroke="#ff8b80"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </g>
            </g>

            {/* Curved 35mm film strip ribbon wrapping in front */}
            <g className="splash-ribbon">
              {/* Outer white border */}
              <path
                d="M 122 222 C 218 258, 362 192, 314 128"
                stroke="rgba(255,255,255,0.9)"
                strokeWidth="27"
                strokeLinecap="round"
              />
              {/* Dark film base */}
              <path
                d="M 122 222 C 218 258, 362 192, 314 128"
                stroke="#0f1015"
                strokeWidth="23.5"
                strokeLinecap="round"
              />
              {/* Twin rows of white sprocket holes */}
              <path
                d="M 122 222 C 218 258, 362 192, 314 128"
                stroke="rgba(255,255,255,0.92)"
                strokeWidth="19.5"
                strokeDasharray="4.6 5.6"
              />
              {/* Inner dark cover leaving only top/bottom sprocket rows */}
              <path
                d="M 122 222 C 218 258, 362 192, 314 128"
                stroke="#111218"
                strokeWidth="13"
              />
              {/* Vertical white film frame dividers */}
              <path
                d="M 122 222 C 218 258, 362 192, 314 128"
                stroke="rgba(255,255,255,0.8)"
                strokeWidth="12"
                strokeDasharray="2.2 13.5"
              />
            </g>

            {/* Glowing red-white neon light swoop underneath film strip */}
            <path
              className="splash-light-trail"
              d="M 102 204 C 82 272, 275 268, 344 176"
              stroke="url(#cmTrailGrad)"
              strokeWidth="5.5"
              strokeLinecap="round"
              filter="url(#cmRedGlow)"
            />
            <path
              className="splash-light-core"
              d="M 110 218 C 118 252, 240 264, 308 214"
              stroke="#ffffff"
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {/* 4-point red-white sparkle star at upper right */}
            <g className="splash-sparkle" filter="url(#cmStarGlow)">
              <path
                d="M 314 66 Q 316 84 334 86 Q 316 88 314 106 Q 312 88 294 86 Q 312 84 314 66 Z"
                fill="#ff6a5e"
              />
              <path
                d="M 314 75 Q 315 85 325 86 Q 315 87 314 97 Q 313 87 303 86 Q 313 85 314 75 Z"
                fill="#ffffff"
              />
            </g>
          </svg>
        </div>

        {/* CineMantra wordmark with custom Play-inside-C icon */}
        <div className="splash-wordmark-wrap">
          <div className="splash-brand" aria-label="CineMantra">
            <span className="splash-c-mark" aria-hidden="true">
              <svg viewBox="0 0 82 82" fill="none">
                <defs>
                  <filter id="cmCPlayGlow" x="-60%" y="-60%" width="220%" height="220%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <path
                  d="M 65 21 A 31 31 0 1 0 65 61"
                  stroke="#FFFFFF"
                  strokeWidth="15"
                  strokeLinecap="butt"
                />
                <path
                  d="M 33 30.5 Q 33 27.5 36 29.2 L 54.5 39.3 Q 57.5 41 54.5 42.7 L 36 52.8 Q 33 54.5 33 51.5 Z"
                  fill="#FF1616"
                  filter="url(#cmCPlayGlow)"
                />
              </svg>
            </span>
            <span className="splash-cine">ine</span>
            <span className="splash-mantra">Mantra</span>
          </div>
          {/* Thin curved red underline accent */}
          <svg className="splash-underline" viewBox="0 0 420 18" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="cmUnderlineGrad" x1="16" y1="0" x2="404" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ff1a1a" stopOpacity="0.1" />
                <stop offset="25%" stopColor="#ff1a1a" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#ff3b2f" stopOpacity="1" />
                <stop offset="75%" stopColor="#ff1a1a" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#ff1a1a" stopOpacity="0.1" />
              </linearGradient>
            </defs>
            <path
              d="M 16 14 Q 210 1 404 14"
              stroke="url(#cmUnderlineGrad)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Tagline */}
        <div className="splash-tagline">
          <span>MOVIES</span>
          <span className="splash-dot" aria-hidden="true" />
          <span>BEYOND BORDERS</span>
        </div>

        {/* Glowing red language pill bar */}
        <div className="splash-lang-pill">
          <svg className="splash-globe" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" stroke="#fff" strokeWidth="1.6" />
            <ellipse cx="12" cy="12" rx="4.2" ry="9.5" stroke="#fff" strokeWidth="1.4" />
            <line x1="2.8" y1="9" x2="21.2" y2="9" stroke="#fff" strokeWidth="1.3" />
            <line x1="2.8" y1="15" x2="21.2" y2="15" stroke="#fff" strokeWidth="1.3" />
            <line x1="12" y1="2.5" x2="12" y2="21.5" stroke="#fff" strokeWidth="1.2" />
          </svg>
          {LANGUAGES.map((lang) => (
            <span className="splash-lang-item" key={lang}>
              {lang}
              <span className="splash-lang-sep" aria-hidden="true" />
            </span>
          ))}
          <span className="splash-lang-more">and more...</span>
        </div>
      </div>
    </div>
  );
}
