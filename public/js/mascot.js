// Eigen mascotte: Tijn de tijger, als inline SVG met een paar stemmingen.
const MOUTH = {
  happy: '<path d="M44 68 Q60 82 76 68" fill="#fff" stroke="#3b2314" stroke-width="3" stroke-linecap="round"/>',
  cheer: '<path d="M42 66 Q60 92 78 66 Z" fill="#7a2e2e" stroke="#3b2314" stroke-width="3" stroke-linejoin="round"/><path d="M50 78 Q60 86 70 78 Q60 74 50 78Z" fill="#ff8f8f"/>',
  think: '<path d="M50 72 Q60 68 70 74" fill="none" stroke="#3b2314" stroke-width="3" stroke-linecap="round"/>',
  kind: '<path d="M46 74 Q60 66 74 74" fill="none" stroke="#3b2314" stroke-width="3" stroke-linecap="round"/>',
};
const EYES = {
  happy: '<circle cx="45" cy="52" r="5" fill="#3b2314"/><circle cx="75" cy="52" r="5" fill="#3b2314"/>',
  cheer: '<path d="M39 54 Q45 44 51 54" fill="none" stroke="#3b2314" stroke-width="4" stroke-linecap="round"/><path d="M69 54 Q75 44 81 54" fill="none" stroke="#3b2314" stroke-width="4" stroke-linecap="round"/>',
  think: '<circle cx="45" cy="52" r="5" fill="#3b2314"/><circle cx="75" cy="52" r="5" fill="#3b2314"/><circle cx="47" cy="50" r="1.6" fill="#fff"/><circle cx="77" cy="50" r="1.6" fill="#fff"/>',
  kind: '<circle cx="45" cy="52" r="5" fill="#3b2314"/><circle cx="75" cy="52" r="5" fill="#3b2314"/><circle cx="47" cy="50" r="1.6" fill="#fff"/><circle cx="77" cy="50" r="1.6" fill="#fff"/>',
};

export function mascot(mood = 'happy', size = 96) {
  const m = MOUTH[mood] ? mood : 'happy';
  return `<svg class="mascot mascot-${m}" viewBox="0 0 120 110" width="${size}" height="${size}" role="img" aria-label="Tijn de tijger">
<circle cx="24" cy="26" r="15" fill="#f5921e"/><circle cx="24" cy="26" r="8" fill="#ffd9a8"/>
<circle cx="96" cy="26" r="15" fill="#f5921e"/><circle cx="96" cy="26" r="8" fill="#ffd9a8"/>
<ellipse cx="60" cy="60" rx="46" ry="42" fill="#f5921e"/>
<path d="M60 20 V34 M48 22 L51 34 M72 22 L69 34" stroke="#3b2314" stroke-width="5" stroke-linecap="round"/>
<path d="M16 54 H29 M18 68 H30 M104 54 H91 M102 68 H90" stroke="#3b2314" stroke-width="5" stroke-linecap="round"/>
<ellipse cx="60" cy="74" rx="24" ry="18" fill="#ffe9c9"/>
${EYES[m]}
<path d="M53 61 H67 L60 69 Z" fill="#3b2314" stroke="#3b2314" stroke-width="2" stroke-linejoin="round"/>
${MOUTH[m]}
</svg>`;
}
