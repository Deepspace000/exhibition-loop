// The weather drawn as a small picture: sun or moon, cloud, rain, lightning, fog. Moving parts are done with CSS (style.css, .wp-…).
// s = { cloud, rain, storm, fog } from 0 to 1, night = true after dark
let uid = 0;
export function weatherPicture(s, night, size = 72) {
  const id = 'wp' + (uid++ % 1000), wet = s.rain > 0.02 || s.storm > 0.05, storm = s.storm > 0.05, fog = s.fog > 0.15, full = s.cloud > 0.8 || wet && s.cloud > 0.6, some = s.cloud > 0.15 || wet, dark = storm || s.rain > 0.5;
  const cx = some ? (night ? 60 : 62) : 48, cy = some ? (night ? 25 : 30) : 46, r = some ? (night ? 18 : 15) : 20, rays = Array.from({ length: 8 }, (_, i) => `<line x1="0" y1="${-r - 5}" x2="0" y2="${-r - (some ? 10 : 13)}" transform="rotate(${i * 45})"/>`).join('');
  const star = night && s.cloud < 0.6 && !wet ? '<g fill="#dfe8ff"><circle class="wp-tw" cx="18" cy="20" r="1.6"/><circle class="wp-tw" cx="84" cy="64" r="1.3" style="animation-delay:.9s"/><circle class="wp-tw" cx="30" cy="10" r="1.1" style="animation-delay:1.7s"/></g>' : '';
  const orb = full ? '' : night
    ? `<mask id="${id}m"><rect width="96" height="96" fill="#fff"/><circle cx="${cx + r * 0.5}" cy="${cy - r * 0.35}" r="${r * 0.86}" fill="#000"/></mask><circle cx="${cx}" cy="${cy}" r="${r}" fill="#f4efd2" mask="url(#${id}m)"/>`
    : `<g transform="translate(${cx} ${cy})"><g class="wp-rays" stroke="#ffc928" stroke-width="3.6" stroke-linecap="round">${rays}</g><circle r="${r}" fill="url(#${id}s)"/></g>`;
  const cloud = (x, y, k, a, b, cls) => `<g transform="translate(${x} ${y}) scale(${k})"><path class="${cls}" fill="url(#${id}${a})" d="M18 40a13 13 0 0 1-1.6-25.9A19 19 0 0 1 52.6 11 14.6 14.6 0 0 1 56 40Z"/></g>`;
  const clouds = !some ? '' : (full ? cloud(34, 8, 0.8, 'b', '', 'wp-drift2') : '') + cloud(8, fog ? 12 : 22, 1.04, 'c', '', 'wp-drift');
  const n = !wet ? 0 : s.rain > 0.5 ? 6 : s.rain > 0.2 ? 4 : 3, drops = Array.from({ length: n }, (_, i) => `<line class="wp-drop" x1="${24 + i * 40 / Math.max(1, n - 1)}" y1="68" x2="${21 + i * 40 / Math.max(1, n - 1)}" y2="${s.rain > 0.5 ? 79 : 76}" style="animation-delay:${-(i * 0.37 % 1).toFixed(2)}s"/>`).join('');
  const bolt = storm ? '<path class="wp-bolt" fill="#ffd43a" d="M47 58 35 76h8l-4 15 16-20h-8l6-13Z"/>' : '';
  const mist = fog ? `<g stroke="#cdd5dd" stroke-width="4.4" stroke-linecap="round"><line class="wp-drift" x1="14" y1="64" x2="74" y2="64"/><line class="wp-drift2" x1="24" y1="74" x2="84" y2="74"/><line class="wp-drift" x1="16" y1="84" x2="62" y2="84"/></g>` : '';
  const c = dark ? ['#8d99a8', '#5c6775'] : full ? ['#dfe5ec', '#a3afbd'] : ['#ffffff', '#c9d4e0'], b = dark ? ['#6b7685', '#48525f'] : ['#b9c4d0', '#8795a5'], grad = (k, q) => `<linearGradient id="${id}${k}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${q[0]}"/><stop offset="1" stop-color="${q[1]}"/></linearGradient>`;
  return `<svg class="wp" viewBox="0 0 96 96" width="${size}" height="${size}" aria-hidden="true"><defs>${grad('c', c)}${grad('b', b)}${grad('s', ['#ffe16b', '#ffb31a'])}</defs>${star}${orb}${clouds}<g stroke="#69b4ff" stroke-width="3.2" stroke-linecap="round">${drops}</g>${bolt}${mist}</svg>`;
}
