/*
  Генератор иллюстраций категорий для «Домашний очаг».
  Рисует согласованный набор SVG-заглушек в палитре бренда.
  Запуск: node tools/make-images.js
*/
const fs = require('fs');
const path = require('path');

const outDir = path.join(__dirname, '..', 'assets', 'products');
fs.mkdirSync(outDir, { recursive: true });

const C = {
  porcelain: '#FEFAF2',
  porcelainShade: '#EDE0C8',
  porcelainDeep: '#CBB288',
  gold: '#C8A45D',
  goldDark: '#A98544',
  burgundy: '#5B1B24',
  burgundyLight: '#7C2C38',
  steel: '#CBCFD3',
  steelDark: '#9A9FA4',
  wood: '#CB9F6B',
  woodDark: '#A87C4B',
  glass: '#DCE7E4',
  green: '#7C8C63',
  flame: '#E9A23B'
};

const defs = `
  <defs>
    <radialGradient id="bg" cx="50%" cy="34%" r="76%">
      <stop offset="0" stop-color="#FCF6EA"/>
      <stop offset="1" stop-color="#EFDEC2"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#DFC07A"/>
      <stop offset="0.5" stop-color="#C8A45D"/>
      <stop offset="1" stop-color="#AA8646"/>
    </linearGradient>
    <linearGradient id="porc" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.7" stop-color="#FBF4E7"/>
      <stop offset="1" stop-color="#E7D7B9"/>
    </linearGradient>
    <linearGradient id="steel" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#DCDFE1"/>
      <stop offset="0.35" stop-color="#B7BBBF"/>
      <stop offset="0.55" stop-color="#E6E9EB"/>
      <stop offset="1" stop-color="#9CA1A6"/>
    </linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#D5E4E1"/>
      <stop offset="0.5" stop-color="#F4FAF8"/>
      <stop offset="1" stop-color="#CBDCD8"/>
    </linearGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#D8AF7C"/>
      <stop offset="1" stop-color="#A87C4B"/>
    </linearGradient>
    <linearGradient id="cloth" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F3E7D2"/>
      <stop offset="1" stop-color="#DCC7A4"/>
    </linearGradient>
    <pattern id="plaid" width="120" height="120" patternUnits="userSpaceOnUse">
      <path d="M0 30H120M0 90H120M30 0V120M90 0V120" stroke="#C8A45D" stroke-width="2" opacity="0.10"/>
      <path d="M0 60H120M60 0V120" stroke="#5B1B24" stroke-width="1" opacity="0.06"/>
    </pattern>
    <filter id="soft" x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="0" dy="12" stdDeviation="16" flood-color="#A98A5B" flood-opacity="0.30"/>
    </filter>
    <filter id="softsm" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#A98A5B" flood-opacity="0.26"/>
    </filter>
  </defs>`;

function wrap(inner, opts = {}) {
  const shadow = opts.noShadow
    ? ''
    : '<ellipse cx="450" cy="712" rx="238" ry="34" fill="#B99B6C" opacity="0.26"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 900" width="900" height="900" role="img">
${defs}
  <rect width="900" height="900" fill="url(#bg)"/>
  <rect width="900" height="900" fill="url(#plaid)"/>
  ${shadow}
  <g filter="url(#soft)" transform="translate(450 540) scale(1.3) translate(-450 -540)">
${inner}
  </g>
</svg>
`;
}

/* ---------- отдельные сцены ---------- */

function plates() {
  const stack = (cx, cy, n, rx) => {
    let out = '';
    for (let i = n - 1; i >= 0; i--) {
      const y = cy + i * 12;
      out += `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${rx * 0.3}" fill="${C.porcelain}" stroke="${C.porcelainDeep}" stroke-width="2"/>
        <ellipse cx="${cx}" cy="${y - 6}" rx="${rx * 0.72}" ry="${rx * 0.21}" fill="none" stroke="${C.gold}" stroke-width="2.5" opacity="0.55"/>`;
    }
    return out;
  };
  return wrap(`
    ${stack(480, 600, 5, 165)}
    ${stack(330, 640, 3, 130)}
    <ellipse cx="520" cy="592" rx="165" ry="49" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="2"/>
    <ellipse cx="520" cy="588" rx="118" ry="34" fill="none" stroke="${C.gold}" stroke-width="3" opacity="0.7"/>
    <ellipse cx="520" cy="588" rx="72" ry="20" fill="#F6EAD6"/>
    <ellipse cx="330" cy="634" rx="130" ry="39" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="2"/>
    <ellipse cx="330" cy="631" rx="92" ry="27" fill="none" stroke="${C.gold}" stroke-width="2.5" opacity="0.6"/>
  `);
}

function bowls() {
  return wrap(`
    <path d="M290 470h400c-8 120-78 210-200 210s-192-90-200-210z" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <ellipse cx="490" cy="470" rx="200" ry="52" fill="#F9F0DE" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <ellipse cx="490" cy="470" rx="163" ry="38" fill="#F1E3C8"/>
    <ellipse cx="490" cy="466" rx="200" ry="52" fill="none" stroke="${C.gold}" stroke-width="4" opacity="0.65"/>
    <path d="M300 520c30 90 110 140 190 140" fill="none" stroke="#FFFFFF" stroke-width="14" opacity="0.6" stroke-linecap="round"/>
    <path d="M238 410h124c-6 78-40 128-62 128s-56-50-62-128z" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3" opacity="0.95"/>
    <ellipse cx="300" cy="410" rx="62" ry="17" fill="#F8EFDC" stroke="${C.porcelainDeep}" stroke-width="3"/>
  `);
}

function glasses() {
  const glass = (x, w, h) => `
    <path d="M${x - w / 2} ${470} L${x - w / 2 + 8} ${470 + h} Q${x} ${490 + h} ${x + w / 2 - 8} ${470 + h} L${x + w / 2} ${470}Z"
      fill="url(#glass)" stroke="#B9CEC9" stroke-width="3" opacity="0.95"/>
    <ellipse cx="${x}" cy="470" rx="${w / 2}" ry="${w * 0.13}" fill="#F7FCFA" stroke="#B9CEC9" stroke-width="3"/>
    <ellipse cx="${x}" cy="${470 + h * 0.55}" rx="${w / 2 - 24}" ry="${w * 0.1}" fill="#DCEBE7" opacity="0.7"/>
    <path d="M${x - w / 2 + 14} ${492} L${x - w / 2 + 22} ${470 + h - 12}" stroke="#FFFFFF" stroke-width="9" opacity="0.85" stroke-linecap="round"/>
    <path d="M${x} ${470 + h} v100" stroke="#C4D6D2" stroke-width="9"/>
    <ellipse cx="${x}" cy="${580 + h - 20}" rx="62" ry="15" fill="#E9F3F0" stroke="#B9CEC9" stroke-width="3"/>`;
  return wrap(`
    ${glass(370, 140, 190)}
    ${glass(540, 120, 160)}
  `);
}

function cups() {
  return wrap(`
    <ellipse cx="455" cy="620" rx="196" ry="52" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <ellipse cx="455" cy="612" rx="134" ry="34" fill="none" stroke="${C.gold}" stroke-width="3" opacity="0.55"/>
    <path d="M330 500h250v40c0 62-56 108-125 108S330 602 330 540z" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <path d="M580 520c46-6 62 30 56 52-8 30-32 40-56 38" fill="none" stroke="${C.porcelainDeep}" stroke-width="16"/>
    <path d="M588 528c30-2 40 20 34 38-4 14-18 22-32 22" fill="none" stroke="${C.porcelain}" stroke-width="7"/>
    <ellipse cx="455" cy="500" rx="125" ry="31" fill="#F7EDD9" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <ellipse cx="455" cy="498" rx="100" ry="22" fill="#6B3F2A"/>
    <ellipse cx="455" cy="494" rx="100" ry="22" fill="#8A5A3B"/>
    <ellipse cx="455" cy="492" rx="74" ry="14" fill="#A9744C" opacity="0.85"/>
    <ellipse cx="455" cy="500" rx="125" ry="31" fill="none" stroke="${C.gold}" stroke-width="3.5" opacity="0.6"/>
    <path d="M352 560c22 44 60 70 100 72" fill="none" stroke="#FFFFFF" stroke-width="12" opacity="0.5" stroke-linecap="round"/>
  `);
}

function teapot() {
  return wrap(`
    <path d="M330 490h250c-6 104-58 168-125 168s-119-64-125-168z" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <path d="M330 520c-46 6-78 40-84 76 26-10 52-22 74-40" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M580 510c44 22 58 78 18 108 4-40-8-74-34-92z" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <path d="M352 508c0-46 46-70 103-70s103 24 103 70" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <ellipse cx="455" cy="506" rx="126" ry="34" fill="#F7EEDA" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <ellipse cx="455" cy="504" rx="126" ry="34" fill="none" stroke="${C.gold}" stroke-width="3.5" opacity="0.6"/>
    <path d="M455 438c-14 0-24-10-24-22s10-18 24-18 24 6 24 18-10 22-24 22z" fill="url(#gold)"/>
    <circle cx="455" cy="412" r="9" fill="${C.goldDark}"/>
    <path d="M332 556c14 46 46 78 88 90" fill="none" stroke="#FFFFFF" stroke-width="13" opacity="0.55" stroke-linecap="round"/>
    <path d="M360 480h190" stroke="${C.gold}" stroke-width="3" opacity="0.5"/>
  `);
}

function pan() {
  return wrap(`
    <g transform="translate(420 505) scale(0.86) translate(-420 -505)">
    <ellipse cx="420" cy="520" rx="220" ry="220" fill="#54575C"/>
    <ellipse cx="420" cy="514" rx="216" ry="216" fill="#63676D"/>
    <ellipse cx="420" cy="510" rx="188" ry="188" fill="#3C3F44"/>
    <ellipse cx="420" cy="508" rx="188" ry="188" fill="none" stroke="#8A8E94" stroke-width="3"/>
    <path d="M640 500h190c18 0 32 14 32 30s-14 30-32 30H636" fill="url(#steel)" stroke="#8F9498" stroke-width="3"/>
    <path d="M700 526h130" stroke="#F4F6F7" stroke-width="6" opacity="0.7"/>
    <path d="M252 366c-8 40 0 84 24 112" fill="none" stroke="#C9CDD1" stroke-width="12" stroke-linecap="round"/>
    <ellipse cx="420" cy="508" rx="150" ry="150" fill="none" stroke="#6E7278" stroke-width="2" opacity="0.9"/>
    <path d="M300 420a150 150 0 0 1 96-92" fill="none" stroke="#A9ADB3" stroke-width="10" opacity="0.5" stroke-linecap="round"/>
    </g>
  `);
}

function pots() {
  return wrap(`
    <path d="M300 470h280v150c0 40-32 68-72 68h-136c-40 0-72-28-72-68z" fill="url(#steel)" stroke="#8C9195" stroke-width="3"/>
    <ellipse cx="440" cy="470" rx="140" ry="38" fill="#E4E7E9" stroke="#8C9195" stroke-width="3"/>
    <ellipse cx="440" cy="470" rx="140" ry="38" fill="none" stroke="#F7F9FA" stroke-width="5" opacity="0.8"/>
    <path d="M300 512h-58c-16 0-26 14-26 28s10 28 26 28h58" fill="none" stroke="#8C9195" stroke-width="20"/>
    <path d="M582 512h58c16 0 26 14 26 28s-10 28-26 28h-58" fill="none" stroke="#8C9195" stroke-width="20"/>
    <path d="M370 418h140c0-14-30-22-70-22s-70 8-70 22z" fill="url(#steel)" stroke="#8C9195" stroke-width="3"/>
    <rect x="428" y="384" width="24" height="26" rx="10" fill="${C.burgundy}"/>
    <path d="M342 540c0 60 20 104 64 122" fill="none" stroke="#FFFFFF" stroke-width="14" opacity="0.55" stroke-linecap="round"/>
    <ellipse cx="440" cy="468" rx="96" ry="24" fill="#C9CDD1" opacity="0.6"/>
  `);
}

function utensils() {
  const spoon = `<path d="M380 330v300" stroke="${C.woodDark}" stroke-width="16" stroke-linecap="round"/>
    <ellipse cx="380" cy="300" rx="52" ry="66" fill="url(#wood)" stroke="${C.woodDark}" stroke-width="4"/>`;
  return wrap(`
    <path d="M300 470h300v110c0 44-64 76-150 76s-150-32-150-76z" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <ellipse cx="450" cy="470" rx="150" ry="40" fill="#F5EAD3" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <ellipse cx="450" cy="470" rx="150" ry="40" fill="none" stroke="${C.gold}" stroke-width="3" opacity="0.5"/>
    <g transform="rotate(-8 360 380)">
      ${spoon}
    </g>
    <g transform="rotate(10 500 380)">
      <path d="M500 300v330" stroke="${C.woodDark}" stroke-width="15" stroke-linecap="round"/>
      <rect x="466" y="250" width="68" height="76" rx="14" fill="url(#wood)" stroke="${C.woodDark}" stroke-width="4"/>
      <path d="M480 266v38M500 262v46M520 266v38" stroke="#F0DFC4" stroke-width="5" stroke-linecap="round"/>
    </g>
    <g transform="rotate(-20 580 340)">
      <path d="M580 330v310" stroke="${C.steelDark}" stroke-width="13" stroke-linecap="round"/>
      <path d="M580 250c-40 30-40 80 0 80s40-50 0-80z" fill="none" stroke="${C.steelDark}" stroke-width="6"/>
      <path d="M556 268c8 40 40 40 48 0M580 258v72" stroke="${C.steelDark}" stroke-width="4"/>
    </g>
  `);
}

function cutlery() {
  const fork = (x) => `
    <path d="M${x} 420v190" stroke="${C.steelDark}" stroke-width="16" stroke-linecap="round"/>
    <path d="M${x - 26} 300v96c0 24 12 34 26 34s26-10 26-34v-96" fill="url(#steel)" stroke="${C.steelDark}" stroke-width="3"/>
    <path d="M${x - 14} 306v74M${x} 306v74M${x + 14} 306v74" stroke="#F2F5F6" stroke-width="5" stroke-linecap="round"/>`;
  return wrap(`
    ${fork(330)}
    <path d="M455 300v310" stroke="${C.steelDark}" stroke-width="14" stroke-linecap="round"/>
    <path d="M455 300c34 36 40 92 40 130h-80c0-38 6-94 40-130z" fill="url(#steel)" stroke="${C.steelDark}" stroke-width="3"/>
    <path d="M578 300v310" stroke="${C.steelDark}" stroke-width="16" stroke-linecap="round"/>
    <path d="M578 300c22 0 30 18 30 42v52c0 22-12 34-30 34s-30-12-30-34v-52c0-24 8-42 30-42z" fill="url(#steel)" stroke="${C.steelDark}" stroke-width="3"/>
    <path d="M562 316v86" stroke="#F4F7F8" stroke-width="6" stroke-linecap="round"/>
  `);
}

function storage() {
  return wrap(`
    <rect x="352" y="360" width="220" height="300" rx="26" fill="url(#glass)" stroke="#AFC6C1" stroke-width="3"/>
    <rect x="352" y="360" width="220" height="70" rx="26" fill="#F9EFDA" opacity="0.8"/>
    <rect x="332" y="326" width="260" height="46" rx="14" fill="url(#wood)" stroke="${C.woodDark}" stroke-width="3"/>
    <path d="M370 396h184" stroke="#8FA8A3" stroke-width="3" opacity="0.7"/>
    <rect x="378" y="470" width="168" height="160" rx="12" fill="#D9C39A" opacity="0.55"/>
    <path d="M398 520h128M398 556h128M398 592h128" stroke="#B79C6D" stroke-width="5" opacity="0.5"/>
    <path d="M390 380v250" stroke="#FFFFFF" stroke-width="12" opacity="0.65" stroke-linecap="round"/>
    <path d="M660 520h84c8 0 14 6 14 14v110c0 14-10 22-22 22h-68c-12 0-22-8-22-22V534c0-8 6-14 14-14z" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <rect x="638" y="486" width="128" height="44" rx="16" fill="${C.burgundy}"/>
    <path d="M672 590h60" stroke="${C.gold}" stroke-width="4" opacity="0.8"/>
  `);
}

function baking() {
  return wrap(`
    <ellipse cx="430" cy="500" rx="220" ry="70" fill="url(#steel)" stroke="#8F9498" stroke-width="3"/>
    <path d="M210 500v90c0 46 98 82 220 82s220-36 220-82v-90" fill="url(#steel)" stroke="#8F9498" stroke-width="3"/>
    <ellipse cx="430" cy="500" rx="184" ry="52" fill="#20232A"/>
    <ellipse cx="430" cy="496" rx="184" ry="52" fill="#2E3238"/>
    <path d="M250 520v70c0 30 80 56 180 56s180-26 180-56v-70" fill="none" stroke="#EDF0F2" stroke-width="5" opacity="0.55"/>
    <path d="M660 440h150c16 0 26 12 26 28v18c0 16-10 28-26 28H660" fill="url(#wood)" stroke="${C.woodDark}" stroke-width="3"/>
    <rect x="284" y="416" width="30" height="72" rx="12" fill="${C.burgundy}"/>
    <rect x="546" y="416" width="30" height="72" rx="12" fill="${C.burgundy}"/>
  `);
}

function textile() {
  const towel = (y, h, w, x, tone) => `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${tone}" stroke="#D2BC96" stroke-width="3"/>
    <path d="M${x + 16} ${y + h * 0.32}h${w - 32}M${x + 16} ${y + h * 0.64}h${w - 32}" stroke="${C.gold}" stroke-width="4" opacity="0.5"/>`;
  return wrap(`
    ${towel(560, 74, 360, 270, '#EFE2C8')}
    ${towel(486, 74, 380, 260, '#E7D6B8')}
    ${towel(412, 74, 400, 250, '#F4E9D6')}
    <rect x="250" y="388" width="400" height="24" rx="12" fill="${C.burgundy}"/>
    <path d="M270 430v96M630 430v96" stroke="#D9C4A1" stroke-width="4" stroke-dasharray="6 10"/>
  `);
}

function kettle() {
  return wrap(`
    <ellipse cx="450" cy="672" rx="170" ry="34" fill="#E3E6E8" stroke="#9A9FA4" stroke-width="3"/>
    <path d="M312 470h276c0 96-30 176-138 176S312 566 312 470z" fill="url(#steel)" stroke="#8C9195" stroke-width="3"/>
    <ellipse cx="450" cy="470" rx="138" ry="38" fill="#EDF0F2" stroke="#8C9195" stroke-width="3"/>
    <path d="M450 432h-64c-30 0-46-26-46-52h220c0 26-16 52-46 52z" fill="url(#steel)" stroke="#8C9195" stroke-width="3"/>
    <rect x="432" y="364" width="36" height="26" rx="10" fill="${C.burgundy}"/>
    <path d="M330 500c0 70 24 118 82 138" fill="none" stroke="#FFFFFF" stroke-width="14" opacity="0.6" stroke-linecap="round"/>
    <path d="M584 486c40 0 62 26 62 62s-22 62-62 62" fill="none" stroke="#8C9195" stroke-width="22"/>
    <path d="M584 486c40 0 62 26 62 62s-22 62-62 62" fill="none" stroke="#D5D9DC" stroke-width="10"/>
    <path d="M450 470V400" stroke="${C.burgundy}" stroke-width="10" opacity="0.0"/>
  `);
}

function table() {
  return wrap(`
    <rect x="180" y="300" width="540" height="360" rx="24" fill="url(#cloth)" stroke="#D6BE98" stroke-width="3" transform="rotate(-4 450 480)"/>
    <ellipse cx="430" cy="470" rx="180" ry="150" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <ellipse cx="430" cy="470" rx="132" ry="108" fill="none" stroke="${C.gold}" stroke-width="3.5" opacity="0.6"/>
    <ellipse cx="430" cy="470" rx="86" ry="70" fill="#F6EAD4"/>
    <circle cx="600" cy="570" r="54" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <circle cx="600" cy="570" r="34" fill="#EADCC0"/>
    <path d="M300 610h150" stroke="${C.steelDark}" stroke-width="9" stroke-linecap="round"/>
    <path d="M312 592v40M330 588v48" stroke="${C.steelDark}" stroke-width="6" stroke-linecap="round"/>
    <path d="M540 330v120" stroke="${C.steelDark}" stroke-width="8" stroke-linecap="round"/>
    <path d="M540 330c16 18 18 44 18 60h-36c0-16 2-42 18-60z" fill="${C.steel}"/>
  `);
}

function board() {
  return wrap(`
    <path d="M300 330h230c70 0 120 58 120 128v130c0 44-34 78-78 78H300c-30 0-52-22-52-52V382c0-30 22-52 52-52z" fill="url(#wood)" stroke="${C.woodDark}" stroke-width="3"/>
    <rect x="248" y="382" width="352" height="284" rx="20" fill="none" stroke="#E9CFA8" stroke-width="4" opacity="0.7"/>
    <circle cx="600" cy="394" r="34" fill="#F3E3C8" stroke="${C.woodDark}" stroke-width="3"/>
    <path d="M300 470h240M300 530h240M300 590h150" stroke="#B98C58" stroke-width="4" opacity="0.5"/>
    <path d="M640 470l90-40c14-6 26 6 20 20l-34 78z" fill="url(#steel)" stroke="#8C9195" stroke-width="3"/>
    <ellipse cx="450" cy="712" rx="200" ry="30" fill="none"/>
  `);
}

function colander() {
  return wrap(`
    <path d="M290 450h340c-6 120-80 210-170 210s-164-90-170-210z" fill="url(#steel)" stroke="#8C9195" stroke-width="3"/>
    <ellipse cx="460" cy="450" rx="170" ry="46" fill="#E8EBED" stroke="#8C9195" stroke-width="3"/>
    <ellipse cx="460" cy="450" rx="140" ry="34" fill="#C9CDD1"/>
    <path d="M290 486h-70c-14 0-22 12-22 24s8 24 22 24h74" fill="none" stroke="#9A9FA4" stroke-width="16"/>
    <path d="M630 486h70c14 0 22 12 22 24s-8 24-22 24h-74" fill="none" stroke="#9A9FA4" stroke-width="16"/>
    <g fill="#787D82">
      <circle cx="370" cy="530" r="9"/><circle cx="420" cy="556" r="9"/><circle cx="470" cy="562" r="9"/>
      <circle cx="520" cy="546" r="9"/><circle cx="556" cy="512" r="9"/><circle cx="400" cy="600" r="9"/>
      <circle cx="450" cy="620" r="9"/><circle cx="500" cy="606" r="9"/><circle cx="330" cy="500" r="8"/>
    </g>
  `);
}

function napkins() {
  return wrap(`
    <rect x="270" y="470" width="360" height="220" rx="18" fill="#F5EAD6" stroke="#D9C4A1" stroke-width="3" transform="rotate(-6 450 580)"/>
    <rect x="280" y="440" width="340" height="200" rx="16" fill="#FBF3E3" stroke="#D9C4A1" stroke-width="3" transform="rotate(3 450 540)"/>
    <rect x="292" y="408" width="320" height="190" rx="16" fill="#FFF9EE" stroke="#D9C4A1" stroke-width="3" transform="rotate(-2 450 500)"/>
    <ellipse cx="452" cy="500" rx="86" ry="26" fill="none" stroke="${C.gold}" stroke-width="9"/>
    <ellipse cx="452" cy="500" rx="86" ry="26" fill="none" stroke="${C.goldDark}" stroke-width="3"/>
    <path d="M452 474c-26-40-76-30-58 14 8 20 34 30 58 40 24-10 50-20 58-40 18-44-32-54-58-14z" fill="${C.burgundy}" opacity="0.9"/>
    <path d="M330 620h240" stroke="#E2CFAC" stroke-width="4" stroke-dasharray="8 10"/>
  `);
}

function wine() {
  const glass = (x, scale) => `
    <g transform="translate(${x} 0) scale(${scale}) translate(${-x} 0)">
      <path d="M${x - 62} 330c0 96 26 148 62 148s62-52 62-148z" fill="url(#glass)" stroke="#B9CEC9" stroke-width="3"/>
      <ellipse cx="${x}" cy="330" rx="62" ry="17" fill="#F7FCFA" stroke="#B9CEC9" stroke-width="3"/>
      <path d="M${x - 54} 372c0 74 18 110 54 110s54-36 54-110z" fill="#6E1B2B" opacity="0.85"/>
      <ellipse cx="${x}" cy="372" rx="54" ry="15" fill="#8B2436" opacity="0.9"/>
      <path d="M${x} 478v120" stroke="#C4D6D2" stroke-width="10"/>
      <ellipse cx="${x}" cy="600" rx="70" ry="17" fill="#E9F3F0" stroke="#B9CEC9" stroke-width="3"/>
      <path d="M${x - 44} 350c-6 60 8 96 20 108" fill="none" stroke="#FFFFFF" stroke-width="9" opacity="0.8" stroke-linecap="round"/>
    </g>`;
  return wrap(`
    ${glass(370, 1)}
    ${glass(540, 0.86)}
  `);
}

function cleaning() {
  return wrap(`
    <path d="M300 420h120v270c0 34-24 56-60 56s-60-22-60-56z" fill="#F6EBD6" stroke="#D6BE98" stroke-width="3"/>
    <path d="M300 420h120v90H300z" fill="${C.burgundy}" opacity="0.85"/>
    <rect x="338" y="360" width="44" height="62" rx="10" fill="#D6BE98"/>
    <path d="M360 360V300c0-16 12-26 26-26h30" fill="none" stroke="#B79C6D" stroke-width="12" stroke-linecap="round"/>
    <path d="M416 274h60c10 0 16 8 14 18l-10 44h-64z" fill="${C.gold}"/>
    <path d="M470 300l56-30M470 316l56 10" stroke="${C.gold}" stroke-width="6" stroke-linecap="round"/>
    <path d="M360 452v120" stroke="#FFFFFF" stroke-width="12" opacity="0.7" stroke-linecap="round"/>
    <rect x="540" y="480" width="150" height="230" rx="20" fill="url(#wood)" stroke="${C.woodDark}" stroke-width="3"/>
    <path d="M540 560h150M540 630h150" stroke="${C.woodDark}" stroke-width="4" opacity="0.6"/>
    <path d="M570 480v-60c0-16 16-26 45-26s45 10 45 26v60" fill="none" stroke="${C.woodDark}" stroke-width="16"/>
  `);
}

function tools() {
  return wrap(`
    <g transform="rotate(-24 450 480)">
      <path d="M300 480h250" stroke="${C.burgundy}" stroke-width="34" stroke-linecap="round"/>
      <path d="M540 480h90" stroke="${C.steel}" stroke-width="26" stroke-linecap="round"/>
      <path d="M620 458h50v44h-50z" fill="url(#steel)" stroke="#8C9195" stroke-width="3"/>
      <path d="M660 466v28" stroke="${C.goldDark}" stroke-width="4"/>
    </g>
    <g transform="rotate(38 520 480)">
      <path d="M330 480h230" stroke="#B98C58" stroke-width="30" stroke-linecap="round"/>
      <path d="M556 462h70v36h-70z" fill="url(#steel)" stroke="#8C9195" stroke-width="3"/>
      <path d="M616 456h16v48h-16z" fill="${C.steelDark}"/>
    </g>
    <circle cx="330" cy="480" r="0" fill="none"/>
  `);
}

function bulbs() {
  return wrap(`
    <path d="M450 270c-84 0-146 62-146 140 0 56 28 92 58 120 18 16 26 30 28 52h120c2-22 10-36 28-52 30-28 58-64 58-120 0-78-62-140-146-140z" fill="#FDF7E8" stroke="${C.gold}" stroke-width="4"/>
    <path d="M394 480h112" stroke="${C.gold}" stroke-width="4"/>
    <path d="M400 424c-20-28-26-56-10-88 10-20 26-34 44-42" fill="none" stroke="#E8CD96" stroke-width="10" stroke-linecap="round"/>
    <path d="M372 582h156v26c0 22-16 38-38 38h-80c-22 0-38-16-38-38z" fill="url(#steel)" stroke="#8C9195" stroke-width="3"/>
    <path d="M388 606h124M394 570h112" stroke="#8C9195" stroke-width="4"/>
    <path d="M450 560v-84M420 552l-14-56M480 552l14-56" stroke="#D8B978" stroke-width="4"/>
    <circle cx="450" cy="420" r="52" fill="${C.flame}" opacity="0.18"/>
    <circle cx="450" cy="420" r="22" fill="${C.flame}" opacity="0.4"/>
  `);
}

function garden() {
  return wrap(`
    <path d="M330 500h240l-26 190c-4 26-28 44-54 44H410c-26 0-50-18-54-44z" fill="#C98A5E" stroke="#A96C42" stroke-width="3"/>
    <rect x="312" y="470" width="276" height="52" rx="16" fill="#D89B6C" stroke="#A96C42" stroke-width="3"/>
    <ellipse cx="450" cy="470" rx="112" ry="20" fill="#5C4534"/>
    <path d="M450 452V330" stroke="${C.green}" stroke-width="10" stroke-linecap="round"/>
    <path d="M450 400c-46-6-72-34-76-72 46 2 72 28 76 72z" fill="#8CA070" stroke="#6E8455" stroke-width="3"/>
    <path d="M450 372c46-6 72-34 76-72-46 2-72 28-76 72z" fill="#9CB27B" stroke="#6E8455" stroke-width="3"/>
    <path d="M450 330c-20-30-16-62 4-84 20 26 22 56-4 84z" fill="#7C9463" stroke="#6E8455" stroke-width="3"/>
    <path d="M450 336c-2-40 8-70 26-90" fill="none" stroke="#6E8455" stroke-width="4"/>
  `);
}

function towels() {
  return wrap(`
    <rect x="256" y="360" width="388" height="300" rx="28" fill="url(#cloth)" stroke="#D2BC96" stroke-width="3"/>
    <path d="M256 440h388M256 520h388M256 600h388" stroke="${C.gold}" stroke-width="5" opacity="0.35"/>
    <rect x="256" y="466" width="388" height="26" fill="${C.burgundy}" opacity="0.85"/>
    <path d="M280 620c0 26 12 40 26 40s26-14 26-40M568 620c0 26 12 40 26 40s26-14 26-40" fill="none" stroke="#D2BC96" stroke-width="5"/>
    <path d="M290 390v80" stroke="#FFFFFF" stroke-width="10" opacity="0.55" stroke-linecap="round"/>
  `);
}

function soap() {
  return wrap(`
    <rect x="350" y="400" width="190" height="290" rx="40" fill="#F3E6CE" stroke="#D2BC96" stroke-width="3"/>
    <rect x="350" y="400" width="190" height="120" rx="40" fill="${C.burgundy}" opacity="0.9"/>
    <rect x="418" y="352" width="54" height="56" rx="10" fill="#D6BE98"/>
    <path d="M445 352v-46h64c16 0 26 12 26 28v14" fill="none" stroke="#B79C6D" stroke-width="14" stroke-linecap="round"/>
    <path d="M535 320h-66" stroke="#B79C6D" stroke-width="12" stroke-linecap="round"/>
    <path d="M390 466h110" stroke="${C.gold}" stroke-width="4" opacity="0.85"/>
    <path d="M472 470c18 0 30 12 30 30s-12 30-30 30-30-12-30-30" fill="none" stroke="#D2BC96" stroke-width="6" stroke-linecap="round"/>
    <rect x="580" y="540" width="120" height="150" rx="18" fill="url(#wood)" stroke="${C.woodDark}" stroke-width="3"/>
    <path d="M600 570h80M600 600h80" stroke="#EFD9B4" stroke-width="6" stroke-linecap="round"/>
  `);
}

function stationery() {
  return wrap(`
    <rect x="270" y="360" width="300" height="360" rx="20" fill="#FBF3E3" stroke="#D9C4A1" stroke-width="3" transform="rotate(-8 420 540)"/>
    <rect x="290" y="340" width="300" height="360" rx="20" fill="#FFF9ED" stroke="#D9C4A1" stroke-width="3" transform="rotate(-3 430 520)"/>
    <rect x="306" y="372" width="300" height="360" rx="20" fill="#FEFBF4" stroke="#D9C4A1" stroke-width="3"/>
    <rect x="306" y="372" width="34" height="360" rx="16" fill="${C.burgundy}"/>
    <path d="M380 470h180M380 520h180M380 570h120M380 620h150" stroke="#D9C4A1" stroke-width="6" stroke-linecap="round"/>
    <g transform="rotate(38 620 470)">
      <rect x="604" y="300" width="30" height="250" fill="url(#gold)"/>
      <path d="M604 550h30l-15 46z" fill="#EFD9B4"/>
      <path d="M604 300h30v-22c0-10-8-16-15-16s-15 6-15 16z" fill="${C.burgundy}"/>
      <path d="M608 300h22" stroke="${C.goldDark}" stroke-width="3"/>
    </g>
  `);
}

function auto() {
  return wrap(`
    <circle cx="450" cy="490" r="190" fill="none" stroke="#3D3D40" stroke-width="46"/>
    <circle cx="450" cy="490" r="190" fill="none" stroke="#5A5A5E" stroke-width="16"/>
    <path d="M450 300v110M316 568l96-64M584 568l-96-64" stroke="#4A4A4E" stroke-width="40" stroke-linecap="round"/>
    <circle cx="450" cy="490" r="62" fill="#4A4A4E" stroke="#2F2F31" stroke-width="8"/>
    <circle cx="450" cy="490" r="30" fill="${C.gold}"/>
    <path d="M450 300a190 190 0 0 1 164 96" fill="none" stroke="#F2F4F5" stroke-width="6" opacity="0.35"/>
  `);
}

function appliance() {
  return wrap(`
    <rect x="330" y="430" width="240" height="270" rx="34" fill="url(#steel)" stroke="#8C9195" stroke-width="3"/>
    <path d="M352 470h196" stroke="#F4F7F8" stroke-width="8" opacity="0.6" stroke-linecap="round"/>
    <rect x="374" y="520" width="152" height="60" rx="14" fill="#3B3B3D"/>
    <circle cx="404" cy="550" r="16" fill="${C.gold}"/>
    <path d="M450 430V330" stroke="#D5D9DC" stroke-width="26"/>
    <path d="M400 330h100c14 0 22 10 22 24v22H378v-22c0-14 8-24 22-24z" fill="url(#glass)" stroke="#AFC6C1" stroke-width="3"/>
    <path d="M400 306h100" stroke="#B9CEC9" stroke-width="10" stroke-linecap="round"/>
    <rect x="424" y="262" width="52" height="46" rx="16" fill="${C.burgundy}"/>
    <ellipse cx="450" cy="700" rx="120" ry="24" fill="#E3E6E8" opacity="0.0"/>
  `);
}

function mirror() {
  return wrap(`
    <ellipse cx="450" cy="470" rx="196" ry="240" fill="none" stroke="url(#gold)" stroke-width="26"/>
    <ellipse cx="450" cy="470" rx="180" ry="224" fill="#E7F1EF" stroke="#CBDCD8" stroke-width="3"/>
    <path d="M330 590c20-130 90-200 180-230" stroke="#FFFFFF" stroke-width="22" opacity="0.75" stroke-linecap="round"/>
    <path d="M342 620c28-90 84-150 140-176" stroke="#FFFFFF" stroke-width="10" opacity="0.55" stroke-linecap="round"/>
    <path d="M450 240c-14 0-24-10-24-22s10-18 24-18 24 6 24 18-10 22-24 22z" fill="url(#gold)"/>
    <circle cx="450" cy="212" r="9" fill="${C.goldDark}"/>
  `);
}

function vase() {
  return wrap(`
    <path d="M450 430c-56 0-108 44-108 108 0 84 54 116 54 156 0 22-14 34-14 50h136c0-16-14-28-14-50 0-40 54-72 54-156 0-64-52-108-108-108z" fill="url(#porc)" stroke="${C.porcelainDeep}" stroke-width="3"/>
    <path d="M402 430h96" stroke="${C.gold}" stroke-width="4" opacity="0.7"/>
    <path d="M450 424c-6-90 24-150 66-196" fill="none" stroke="${C.green}" stroke-width="7" stroke-linecap="round"/>
    <path d="M450 424c-10-70-42-116-84-146" fill="none" stroke="${C.green}" stroke-width="7" stroke-linecap="round"/>
    <path d="M516 228c34-10 58-2 70 18-30 12-54 6-70-18z" fill="#8CA070" stroke="#6E8455" stroke-width="3"/>
    <path d="M366 278c-30-14-40-36-34-60 30 8 44 28 34 60z" fill="#9CB27B" stroke="#6E8455" stroke-width="3"/>
    <path d="M482 306c30-16 56-12 74 6-26 20-54 16-74-6z" fill="#7C9463" stroke="#6E8455" stroke-width="3"/>
    <path d="M384 540c10 50 34 80 62 92" fill="none" stroke="#FFFFFF" stroke-width="12" opacity="0.6" stroke-linecap="round"/>
  `);
}

function toys() {
  return wrap(`
    <rect x="300" y="520" width="150" height="150" rx="18" fill="${C.burgundy}" stroke="#7C2C38" stroke-width="3"/>
    <rect x="460" y="520" width="150" height="150" rx="18" fill="${C.gold}" stroke="${C.goldDark}" stroke-width="3"/>
    <rect x="380" y="360" width="150" height="150" rx="18" fill="#8CA070" stroke="#6E8455" stroke-width="3"/>
    <path d="M330 560h90M330 600h90M330 640h90" stroke="#FFFFFF" stroke-width="6" opacity="0.25"/>
    <path d="M490 560h90M490 600h90M490 640h90" stroke="#FFFFFF" stroke-width="6" opacity="0.3"/>
    <circle cx="455" cy="435" r="26" fill="#FDF7E8" stroke="#E2CFAC" stroke-width="3"/>
  `);
}

function disposable() {
  return wrap(`
    <path d="M350 430h200l-18 220c-2 26-24 44-50 44h-64c-26 0-48-18-50-44z" fill="#FBF3E3" stroke="#D9C4A1" stroke-width="3"/>
    <ellipse cx="450" cy="430" rx="100" ry="26" fill="#FFF9EE" stroke="#D9C4A1" stroke-width="3"/>
    <ellipse cx="450" cy="430" rx="72" ry="16" fill="#CBB08A" opacity="0.5"/>
    <path d="M368 500h164M372 560h156M378 620h144" stroke="${C.burgundy}" stroke-width="5" opacity="0.55"/>
    <circle cx="450" cy="360" r="54" fill="#F5E9D4" stroke="#D9C4A1" stroke-width="3"/>
    <ellipse cx="450" cy="360" rx="34" ry="12" fill="#D9C4A1"/>
  `);
}

function candle() {
  return wrap(`
    <path d="M330 620c0-40 54-64 120-64s120 24 120 64-54 64-120 64-120-24-120-64z" fill="url(#gold)" stroke="${C.goldDark}" stroke-width="3"/>
    <rect x="390" y="470" width="120" height="140" rx="10" fill="#FBF1DC" stroke="#E2CFAC" stroke-width="3"/>
    <path d="M450 470v-28" stroke="#6B4A2E" stroke-width="6"/>
    <path d="M450 442c-20-18-18-46 0-64 18 18 20 46 0 64z" fill="${C.flame}"/>
    <path d="M450 430c-10-10-8-26 0-36 8 10 10 26 0 36z" fill="#FFE9B0"/>
    <path d="M410 500c-38 10-62 34-62 62" fill="none" stroke="#FFFFFF" stroke-width="10" opacity="0.35" stroke-linecap="round"/>
    <circle cx="450" cy="584" r="0" fill="none"/>
  `);
}

function basket() {
  return wrap(`
    <path d="M300 470h300l-34 190c-6 30-32 50-62 50H396c-30 0-56-20-62-50z" fill="url(#wood)" stroke="${C.woodDark}" stroke-width="3"/>
    <path d="M310 520h280M316 570h268M322 620h256" stroke="#B98C58" stroke-width="4" opacity="0.6"/>
    <path d="M330 470c0-52 54-94 120-94s120 42 120 94" fill="none" stroke="${C.woodDark}" stroke-width="16"/>
    <path d="M320 486h260" stroke="#EFD9B4" stroke-width="8" opacity="0.7"/>
    <path d="M360 470c8-30 44-52 90-52s82 22 90 52" fill="none" stroke="#D8AF7C" stroke-width="5"/>
    <rect x="278" y="452" width="344" height="34" rx="17" fill="#D8AF7C" stroke="${C.woodDark}" stroke-width="3"/>
  `);
}

const images = {
  plates, bowls, glasses, cups, teapot, pan, pots, utensils, cutlery, storage, baking,
  textile, kettle, table, board, colander, napkins, wine, cleaning, tools, bulbs, garden,
  towels, soap, stationery, auto, appliance, mirror, vase, toys, disposable, candle, basket
};

let written = 0;
for (const [key, fn] of Object.entries(images)) {
  const svg = fn();
  fs.writeFileSync(path.join(outDir, key + '.svg'), svg, 'utf8');
  written++;
}
console.log('written ' + written + ' svg files');
