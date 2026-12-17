// Android phone frame from Magic UI (magicui.design, MIT licence), cut down to
// the image case and recoloured for a dark page.
export function Android({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <svg viewBox="0 0 380 830" fill="none" className={className} role="img" aria-label={alt}>
      <path
        d="M376 153H378C379.105 153 380 153.895 380 155V249C380 250.105 379.105 251 378 251H376V153Z"
        fill="#4a4f52"
      />
      <path
        d="M376 301H378C379.105 301 380 301.895 380 303V351C380 352.105 379.105 353 378 353H376V301Z"
        fill="#4a4f52"
      />
      <rect width="378" height="830" rx="42" fill="#4a4f52" />
      <rect x="2" y="5" width="374" height="820" rx="38" fill="#15181a" />
      <image
        href={src}
        x="9"
        y="14"
        width="360"
        height="800"
        preserveAspectRatio="xMidYMid slice"
        clipPath="url(#android-screen)"
      />
      <circle cx="189" cy="28" r="7" fill="#15181a" />
      <defs>
        <clipPath id="android-screen">
          <rect x="9" y="14" width="360" height="800" rx="33" />
        </clipPath>
      </defs>
    </svg>
  );
}
