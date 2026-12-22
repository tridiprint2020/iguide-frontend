import "./NoriStar.css";

/**
 * Nori, la estrellita-brújula de I·GUIDE: rosa de ocho puntas con carita.
 * Anfitriona de los QR de «cultura divertida».
 */
export default function NoriStar({ size = 120, talking = false, label = "Nori" }: {
  size?: number;
  talking?: boolean;
  label?: string;
}) {
  const long = [0, 90, 180, 270];
  const short = [45, 135, 225, 315];
  return (
    <svg className={"nori-star" + (talking ? " is-talking" : "")} width={size} height={size}
      viewBox="-60 -60 120 120" role="img" aria-label={label}>
      <defs>
        <linearGradient id="nori-blue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3f6fd8" /><stop offset="1" stopColor="#1d2f86" />
        </linearGradient>
        <linearGradient id="nori-silver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#b9c2d6" />
        </linearGradient>
        <radialGradient id="nori-face" cx=".4" cy=".35" r=".75">
          <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d9dfee" />
        </radialGradient>
      </defs>
      {short.map(a => (
        <g key={a} transform={`rotate(${a})`}>
          <path d="M0 -40 L9 -10 L0 -6 Z" fill="url(#nori-blue)" stroke="#5b3fc4" strokeWidth="1.2" />
          <path d="M0 -40 L-9 -10 L0 -6 Z" fill="url(#nori-silver)" stroke="#5b3fc4" strokeWidth="1.2" />
        </g>
      ))}
      {long.map(a => (
        <g key={a} transform={`rotate(${a})`}>
          <path d="M0 -58 L12 -12 L0 -8 Z" fill="url(#nori-blue)" stroke="#5b3fc4" strokeWidth="1.4" />
          <path d="M0 -58 L-12 -12 L0 -8 Z" fill="url(#nori-silver)" stroke="#5b3fc4" strokeWidth="1.4" />
        </g>
      ))}
      <circle r="21" fill="url(#nori-face)" stroke="#c8cfe2" strokeWidth="1" />
      <g className="nori-star__eyes">
        <ellipse cx="-8" cy="-4" rx="4.2" ry="5.2" fill="#1c3f73" />
        <ellipse cx="8" cy="-4" rx="4.2" ry="5.2" fill="#1c3f73" />
        <circle cx="-6.6" cy="-6" r="1.5" fill="#fff" />
        <circle cx="9.4" cy="-6" r="1.5" fill="#fff" />
      </g>
      <path className="nori-star__mouth" d="M-8 6 Q0 16 8 6 Q0 10 -8 6 Z" fill="#7a2335" />
    </svg>
  );
}
