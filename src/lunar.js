// lunar.js — Cálculos lunares para "Calendario Lunar del Huerto"
// Núcleo astronómico: suncalc (fase, iluminación) + astronomia (longitud eclíptica
// de la Luna y declinación) para la posición zodiacal y el movimiento
// ascendente/descendente (savias).
import * as SunCalc from 'suncalc';
import * as astronomia from 'astronomia';

const { julian, moonposition, solar, coord } = astronomia;

const OBLIQUITY = 23.4392911 * Math.PI / 180; // obliquidad eclíptica
const J2000 = 2451545.0;

// Zodíaco tropical: 12 signos de 30° cada uno
const SIGNS = [
  { sym: '♈', name: 'Aries',       el: 'fuego'  },
  { sym: '♉', name: 'Tauro',       el: 'tierra' },
  { sym: '♊', name: 'Géminis',     el: 'aire'   },
  { sym: '♋', name: 'Cáncer',      el: 'agua'   },
  { sym: '♌', name: 'Leo',         el: 'fuego'  },
  { sym: '♍', name: 'Virgo',       el: 'tierra' },
  { sym: '♎', name: 'Libra',       el: 'aire'   },
  { sym: '♏', name: 'Escorpio',    el: 'agua'   },
  { sym: '♐', name: 'Sagitario',   el: 'fuego'  },
  { sym: '♑', name: 'Capricornio', el: 'tierra' },
  { sym: '♒', name: 'Acuario',     el: 'aire'   },
  { sym: '♓', name: 'Piscis',      el: 'agua'   },
];

function toJD(date) {
  return julian.CalendarGregorianToJD(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds()
  );
}

function norm360(deg) {
  return ((deg % 360) + 360) % 360;
}

// Longitud eclíptica tropical de la Luna (grados 0-360)
export function moonEclipticLongitude(date) {
  const jd = toJD(date);
  const p = moonposition.position(jd);
  const eq = new coord.Equatorial(p.ra, p.dec, true);
  const ec = eq.toEcliptic(OBLIQUITY);
  return norm360(ec.lon * 180 / Math.PI);
}

// Longitud eclíptica tropical del Sol (grados 0-360) — usada en validación y zodiáco solar
export function sunEclipticLongitude(date) {
  const jd = toJD(date);
  const T = (jd - J2000) / 36525;
  return norm360(solar.apparentLongitude(T) * 180 / Math.PI);
}

export function zodiacInfo(lon) {
  const idx = Math.floor(norm360(lon) / 30);
  return { ...SIGNS[idx], index: idx };
}

// Declinación lunar (grados, -90..90) — para ascendente/descendente
export function moonDeclination(date) {
  const jd = toJD(date);
  return moonposition.position(jd).dec * 180 / Math.PI;
}

// Fase lunar: nombre, icono, categoría amplia y % de iluminación
export function moonPhase(date) {
  const i = SunCalc.getMoonIllumination(date);
  const p = i.phase; // 0 nueva, 0.25 c.creciente, 0.5 llena, 0.75 c.menguante
  const fraction = Math.round(i.fraction * 100);

  let name, icon, broad;
  if (p < 0.0625 || p >= 0.9375) { name = 'Luna nueva'; icon = '🌑'; broad = 'nueva'; }
  else if (p < 0.1875) { name = 'Luna creciente'; icon = '🌒'; broad = 'creciente'; }
  else if (p < 0.3125) { name = 'Cuarto creciente'; icon = '🌓'; broad = 'creciente'; }
  else if (p < 0.4375) { name = 'Luna gibosa creciente'; icon = '🌔'; broad = 'creciente'; }
  else if (p < 0.5625) { name = 'Luna llena'; icon = '🌕'; broad = 'llena'; }
  else if (p < 0.6875) { name = 'Luna gibosa menguante'; icon = '🌖'; broad = 'menguante'; }
  else if (p < 0.8125) { name = 'Cuarto menguante'; icon = '🌗'; broad = 'menguante'; }
  else { name = 'Luna menguante'; icon = '🌘'; broad = 'menguante'; }

  // Ascendente = la Luna gana declinación (sube) respecto a mañana → la savia sube
  const decToday = moonDeclination(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12));
  const decTomorrow = moonDeclination(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 12));
  const ascending = decTomorrow > decToday;

  return { name, icon, broad, fraction, p, ascending };
}

const CROPS_BY_PHASE = {
  creciente: ['Tomate', 'Pimiento', 'Pepino', 'Lechuga', 'Maíz', 'Calabacín', 'Albahaca'],
  menguante: ['Zanahoria', 'Patata', 'Cebolla', 'Ajo', 'Remolacha', 'Nabo', 'Puerro'],
  nueva: ['Sin siembra: prepara la tierra'],
  llena: ['Cosecha y conserva'],
};

const ADVICE = {
  nueva: 'Descanso lunar. Evita sembrar: la savia está quieta. Aprovecha para preparar la tierra, abonar, hacer compost y planificar la siembra del creciente.',
  llena: 'Recolección. Cosecha frutos, corta hierbas aromáticas y medicinales (la savia está en las copas). Buen momento para conservar y secar.',
  'creciente:asc': 'Siembra de arriba. La savia sube: siembra y trasplanta cultivos de hoja y fruto (tomate, pimiento, lechuga, maíz, calabacín).',
  'creciente:desc': 'Siembra de hoja y trasplantes. Buen momento para lechugas, acelgas, coles y para trasplantar plántulas.',
  'menguante:desc': 'Siembra de raíces y poda. La savia baja: ideal para zanahoria, patata, cebolla, ajo, remolacha y para podar.',
  'menguante:asc': 'Siembra de raíces y bulbos. Zanahoria, ajo, cebolla, patata. Evita podar mientras la Luna sube.',
};

// Consejo diario completo para una fecha
export function dailyAdvice(date) {
  const ph = moonPhase(date);
  const key = ph.broad === 'creciente' || ph.broad === 'menguante'
    ? `${ph.broad}:${ph.ascending ? 'asc' : 'desc'}`
    : ph.broad;
  return {
    ...ph,
    advice: ADVICE[key],
    crops: CROPS_BY_PHASE[ph.broad],
    zodiac: zodiacInfo(moonEclipticLongitude(date)),
  };
}

// Resumen de un mes para el calendario: [{day, name, icon, broad}]
export function monthOverview(year, month) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const out = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d, 12);
    const ph = moonPhase(date);
    out.push({ day: d, name: ph.name, icon: ph.icon, broad: ph.broad });
  }
  return out;
}
