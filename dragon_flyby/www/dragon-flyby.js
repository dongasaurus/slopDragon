/**
 * Dragon Flyby for Home Assistant
 * --------------------------------
 * Every few minutes something magical crosses your dashboard: a dragon, or
 * in a holiday theme Santa's sleigh, a surfing Santa, a witch, a skeleton,
 * the Easter bunny...
 *
 * Each visitor lives in its own click-through overlay (pointer-events: none,
 * isolated in a shadow root) that is added on top of the page for the flight
 * and removed straight after, so nothing on the dashboard is touched.
 *
 * Original artwork. The dragons are inspired by "How to Train Your Dragon".
 *
 * Load it as a dashboard resource of type "JavaScript module". Options go in
 * the query string of the resource URL, for example:
 *   /local/dragon-flyby/dragon-flyby.js?interval=15&duration=5&theme=auto
 *
 *   interval    minutes between visits                        (default 15)
 *   duration    seconds on screen, 1 to 10                    (default 5)
 *   theme       dragons | christmas | australianchristmas | halloween | easter |
 *               minecraft | weather | newyear | lunarnewyear | valentines |
 *               stpatricks | diadelosmuertos | diwali | eid | birthdays |
 *               auto                                          (default dragons)
 *   dragon      random or one dragon (see DRAGONS)            (default random)
 *   unicorn     % chance a unicorn comes instead, 0 to 25     (default 5)
 *   size        small | medium | large | extralarge           (default medium)
 *   weather     weather entity for the weather theme, or auto (default auto)
 *   holidays    comma-separated holidays that auto uses       (default all)
 *   birthdays   JSON list of {name, day, month, year}         (default none)
 *   dashboards  1 = only show on dashboards                   (default 1)
 *   onload      1 = also show a few seconds after load        (default 0)
 *
 * "auto" follows the calendar (see HOLIDAYS for the order), with dragons the
 * rest of the year. On someone's birthday, birthday visitors also join
 * whatever theme is set.
 *
 * From the browser console:
 *   dragonFlyby.fly()             - a visitor from the current theme
 *   dragonFlyby.fly("halloween")  - a random visitor from a theme
 *   dragonFlyby.fly("sleigh")     - a specific visitor (see dragonFlyby.characters)
 *   dragonFlyby.weather()         - what the weather theme sees right now
 *   dragonFlyby.holiday()         - which holiday auto would pick today
 */

const VERSION = "1.8.0";
const DEFAULT_DURATION_S = 5;
const MAX_DURATION_S = 10;
const SIZES = { small: 170, medium: 250, large: 350, extralarge: 480 };
const THEMES = [
  "dragons", "christmas", "australianchristmas", "halloween", "easter", "minecraft", "weather",
  "newyear", "lunarnewyear", "valentines", "stpatricks", "diadelosmuertos", "diwali", "eid", "birthdays",
];

// Wing, tail and head pivots in SVG viewBox units (viewBox 0 -40 320 240).
const SHOULDER = "172px 97px";
const TAIL_ROOT = "118px 108px";
const NECK = "212px 102px";
const MOUTH = [289, 96];
const WING_SCALE = 1.45;
const HEAD_SCALE = 1.12;

const DRAGONS = {
  // Sleek, jet-black stealth flyer with big green eyes and a plasma blast.
  shadow: {
    name: "Shadow Wing",
    body: "#23272f", shade: "#15181d", belly: "#2f3540", line: "#4b5463",
    wing: "#2b303a", wingFar: "#181b21", bone: "#414a58", accent: "#1b1e24",
    eye: "#a8e65c", pupil: "#0a0c0f",
    head: "ears", ridge: "plates",
    blast: { kind: "ball", core: "#f4f8ff", mid: "#93b7ff", outer: "#6d47ff" },
  },
  // Bright, bird-like spiky dragon with a horned crown and a spiked tail.
  spike: {
    name: "Spike Tail",
    body: "#2e9fd2", shade: "#1c6c98", belly: "#f5d05a", line: "#164f70",
    wing: "#4bb8e2", wingFar: "#21709c", bone: "#f5d05a", accent: "#f5d05a",
    eye: "#ffd43f", pupil: "#14181c",
    head: "crown", ridge: "spikes",
    blast: { kind: "ball", core: "#ffffff", mid: "#fff3a8", outer: "#ffd43f" },
  },
  // Fiery, horned brute that breathes a proper flame.
  ember: {
    name: "Ember Horn",
    body: "#b9362c", shade: "#7b1f19", belly: "#eba843", line: "#5a1511",
    wing: "#ca4e3f", wingFar: "#84261e", bone: "#f2b64f", accent: "#3b2519",
    eye: "#ffd034", pupil: "#1b0d07",
    head: "horns", ridge: "spines",
    blast: { kind: "flame", core: "#fff7c4", mid: "#ffb400", outer: "#ff4b00" },
  },
  // Pale, shimmering night glider with ice-blue eyes.
  moon: {
    name: "Moon Glider",
    body: "#eef2f8", shade: "#c4cfdc", belly: "#ffffff", line: "#8b9bb0",
    wing: "#e3eaf3", wingFar: "#b5c2d2", bone: "#a8b7c9", accent: "#cdd8e6",
    eye: "#4db1ff", pupil: "#0c2135",
    head: "ears", ridge: "none", glow: "rgba(150, 205, 255, 0.75)",
    blast: { kind: "ball", core: "#ffffff", mid: "#d2ebff", outer: "#5cb7ff" },
  },
  // Chubby, rock-skinned bruiser with tiny buzzing wings and a club tail.
  boulder: {
    name: "Boulder Belly", art: boulderSvg, vb: [0, -30, 260, 200], scale: 0.9, cycle: 0.3, tilt: 12,
    body: "#8d6e4a", shade: "#5f4a31", belly: "#c9a66b", line: "#3e2f1e",
    wing: "#a1835c", wingFar: "#6d5438", bone: "#5f4a31", accent: "#5f4a31",
    eye: "#ffd54f", pupil: "#2b1d0e",
    blast: { kind: "lava", core: "#fff59d", mid: "#ff9800", outer: "#e65100" },
  },
  // Two heads, one body: one breathes gas, the other lights it.
  twinsnout: {
    name: "Twin Snout",
    body: "#5f9e3c", shade: "#3d6b25", belly: "#e3c95a", line: "#2f5420",
    wing: "#79b553", wingFar: "#46752d", bone: "#e3c95a", accent: "#e3b448",
    eye: "#f5d33f", pupil: "#1c2a10",
    head: "horns", ridge: "spines", heads: 2,
    blast: { kind: "gas", core: "#f1ffd1", mid: "#c5e1a5", outer: "#9ccc65" },
    blast2: { kind: "spark", core: "#fffde7", mid: "#ffd54f", outer: "#ff9800" },
  },
  // Owl-faced with a feathery crest and four wings.
  fourwing: {
    name: "Four Wing",
    body: "#b5652a", shade: "#7d421a", belly: "#f2dcb3", line: "#5a2f12",
    wing: "#d38a3f", wingFar: "#8f5222", bone: "#f2dcb3", accent: "#5a3214",
    eye: "#ffcc33", pupil: "#1b0d07",
    head: "crest", ridge: "plates", wings: 4,
    blast: { kind: "flame", core: "#fff3c4", mid: "#ffb74d", outer: "#f4511e" },
  },
  // Storm dragon with crackling stripes that spits lightning.
  sparkstorm: {
    name: "Spark Storm",
    body: "#3b2a5c", shade: "#24183a", belly: "#54447a", line: "#7e6bb0",
    wing: "#4a3670", wingFar: "#2a1d44", bone: "#80d8ff", accent: "#80d8ff",
    eye: "#80d8ff", pupil: "#0d1b2a",
    head: "horns", ridge: "spines", stripes: true, glow: "rgba(128, 216, 255, 0.55)",
    blast: { kind: "bolt", core: "#ffffff", mid: "#b3e5fc", outer: "#40c4ff" },
  },
  // Chameleon dragon: keeps changing colour and fades out mid-flight.
  shimmer: {
    name: "Shimmer Scale",
    body: "#3fa796", shade: "#2a7166", belly: "#d4ebb0", line: "#1f5a51",
    wing: "#5cc1b0", wingFar: "#2f7d70", bone: "#d4ebb0", accent: "#e6f5a8",
    eye: "#ff7043", pupil: "#2b0f05",
    head: "frills", ridge: "spines", tail: "curl", shimmer: true,
    blast: { kind: "ball", core: "#f4ff81", mid: "#c6ff00", outer: "#76ff03" },
  },
  // Baby dragon still half in its egg, flapping like mad, hiccuping smoke.
  hatchling: {
    name: "Hatchling", art: hatchlingSvg, vb: [0, -20, 200, 150], scale: 0.55, cycle: 0.25, tilt: 25, waves: [2, 3],
    body: "#4db6ac", shade: "#2e8b82", belly: "#c8f0e8", line: "#1f5f58",
    wing: "#80cbc4", wingFar: "#3a9d93", bone: "#2e8b82", accent: "#ffcc80",
    eye: "#7e57c2", pupil: "#1a1033",
    blast: { kind: "puff", core: "#ffffff", mid: "#e0e0e0", outer: "#bdbdbd" },
  },
  // Wingless water dragon that swims through the sky.
  rainweaver: {
    name: "Rain Weaver", art: rainWeaverSvg, vb: [-10, -40, 460, 170], scale: 1.6, maxWidth: 0.7,
    cycle: 0.5, tilt: 10, waves: [1, 1.8], bob: "none",
    body: "#4fb3e8", shade: "#2a7fb8", belly: "#d8f1ff", line: "#1f5f8b",
    accent: "#b39ddb", accent2: "#f3e5f5", eye: "#7e57c2", pupil: "#1a1033",
    glow: "rgba(150, 210, 255, 0.5)",
  },
};

/* ------------------------------------------------------------------------ */
/* Configuration                                                            */
/* ------------------------------------------------------------------------ */

function readConfig(url) {
  let params;
  try {
    params = new URL(url).searchParams;
  } catch (_err) {
    params = new URLSearchParams();
  }
  const num = (key, def, min, max) => {
    const value = Number.parseFloat(params.get(key));
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : def;
  };
  const bool = (key, def) =>
    params.has(key) ? /^(1|true|yes|on)$/i.test(params.get(key)) : def;
  const pick = (key, def, allowed) => {
    const value = (params.get(key) || "").toLowerCase();
    return allowed.includes(value) ? value : def;
  };
  return {
    interval: num("interval", 15, 0.25, 1440), // minutes
    duration: num("duration", DEFAULT_DURATION_S, 1, MAX_DURATION_S), // seconds
    theme: pick("theme", "dragons", [...THEMES, "auto"]),
    dragon: pick("dragon", "random", ["random", ...Object.keys(DRAGONS)]),
    unicorn: num("unicorn", 5, 0, 25), // percent
    size: pick("size", "medium", Object.keys(SIZES)),
    weather: (params.get("weather") || "").trim() || "auto",
    holidays: params.has("holidays")
      ? params.get("holidays").split(",").map((h) => h.trim().toLowerCase()).filter((h) => HOLIDAYS.includes(h))
      : [...HOLIDAYS],
    birthdays: parseBirthdays(params.get("birthdays")),
    dashboardsOnly: bool("dashboards", true),
    flyOnLoad: bool("onload", false),
  };
}

// Birthdays arrive as JSON: [{"name": "Mia", "day": 12, "month": 3, "year": 2019}].
function parseBirthdays(json) {
  let list;
  try {
    list = JSON.parse(json || "[]");
  } catch (_err) {
    return [];
  }
  if (!Array.isArray(list)) return [];
  return list
    .map((b) => ({
      name: String(b?.name ?? "").trim().slice(0, 40),
      day: Number.parseInt(b?.day, 10),
      month: Number.parseInt(b?.month, 10),
      year: Number.parseInt(b?.year, 10) || null,
    }))
    .filter((b) => b.name && b.day >= 1 && b.day <= 31 && b.month >= 1 && b.month <= 12);
}

/* ------------------------------------------------------------------------ */
/* Calendar                                                                 */
/* ------------------------------------------------------------------------ */
// Holidays that move each year are calculated, so there is no table to go
// stale: Easter by the Gregorian computus, Lunar New Year and Diwali from the
// moon (Meeus, "Astronomical Algorithms"), and Eid from the browser's Islamic
// (Umm al-Qura) calendar. Local moon sightings can shift Eid by a day.

const DAY_MS = 86400000;
const HOUR_MS = 3600000;

// Calendar date of a local Date, as a whole day number (DST-proof).
const dayNumber = (date) => Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
const ymdNumber = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY_MS);

// Easter Sunday (Gregorian calendar), anonymous Gregorian algorithm.
function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymdNumber(year, month, day);
}

// Instant (ms) of the k-th new moon after January 2000 (Meeus chapter 49).
function newMoon(k) {
  const T = k / 1236.85;
  const T2 = T * T;
  const rad = Math.PI / 180;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = (2.5534 + 29.1053567 * k - 0.0000014 * T2) * rad;
  const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T2 * T) * rad;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T2 * T) * rad;
  const O = (124.7746 - 1.56375588 * k + 0.0020672 * T2) * rad;
  const jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2
    - 0.4072 * Math.sin(Mp) + 0.17241 * E * Math.sin(M) + 0.01608 * Math.sin(2 * Mp)
    + 0.01039 * Math.sin(2 * F) + 0.00739 * E * Math.sin(Mp - M) - 0.00514 * E * Math.sin(Mp + M)
    + 0.00208 * E * E * Math.sin(2 * M) - 0.00111 * Math.sin(Mp - 2 * F) - 0.00057 * Math.sin(Mp + 2 * F)
    + 0.00056 * E * Math.sin(2 * Mp + M) - 0.00042 * Math.sin(3 * Mp) + 0.00042 * E * Math.sin(M + 2 * F)
    + 0.00038 * E * Math.sin(M - 2 * F) - 0.00024 * E * Math.sin(2 * Mp - M) - 0.00017 * Math.sin(O);
  return (jde - 2440587.5) * DAY_MS;
}

function newMoonsBetween(startMs, endMs) {
  const moons = [];
  let k = Math.floor((startMs / DAY_MS + 2440587.5 - 2451550.09766) / 29.530588861) - 1;
  for (let t = newMoon(k); t <= endMs; t = newMoon(++k)) if (t >= startMs) moons.push(t);
  return moons;
}

// Day number of an instant's calendar date in a fixed time zone (hours).
const zoneDay = (ms, offsetHours) => Math.floor((ms + offsetHours * HOUR_MS) / DAY_MS);

const yearly = new Map();
const perYear = (name, year, calc) => {
  const key = `${name}${year}`;
  if (!yearly.has(key)) yearly.set(key, calc(year));
  return yearly.get(key);
};

// Lunar New Year: the first new moon on or after 21 January, China time.
const lunarNewYear = (year) => perYear("lny", year, (y) =>
  zoneDay(newMoonsBetween(Date.UTC(y, 0, 20, 16), Date.UTC(y, 2, 1))[0], 8));

// Diwali (Lakshmi Puja): the new moon while the sun is in sidereal Libra,
// celebrated on the evening (India time) that falls in its amavasya.
function sunSiderealLongitude(ms) {
  const n = ms / DAY_MS + 2440587.5 - 2451545.0;
  const g = ((357.528 + 0.9856003 * n) * Math.PI) / 180;
  const tropical = 280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g);
  const ayanamsa = 23.853 + 0.013969 * ((ms / DAY_MS - 10957.5) / 365.25);
  return (((tropical - ayanamsa) % 360) + 360) % 360;
}

const diwali = (year) => perYear("diwali", year, (y) => {
  const moon = newMoonsBetween(Date.UTC(y, 8, 25), Date.UTC(y, 11, 5))
    .find((t) => sunSiderealLongitude(t) >= 180 && sunSiderealLongitude(t) < 210);
  const tithiStart = moon - 23.6 * HOUR_MS;
  let best = 0;
  let bestOverlap = -Infinity;
  for (let d = zoneDay(moon, 5.5) - 2; d <= zoneDay(moon, 5.5) + 1; d++) {
    const midnight = d * DAY_MS - 5.5 * HOUR_MS;
    const overlap = Math.min(midnight + 20.25 * HOUR_MS, moon) - Math.max(midnight + 17.75 * HOUR_MS, tithiStart);
    if (overlap > bestOverlap) [best, bestOverlap] = [d, overlap];
  }
  return best;
});

// Islamic date (month, day) of a calendar day.
let islamicFormat;
function islamicDate(day) {
  if (islamicFormat === undefined) {
    try {
      const f = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "numeric", timeZone: "UTC" });
      islamicFormat = f.resolvedOptions().calendar === "islamic-umalqura" ? f : null;
    } catch (_err) {
      islamicFormat = null;
    }
  }
  if (islamicFormat) {
    const parts = islamicFormat.formatToParts(new Date(day * DAY_MS + 12 * HOUR_MS));
    const get = (type) => Number.parseInt(parts.find((p) => p.type === type)?.value, 10);
    return { month: get("month"), day: get("day") };
  }
  // Tabular Islamic calendar: within a day of Umm al-Qura.
  let l = day + 2440588 - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719)
    + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50)
    - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const month = Math.floor((24 * l) / 709);
  return { month, day: l - Math.floor((709 * month) / 24) };
}

function birthdaysOn(date, birthdays) {
  return birthdays.filter((b) => b.day === date.getDate() && b.month === date.getMonth() + 1);
}

const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

function birthdayMessage(date, birthdays) {
  const today = birthdaysOn(date, birthdays);
  if (!today.length) return "Happy birthday!";
  if (today.length === 1) {
    const [b] = today;
    const age = b.year ? date.getFullYear() - b.year : 0;
    return age > 0 && age < 130 ? `Happy ${ordinal(age)} birthday, ${b.name}!` : `Happy birthday, ${b.name}!`;
  }
  const names = today.map((b) => b.name);
  return `Happy birthday, ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}!`;
}

// Auto holidays in priority order: the first one that matches today wins.
const HOLIDAYS = [
  "birthdays", "newyear", "valentines", "stpatricks", "lunarnewyear", "diwali",
  "eid", "diadelosmuertos", "easter", "halloween", "christmas",
];

const within = (day, centre, before, after) => day >= centre - before && day <= centre + after;

const HOLIDAY_TESTS = {
  birthdays: (date, cfg) => birthdaysOn(date, cfg.birthdays).length > 0,
  newyear: (date) => (date.getMonth() === 11 && date.getDate() === 31) || (date.getMonth() === 0 && date.getDate() === 1),
  valentines: (date) => date.getMonth() === 1 && date.getDate() >= 12 && date.getDate() <= 14,
  stpatricks: (date) => date.getMonth() === 2 && date.getDate() >= 15 && date.getDate() <= 17,
  lunarnewyear: (date) => within(dayNumber(date), lunarNewYear(date.getFullYear()), 1, 6),
  diwali: (date) => within(dayNumber(date), diwali(date.getFullYear()), 2, 2),
  eid: (date) => {
    const { month, day } = islamicDate(dayNumber(date));
    return (month === 10 && day <= 3) || (month === 12 && day >= 9 && day <= 13);
  },
  diadelosmuertos: (date) => date.getMonth() === 10 && date.getDate() <= 2,
  easter: (date) => within(dayNumber(date), easterSunday(date.getFullYear()), 7, 1),
  halloween: (date) => date.getMonth() === 9,
  christmas: (date) => date.getMonth() === 11,
};

// Home Assistant's country setting, else its time zone, else the browser's.
function inAustralia() {
  const config = document.querySelector("home-assistant")?.hass?.config;
  if (config?.country) return config.country === "AU";
  let zone = config?.time_zone;
  if (!zone) {
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch (_err) {
      zone = "";
    }
  }
  return /^Australia\//.test(zone || "");
}

function holidayOn(date, cfg) {
  const key = HOLIDAYS.find((h) => cfg.holidays.includes(h) && HOLIDAY_TESTS[h](date, cfg));
  if (key === "christmas" && inAustralia()) return "australianchristmas";
  return key || null;
}

/* ------------------------------------------------------------------------ */
/* Artwork                                                                  */
/* ------------------------------------------------------------------------ */

// Wing in its raised position, attached at the shoulder. The trailing edge is
// scalloped between the "finger" bones like a bat wing.
const WING_PATH =
  "M184 98 C178 72 166 52 152 39 C138 26 114 14 88 8 C95 18 97 27 95 35 " +
  "C105 37 111 43 113 51 C121 53 127 59 129 67 C137 69 141 77 141 85 " +
  "C149 87 153 93 154 99 Z";
const WING_BONES =
  "M182 97 C176 72 166 52 152 39 M152 39 L90 10 M152 39 L96 34 " +
  "M152 39 L113 50 M152 39 L129 66 M152 39 L141 84";

const TAIL_PATH =
  "M120 98 C92 95 62 104 36 92 C30 89 24 88 17 88 C24 92 30 96 37 100 " +
  "C62 114 94 117 122 118 Z";
const BODY_PATH =
  "M108 102 C126 84 172 79 200 88 C216 94 218 114 204 121 " +
  "C176 132 130 130 110 121 C102 115 102 107 108 102 Z";
const BELLY_PATH =
  "M116 117 C140 126 178 126 204 115 C199 124 182 130 160 131 " +
  "C138 131 123 125 116 117 Z";
const NECK_PATH =
  "M190 94 C204 84 220 77 236 77 L242 104 C228 106 214 114 204 119 Z";
const HEAD_PATH =
  "M228 74 C240 63 262 65 273 75 C281 81 285 88 283 94 C277 101 263 103 " +
  "251 103 C239 103 228 97 226 89 C225 83 225 78 228 74 Z";
const JAW_PATH = "M246 97 C258 101 272 99 282 93";

// Points along the spine (x, y on the top line, height) for ridge decoration.
const RIDGE_POINTS = [
  [212, 87, 6], [197, 85, 7], [182, 82, 8], [166, 81, 8], [150, 83, 7],
  [134, 88, 6], [114, 96, 6], [92, 98, 5], [72, 100, 5], [54, 98, 4],
];

function ridge(d) {
  if (d.ridge === "none") return "";
  return RIDGE_POINTS.map(([x, y, h], i) => {
    if (d.ridge === "plates") {
      // Small rounded plates that lean backwards.
      return `<path d="M${x - 5} ${y + 3} Q${x - 4} ${y - h} ${x - 1} ${y - h} Q${x + 2} ${y - h + 2} ${x + 4} ${y + 3} Z"/>`;
    }
    // Spikes grow towards the tail, spines stay even.
    const tall = d.ridge === "spikes" ? h + (i > 5 ? 7 : 2) : h + 3;
    return `<path d="M${x - 5} ${y + 3} L${x - 6} ${y - tall} L${x + 5} ${y + 3} Z"/>`;
  }).join("");
}

function headGear(d) {
  if (d.head === "ears") {
    return `
      <path d="M232 76 C220 66 207 61 194 63 C204 69 213 78 222 85 Z"/>
      <path d="M239 70 C235 57 227 49 216 47 C221 57 226 67 231 76 Z"/>
      <path d="M229 82 C220 80 212 82 206 87 C214 87 220 88 227 90 Z"/>`;
  }
  if (d.head === "crown") {
    return `
      <path d="M230 77 L196 56 L234 82 Z"/>
      <path d="M236 71 L208 40 L242 68 Z"/>
      <path d="M244 67 L230 30 L251 66 Z"/>
      <path d="M253 66 L252 36 L259 67 Z"/>
      <path d="M268 74 L276 58 L275 78 Z"/>`;
  }
  if (d.head === "horns") {
    return `
      <path d="M236 72 C228 57 216 48 198 45 C212 53 221 63 228 78 Z"/>
      <path d="M246 67 C247 52 241 40 229 31 C235 44 237 56 237 69 Z"/>
      <path d="M236 98 L226 108 L242 101 Z"/>
      <path d="M248 102 L242 113 L254 103 Z"/>`;
  }
  if (d.head === "frills") {
    return `
      <path d="M234 74 C220 54 198 52 188 64 C198 66 203 72 199 80 C209 80 214 86 210 95 C220 93 228 89 232 85 Z"/>
      <path class="ln" style="stroke:${d.shade};stroke-width:1.2" d="M230 78 L196 64 M230 82 L203 80 M230 86 L211 93"/>`;
  }
  if (d.head === "crest") {
    return `
      <path d="M234 72 C222 58 206 52 188 54 C202 60 212 68 220 78 Z"/>
      <path d="M238 68 C232 52 220 42 204 38 C214 48 222 58 228 72 Z"/>
      <path d="M246 66 C246 50 240 38 228 28 C234 42 236 54 236 68 Z"/>
      <path d="M232 84 C220 86 210 92 204 100 C214 98 222 96 230 94 Z"/>`;
  }
  return "";
}

function blast(b) {
  if (b.kind === "bolt") {
    return `
      <path fill="${b.outer}" opacity="0.55" d="M0 -4 L26 -12 L21 -2 L50 -14 L44 0 L94 -8 L48 8 L54 -2 L22 10 L27 0 Z"/>
      <path fill="${b.core}" d="M2 -2 L26 -8 L23 -1 L48 -9 L43 1 L86 -6 L46 5 L51 -1 L24 6 L27 0 Z"/>`;
  }
  if (b.kind === "gas") {
    return `
      <circle fill="${b.outer}" opacity="0.45" cx="18" cy="-4" r="14"/>
      <circle fill="${b.mid}" opacity="0.6" cx="34" cy="4" r="12"/>
      <circle fill="${b.core}" opacity="0.6" cx="26" cy="-10" r="9"/>`;
  }
  if (b.kind === "spark") {
    return `
      <path fill="${b.outer}" d="M14 -12 L17 -3 L26 0 L17 3 L14 12 L11 3 L2 0 L11 -3 Z"/>
      <circle fill="${b.mid}" cx="14" cy="0" r="4"/><circle fill="${b.core}" cx="14" cy="0" r="2"/>`;
  }
  if (b.kind === "lava") {
    return `
      <circle fill="${b.outer}" opacity="0.4" cx="16" cy="0" r="16"/>
      <circle fill="${b.mid}" cx="16" cy="0" r="10"/>
      <circle fill="${b.core}" cx="14" cy="-2" r="5"/>
      <circle fill="#4e342e" cx="21" cy="3" r="2.2"/><circle fill="#4e342e" cx="11" cy="5" r="1.6"/>`;
  }
  if (b.kind === "puff") {
    return `
      <circle fill="${b.outer}" opacity="0.7" cx="10" cy="0" r="7"/>
      <circle fill="${b.mid}" opacity="0.8" cx="20" cy="-5" r="6"/>
      <circle fill="${b.core}" opacity="0.9" cx="20" cy="4" r="5"/>
      <path fill="#ffb300" d="M30 -3 L32 0 L35 1 L32 2 L30 5 L28 2 L25 1 L28 0 Z"/>`;
  }
  if (b.kind === "flame") {
    return `
      <path fill="${b.outer}" opacity="0.85" d="M0 0 C14 -16 50 -20 84 -6 C66 -6 60 0 86 6 C52 22 14 16 0 0 Z"/>
      <path fill="${b.mid}" d="M0 0 C12 -10 40 -12 64 -3 C50 -2 48 2 66 5 C40 13 12 10 0 0 Z"/>
      <path fill="${b.core}" d="M0 0 C10 -5 26 -6 40 -1 C28 1 28 2 40 3 C26 7 10 6 0 0 Z"/>`;
  }
  return `
    <circle fill="${b.outer}" opacity="0.35" cx="14" cy="0" r="15"/>
    <circle fill="${b.mid}" opacity="0.85" cx="14" cy="0" r="9.5"/>
    <circle fill="${b.core}" cx="14" cy="0" r="5"/>`;
}

// Scale a part up around the shoulder joint.
const grow = (k) => `translate(172 97) scale(${k}) translate(-172 -97)`;

// A floppy Santa hat for the Christmas dragon, in head coordinates.
const SANTA_HAT = `
    <path fill="#d62828" d="M240 70 C235 54 226 44 210 41 C224 34 252 40 265 61 C267 64 268 67 268 70 Z"/>
    <rect fill="#ffffff" x="236" y="64" width="35" height="9" rx="4.5" transform="rotate(-6 253 68)"/>
    <circle fill="#ffffff" cx="209" cy="41" r="6"/>`;

function tailTip(d) {
  if (d.tail === "curl") {
    return `<path class="c-far" fill="${d.wingFar}" d="M32 90 C18 82 4 88 4 98 C4 108 18 110 22 102 C24 97 19 93 14 96 C16 90 25 92 32 96 Z"/>`;
  }
  return `
    <path class="c-wing" fill="${d.wing}" d="M31 90 C23 76 11 71 3 72 C9 79 14 87 22 92 Z"/>
    <path class="c-far" fill="${d.wingFar}" d="M31 95 C21 103 11 111 3 111 C9 103 16 97 24 92 Z"/>
    <g fill="${d.accent}">${d.ridge === "spikes" ? `
      <path d="M26 92 L2 84 L24 96 Z"/><path d="M28 95 L6 104 L30 97 Z"/>` : ""}</g>`;
}

function dragonHead(d, breath, b, { santaHat = false, partyHat = false } = {}) {
  return `<g class="head"><g transform="translate(240 90) scale(${HEAD_SCALE}) translate(-240 -90)">
    <path class="c-body" fill="${d.body}" d="${NECK_PATH}"/>
    <g fill="${d.head === "ears" ? d.shade : d.accent}">${headGear(d)}</g>
    <path class="c-body" fill="${d.body}" d="${HEAD_PATH}"/>
    ${d.head === "crest" ? `<ellipse fill="${d.belly}" opacity="0.85" cx="254" cy="85" rx="12" ry="11"/>` : ""}
    <path fill="${d.shade}" opacity="0.55" d="M242 75 C250 70 262 71 266 77 C258 74 250 74 242 79 Z"/>${santaHat ? SANTA_HAT : ""}${partyHat ? PARTY_HAT : ""}
    <path class="jaw" d="${JAW_PATH}"/>
    <circle fill="${d.shade}" cx="276" cy="84" r="1.6"/>
    <ellipse fill="${d.eye}" cx="254" cy="84" rx="7.5" ry="7"/>
    <ellipse fill="${d.pupil}" cx="255.5" cy="84" rx="1.8" ry="5.4"/>
    <circle fill="#ffffff" opacity="0.9" cx="251.6" cy="81" r="1.7"/>
  </g></g>
  ${breath ? `<g transform="translate(${MOUTH[0]} ${MOUTH[1]})"><g class="blast">${blast(b)}</g></g>` : ""}`;
}

function dragonSvg(d, { santaHat = false, partyHat = false, blast: breath = true, say = "" } = {}) {
  const wing = (cls, fill, bones, transform) => `<g class="wing ${cls}"><g transform="${transform}">
    <path class="${cls.includes("far") ? "c-far" : "c-wing"}" fill="${fill}" d="${WING_PATH}"/>
    <path class="bones" stroke="${bones}" d="${WING_BONES}"/>
  </g></g>`;
  const rearWings = d.wings === 4;
  const heads = d.heads === 2
    ? `<g transform="translate(-6 -6) rotate(-44 198 108)">${dragonHead(d, breath, d.blast, { santaHat, partyHat })}</g>
       <g transform="translate(0 6) rotate(24 198 108)">${dragonHead(d, breath, d.blast2 || d.blast)}</g>`
    : dragonHead(d, breath, d.blast, { santaHat, partyHat });
  return `
<svg class="dragon" viewBox="0 -40 320 240" xmlns="http://www.w3.org/2000/svg">
  <g class="${d.shimmer ? "shimmer" : "body"}">
  ${rearWings ? wing("wing2 wing-far", d.wingFar, d.shade, `translate(-44 4) ${grow(WING_SCALE * 0.68)} translate(-10 -3)`) : ""}
  ${wing("wing-far", d.wingFar, d.shade, `${grow(WING_SCALE * 0.95)} translate(-14 -4)`)}
  <g class="tail">
    <path class="c-body" fill="${d.body}" d="${TAIL_PATH}"/>
    ${tailTip(d)}
  </g>
  <g fill="${d.shade}">
    <path d="M138 122 C143 134 139 143 130 148 C130 140 128 132 125 124 Z"/>
    <path d="M192 119 C197 130 195 138 188 142 C186 135 184 128 181 121 Z"/>
  </g>
  <path class="c-body" fill="${d.body}" d="${BODY_PATH}"/>
  <path class="c-belly" fill="${d.belly}" d="${BELLY_PATH}"/>
  <path class="sheen" d="M124 94 C148 85 178 84 198 90"/>
  ${d.stripes ? `<path class="zap" style="stroke:${d.accent};stroke-width:2.4;fill:none" d="M116 100 L128 93 L140 100 L152 92 L164 99 L176 91 L190 97 M56 99 L68 95 L80 100 L92 95 L104 99"/>` : ""}
  <g fill="${d.accent}" class="ridge">${ridge(d)}</g>
  ${d.heads === 2 ? "" : heads}
  ${rearWings ? wing("wing2", d.wing, d.bone, `translate(-44 4) ${grow(WING_SCALE * 0.72)}`) : ""}
  ${wing("wing-near", d.wing, d.bone, grow(WING_SCALE))}
  ${d.heads === 2 ? heads : ""}
  </g>
  ${say ? speechFor(226, -40, say, "#4a148c") : ""}
</svg>`;
}

/* ---- Dragons with their own build ---------------------------------------- */

function boulderSvg(d) {
  const warts = [[110, 70, 4], [128, 58, 5], [150, 62, 4], [172, 70, 3.5], [124, 86, 3], [98, 92, 4], [160, 88, 3], [140, 78, 2.5]]
    .map(([x, y, r]) => `<circle class="ns" fill="${d.shade}" cx="${x}" cy="${y}" r="${r}"/>`).join("");
  const spikes = [0, 60, 120, 180, 240, 300]
    .map((a) => `<path fill="${d.shade}" transform="rotate(${a} 32 94)" d="M28 82 L32 72 L36 82 Z"/>`).join("");
  return `${svgOpen("boulder", [0, -30, 260, 200])}
    <g class="buzz far"><path fill="${d.wingFar}" d="M150 52 C140 30 120 20 104 24 C112 34 116 44 118 54 Z"/></g>
    <g class="ctail">
      <path fill="${d.body}" d="M80 102 C62 104 48 98 36 92 C44 106 58 114 82 118 Z"/>
      ${spikes}<circle fill="${d.shade}" cx="32" cy="94" r="12"/>
    </g>
    <path fill="${d.shade}" d="M106 136 C104 150 110 156 118 154 C120 146 118 140 116 134 Z M178 134 C178 146 184 150 192 148 C192 140 190 136 188 132 Z"/>
    <path fill="${d.body}" d="M72 100 C70 62 108 40 148 42 C192 44 214 74 210 104 C206 136 176 152 138 150 C100 148 74 132 72 100 Z"/>
    <path class="ns" fill="${d.belly}" d="M96 126 C120 142 170 144 196 120 C192 138 172 148 140 148 C112 148 100 140 96 126 Z"/>
    <path class="ln" style="stroke:${d.shade};stroke-width:1.4" d="M104 132 C130 140 168 140 190 128 M112 141 C134 146 160 146 180 138"/>
    ${warts}
    <path fill="${d.body}" d="M126 140 C124 154 130 160 138 158 C140 150 138 144 136 138 Z M164 140 C164 152 170 156 178 154 C178 146 176 142 174 138 Z"/>
    <path fill="${d.shade}" d="M200 58 C198 50 204 46 208 52 Z M214 54 C214 46 220 44 222 50 Z"/>
    <path fill="${d.body}" d="M186 62 C204 48 236 52 248 72 C256 86 254 106 238 114 C222 122 198 118 188 106 C180 94 178 74 186 62 Z"/>
    <path fill="${d.shade}" d="M200 108 C214 118 234 118 246 104 C248 112 240 122 224 124 C210 124 200 118 200 108 Z"/>
    <path class="ns" fill="#fffde7" d="M210 112 L214 104 L218 112 Z M224 113 L228 105 L232 112 Z M238 109 L241 101 L244 107 Z"/>
    <path fill="${d.shade}" d="M206 66 C214 59 228 59 234 66 C226 66 214 68 206 73 Z"/>
    <circle fill="${d.eye}" cx="222" cy="75" r="6"/><circle class="ns" fill="${d.pupil}" cx="223.5" cy="75" r="2.6"/>
    <circle class="ns" fill="#ffffff" cx="220.5" cy="73" r="1.4"/>
    <circle class="ns" fill="${d.shade}" cx="247" cy="82" r="2"/><circle class="ns" fill="${d.shade}" cx="249" cy="90" r="2"/>
    <g class="buzz"><path fill="${d.wing}" d="M158 50 C152 26 134 14 116 16 C124 28 126 40 126 52 Z"/>
      <path class="ln" style="stroke:${d.bone};stroke-width:1.3" d="M156 48 C146 34 134 24 120 18 M156 48 C142 40 134 34 126 30"/></g>
    <g transform="translate(252 98)"><g class="blast">${blast(d.blast)}</g></g>
  </svg>`;
}

function hatchlingSvg(d) {
  return `${svgOpen("hatchling", [0, -20, 200, 150])}
    <path class="ln" style="stroke:${d.body};stroke-width:8" d="M66 98 C44 100 32 90 36 78 C40 70 50 72 49 80"/>
    <path fill="${d.accent}" d="M50 80 L58 72 L56 84 Z"/>
    <g class="hwing far"><path fill="${d.wingFar}" d="M98 66 C90 46 74 38 62 42 C68 50 70 58 68 66 C76 64 84 66 90 72 Z"/></g>
    <path fill="${d.body}" d="M70 96 C66 74 82 58 104 58 C124 58 136 72 134 92 C132 110 118 118 102 118 C84 118 72 110 70 96 Z"/>
    <ellipse class="ns" fill="${d.belly}" cx="112" cy="94" rx="14" ry="16"/>
    <path fill="#fff8e1" d="M62 92 L70 84 L78 94 L88 84 L98 94 L108 84 L118 94 L128 84 L138 92 C140 116 122 130 100 130 C78 130 60 116 62 92 Z"/>
    <circle class="ns" fill="#b3e5fc" cx="82" cy="110" r="4"/><circle class="ns" fill="#f8bbd0" cx="104" cy="116" r="3.5"/><circle class="ns" fill="#c5e1a5" cx="124" cy="106" r="3"/>
    <path fill="${d.accent}" d="M127 31 L124 18 L135 27 Z M141 25 L144 12 L151 24 Z"/>
    <path fill="${d.body}" d="M112 54 C112 34 128 22 146 24 C166 26 178 42 174 60 C170 76 154 82 138 80 C122 78 112 68 112 54 Z"/>
    <ellipse class="ns" fill="${d.belly}" cx="164" cy="64" rx="10" ry="7"/>
    <ellipse fill="#ffffff" cx="146" cy="48" rx="9" ry="10"/>
    <circle class="ns" fill="${d.eye}" cx="148" cy="49" r="6.5"/><circle class="ns" fill="${d.pupil}" cx="149" cy="49" r="3.5"/>
    <circle class="ns" fill="#ffffff" cx="151" cy="46" r="2"/><circle class="ns" fill="#ffffff" cx="146" cy="52" r="1"/>
    <circle class="ns" fill="#f8bbd0" cx="140" cy="64" r="4.5"/>
    <circle class="ns" fill="${d.shade}" cx="170" cy="58" r="1.4"/>
    <path class="ln" style="stroke:${d.line};stroke-width:1.6" d="M156 70 C160 73 166 72 169 68"/>
    <path class="ns" fill="#ffffff" d="M160 71 L162 75 L164 71 Z"/>
    <g class="hwing"><path fill="${d.wing}" d="M110 64 C102 42 86 32 72 36 C78 44 80 54 78 62 C86 60 96 62 102 70 Z"/></g>
    <g transform="translate(174 66)"><g class="blast">${blast(d.blast)}</g></g>
  </svg>`;
}

function rainWeaverSvg(d) {
  const n = 16;
  const segment = (x, i) => {
    const r = 12 + 4 * Math.sin((Math.PI * (i + 2)) / (n + 2));
    return `<g transform="translate(${x} 70)"><g class="wseg" style="animation-delay:${(-i * 0.08).toFixed(2)}s">
      <path class="mane" fill="${i % 3 ? d.accent : d.accent2}" d="M6 ${-r + 3} C0 ${-r - 12} -16 ${-r - 18} -34 ${-r - 12} C-44 ${-r - 9} -50 ${-r - 2} -56 ${-r + 2} C-44 ${-r - 2} -32 ${-r - 2} -20 ${-r + 2} C-12 ${-r + 4} -6 ${-r + 6} -2 ${-r + 8} Z"/>
      ${i === 3 || i === 11 ? `<path fill="${d.shade}" d="M-6 ${r - 4} L-10 ${r + 12} L-4 ${r + 13} L-2 ${r + 16} L2 ${r + 12} L4 ${r - 2} Z"/>` : ""}
      <ellipse class="ns" fill="${d.body}" rx="${r + 6}" ry="${r}"/>
      <ellipse class="ns" fill="${d.belly}" cx="0" cy="${(r * 0.55).toFixed(1)}" rx="${r + 4}" ry="${(r * 0.38).toFixed(1)}"/>
      <path class="ln" style="stroke:${d.shade};stroke-width:1.1;opacity:0.45" d="M-6 ${-r * 0.4} q3 -3 6 0 q3 -3 6 0"/>
    </g></g>`;
  };
  const drops = [[6, 40, 0], [-6, 96, -0.4], [40, 116, -0.7]].map(([x, y, t]) => sparkle(x, y, 0.45, "#e1f5fe", t)).join("");
  return `${svgOpen("rainweaver", [-10, -40, 460, 170])}
    ${drops}
    <g transform="translate(12 70)"><g class="wseg" style="animation-delay:0.1s">
      <path fill="${d.accent}" d="M8 0 C-10 -22 -30 -16 -42 -26 C-36 -10 -38 2 -48 12 C-32 14 -14 8 4 6 Z"/>
      <path class="ns" fill="${d.accent2}" d="M4 0 C-8 -12 -20 -10 -28 -16 C-24 -6 -26 2 -32 8 C-20 8 -8 6 2 4 Z"/>
    </g></g>
    ${Array.from({ length: n }, (_, i) => segment(30 + i * 20, i)).join("")}
    <g class="wseg" style="animation-delay:${(-n * 0.08).toFixed(2)}s">
      <path class="mane" fill="${d.accent}" d="M350 52 C334 28 308 20 290 24 C304 34 310 44 312 54 C300 50 290 54 282 62 C300 62 314 66 324 72 Z"/>
      <path fill="${d.body}" d="M340 58 C348 40 380 36 400 46 C414 52 424 62 422 72 C418 80 404 82 390 80 C372 80 352 78 342 70 Z"/>
      <path class="ns" fill="${d.belly}" d="M392 66 C404 66 414 68 420 72 C416 78 404 80 392 78 Z"/>
      <path class="ln" style="stroke:${d.accent2};stroke-width:3" d="M368 42 C364 30 358 24 350 22 M362 32 L353 34 M378 40 C378 28 374 20 368 16"/>
      <path class="mane" fill="${d.accent2}" d="M366 44 C356 36 346 36 340 40 C348 42 352 46 354 52 Z"/>
      <ellipse fill="#ffffff" cx="380" cy="58" rx="7" ry="7.5"/>
      <circle class="ns" fill="${d.eye}" cx="382" cy="58" r="5"/><circle class="ns" fill="${d.pupil}" cx="383" cy="58" r="2.6"/>
      <circle class="ns" fill="#ffffff" cx="384.5" cy="56" r="1.5"/>
      <path class="ln" style="stroke:${d.line};stroke-width:1.3" d="M374 51 L371 47 M378 50 L377 46"/>
      <circle class="ns" fill="${d.shade}" cx="416" cy="64" r="1.6"/>
      <path class="ln" style="stroke:${d.line};stroke-width:1.5" d="M400 74 C406 77 412 76 416 73"/>
      <path class="ln whisker" style="stroke:${d.accent2};stroke-width:2" d="M418 66 C430 60 438 50 450 52 M414 72 C428 78 436 88 450 84"/>
    </g>
  </svg>`;
}

/* ------------------------------------------------------------------------ */
/* Holiday artwork                                                          */
/* ------------------------------------------------------------------------ */
// Every character faces right; the engine mirrors it when it travels left.
// Shapes get an outline in the character's line colour unless marked
// class="ns" (no stroke). class="ln" marks plain lines (no fill).

const svgOpen = (cls, vb) =>
  `<svg class="actor ${cls}" viewBox="${vb.join(" ")}" xmlns="http://www.w3.org/2000/svg">`;

const sparkle = (x, y, s, color, delay) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path class="twinkle ns" fill="${color}" ` +
  `style="animation-delay:${delay}s" d="M0 -10 L2.5 -2.5 L10 0 L2.5 2.5 L0 10 L-2.5 2.5 L-10 0 L-2.5 -2.5 Z"/></g>`;

const delayed = (fraction) => `animation-delay:calc(var(--cycle) * ${-fraction})`;

function speech(x, y, width, text, color) {
  const cx = x + width / 2;
  const right = x + width - 15;
  const bottom = y + 30;
  return `<g class="say"><g class="pop">
    <path fill="#ffffff" style="stroke:#c3c9d2;stroke-width:1.2" d="M${x + 15} ${y} H${right} A15 15 0 0 1 ${right} ${bottom} H${cx - 4} L${cx - 16} ${y + 40} L${cx - 14} ${bottom} H${x + 15} A15 15 0 0 1 ${x + 15} ${y} Z"/>
    <text x="${cx}" y="${y + 21}" text-anchor="middle" font-size="18" font-weight="800" fill="${color}">${esc(text)}</text>
  </g></g>`;
}

const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Speech bubble sized to its text, centred on cx.
const speechFor = (cx, y, text, color) => {
  const width = Math.max(64, Math.round(String(text).length * 10.4 + 30));
  return speech(Math.round(cx - width / 2), y, width, text, color);
};

/* ---- Christmas ---------------------------------------------------------- */

function reindeer(x, y, phase = 0, gait = "gallop") {
  const leg = (fill, d, offset) =>
    `<g class="leg ${gait}" style="${delayed(phase + offset)}"><path fill="${fill}" d="${d}"/></g>`;
  return `<g transform="translate(${x} ${y})">
    ${leg("#6b4325", "M23 44 L18 64 L22 66 L30 46 Z", 0.5)}
    ${leg("#6b4325", "M56 44 L56 65 L61 65 L63 44 Z", 0.08)}
    <path fill="#a06d40" d="M14 36 C16 26 34 23 50 25 C61 26 67 32 67 40 C67 48 57 53 40 53 C24 53 12 46 14 36 Z"/>
    <path class="ns" fill="#ead6b6" d="M24 47 C34 53 50 53 60 46 C55 52 46 55 39 55 C31 55 27 51 24 47 Z"/>
    <path fill="#fffaf0" d="M15 33 C9 28 6 33 8 37 C10 39 13 38 16 37 Z"/>
    <path fill="#a06d40" d="M55 33 C59 23 63 15 69 10 L78 16 C72 22 68 30 65 41 Z"/>
    <path fill="#a06d40" d="M67 8 C73 3 82 5 86 9 C90 11 93 14 91 18 C87 21 80 21 76 19 C71 17 67 14 67 8 Z"/>
    <path class="ns" fill="#ead6b6" d="M80 15 C84 18 88 19 91 17 C89 20 84 21 80 19 Z"/>
    <circle fill="#3a2418" cx="90.5" cy="14.5" r="2.4"/>
    <circle class="ns" fill="#1b120c" cx="78" cy="10" r="1.6"/>
    <path fill="#8a5a33" d="M70 8 C66 3 61 3 58 6 C62 8 66 10 70 11 Z"/>
    <path class="ln" style="stroke:#e2c595;stroke-width:2.6" d="M72 5 C70 -3 66 -9 59 -12 M66 -5 L59 -4 M69 -1 L64 -11 M76 4 C78 -4 82 -9 89 -11 M80 -4 L87 -2 M79 -1 L82 -12"/>
    <path class="ln" style="stroke:#c62828;stroke-width:4" d="M57 31 C61 36 66 38 71 37"/>
    <circle fill="#f4c542" cx="65" cy="39" r="2.6"/>
    ${leg("#8a5a33", "M28 46 L23 66 L27 68 L35 47 Z", 0)}
    ${leg("#8a5a33", "M59 46 L61 67 L66 67 L65 45 Z", 0.58)}
  </g>`;
}

// Santa's sleigh is shared by the snowy and the Australian Christmas.
const SLEIGH_BACK = `
    <path fill="#8b5a2b" d="M30 92 C22 62 34 34 58 30 C82 28 96 50 92 92 Z"/>
    <g transform="rotate(-12 50 30)"><rect fill="#2e7d32" x="40" y="20" width="20" height="16" rx="2"/>
      <path class="ns" fill="#f4c542" d="M48 20 L52 20 L52 36 L48 36 Z"/></g>
    <g transform="rotate(10 68 24)"><rect fill="#1e88e5" x="60" y="14" width="16" height="18" rx="2"/>
      <path class="ns" fill="#ffffff" d="M60 21 L76 21 L76 25 L60 25 Z"/></g>
    <path class="ln" style="stroke:#5d3a1e;stroke-width:3" d="M38 42 C52 46 70 46 86 40"/>
    <g class="wave"><path fill="#d62828" d="M104 66 C96 58 92 48 92 40 L100 38 C101 46 104 54 110 60 Z"/>
      <circle fill="#262626" cx="95" cy="35" r="5.5"/></g>
    <path fill="#d62828" d="M94 96 C92 70 102 56 118 56 C134 56 142 70 140 96 Z"/>
    <path class="ns" fill="#ffffff" d="M126 58 L132 59 L135 96 L129 96 Z"/>
    <rect fill="#262626" x="95" y="80" width="45" height="7"/>
    <rect fill="#f4c542" x="118" y="79" width="9" height="9" rx="1.5"/>`;

const SLEIGH_FRONT = (reinsTo) => `
    <path fill="#d62828" d="M126 64 C138 62 150 64 157 69 L154 77 C146 73 138 72 130 74 Z"/>
    <circle fill="#262626" cx="158" cy="73" r="5.5"/>
    <path class="ln" style="stroke:#5d3a1e;stroke-width:1.8" d="M161 73 C230 70 320 68 ${reinsTo}"/>
    <path fill="#c1272d" d="M16 70 C16 63 23 61 29 65 L40 90 L150 90 C160 90 166 84 168 74 C170 63 179 58 187 62 C194 66 192 75 185 77 C179 79 176 73 181 71 C175 73 175 81 173 92 C171 113 160 128 140 130 L44 130 C28 130 18 120 18 104 Z"/>
    <path class="ln" style="stroke:#f4c542;stroke-width:3" d="M23 104 L170 104"/>
    <path class="ln" style="stroke:#f4c542;stroke-width:2.5" d="M58 117 C62 110 73 110 75 116 C77 122 69 124 67 119 M120 117 C124 110 135 110 137 116 C139 122 131 124 129 119"/>
    <path class="ln" style="stroke:#e0b13d;stroke-width:3.5" d="M52 130 L48 148 M136 130 L140 148"/>
    <path class="ln" style="stroke:#e0b13d;stroke-width:4.5" d="M8 148 L176 148 C192 148 200 138 197 128 C195 120 186 118 183 125"/>`;

function sleighSvg() {
  return `${svgOpen("sleigh", [0, -40, 560, 210])}
    ${sparkle(4, 128, 0.7, "#ffe082", 0)}${sparkle(-14, 104, 0.5, "#ffffff", 0.3)}
    ${sparkle(20, 156, 0.45, "#ffe082", 0.55)}${sparkle(-28, 140, 0.6, "#ffffff", 0.15)}
    <path class="ln" style="stroke:#5d3a1e;stroke-width:2" d="M182 100 C250 104 340 92 476 64"/>
    ${reindeer(222, 46, 0)}${reindeer(312, 36, 0.15)}${reindeer(402, 26, 0.3)}
    ${SLEIGH_BACK}
    <circle fill="#f6c7a1" cx="120" cy="44" r="12"/>
    <path fill="#ffffff" d="M107 44 C104 58 112 69 121 69 C130 69 137 58 133 44 C128 52 112 52 107 44 Z"/>
    <path class="ns" fill="#ffffff" d="M114 51 C118 47 123 47 128 51 C123 54 118 54 114 51 Z"/>
    <circle class="ns" fill="#f19a8a" opacity="0.7" cx="129" cy="46" r="2.6"/>
    <circle fill="#e8998d" cx="127" cy="47" r="2.6"/>
    <circle class="ns" fill="#262626" cx="124" cy="40" r="1.6"/>
    <path fill="#d62828" d="M107 37 C104 24 96 18 86 20 C96 12 118 12 129 22 C132 26 133 31 132 37 Z"/>
    <rect fill="#ffffff" x="105" y="33" width="30" height="8" rx="4"/>
    <circle fill="#ffffff" cx="86" cy="21" r="5"/>
    ${SLEIGH_FRONT("468 64")}
    ${speech(66, -40, 118, "Ho ho ho!", "#c62828")}
  </svg>`;
}

function reindeerSvg() {
  return `${svgOpen("reindeer", [0, -18, 100, 90])}
    ${sparkle(2, 52, 0.45, "#ffe082", 0)}${sparkle(-8, 40, 0.35, "#ffffff", 0.4)}
    ${reindeer(4, 4, 0)}
  </svg>`;
}

function elfSvg() {
  const leg = (x, offset) => `<g class="leg swing" style="${delayed(offset)}">
      <path fill="#ffffff" d="M${x} 104 L${x + 8} 104 L${x + 8} 132 L${x} 132 Z"/>
      <path class="ns" fill="#d32f2f" d="M${x} 110 L${x + 8} 110 L${x + 8} 115 L${x} 115 Z M${x} 121 L${x + 8} 121 L${x + 8} 126 L${x} 126 Z"/>
      <path fill="#2e7d32" d="M${x - 2} 130 L${x + 10} 130 C${x + 18} 130 ${x + 22} 126 ${x + 26} 120 C${x + 26} 130 ${x + 18} 138 ${x + 8} 138 L${x - 2} 138 Z"/>
    </g>`;
  return `${svgOpen("elf", [0, 0, 110, 150])}
    ${leg(42, 0.5)}
    <g class="arm swing-small"><path fill="#1b5e20" d="M44 70 C38 80 36 90 38 98 L44 98 C44 90 46 82 50 74 Z"/>
      <circle fill="#f6c7a1" cx="41" cy="100" r="4"/></g>
    ${leg(53, 0)}
    <path fill="#2e7d32" d="M30 104 C30 82 40 66 52 66 C64 66 74 82 74 104 L69 112 L63 104 L57 112 L51 104 L45 112 L39 104 L33 112 Z"/>
    <rect fill="#262626" x="31" y="90" width="43" height="6"/>
    <rect fill="#f4c542" x="49" y="89" width="8" height="8" rx="1.5"/>
    <path fill="#d32f2f" d="M40 70 L46 76 L52 70 L58 76 L64 70 C60 66 44 66 40 70 Z"/>
    <path fill="#f6c7a1" d="M41 50 L27 41 L40 58 Z"/>
    <circle fill="#f6c7a1" cx="54" cy="52" r="15"/>
    <circle class="ns" fill="#262626" cx="61" cy="49" r="1.9"/>
    <circle class="ns" fill="#f19a8a" opacity="0.7" cx="62" cy="56" r="3"/>
    <circle fill="#eaa98a" cx="68" cy="53" r="2.4"/>
    <path class="ln" style="stroke:#7a3b2e;stroke-width:1.5" d="M58 60 C61 63 65 62 67 59"/>
    <path fill="#2e7d32" d="M39 44 C38 30 30 18 14 14 C26 8 50 14 62 28 C66 33 68 38 69 44 Z"/>
    <path fill="#d32f2f" d="M37 40 C46 35 62 35 71 40 L71 47 C62 42 46 42 37 47 Z"/>
    <circle fill="#f4c542" cx="14" cy="14" r="4"/>
    <g class="carry">
      <rect fill="#d32f2f" x="66" y="72" width="28" height="24" rx="2"/>
      <path class="ns" fill="#f4c542" d="M78 72 L82 72 L82 96 L78 96 Z M66 82 L94 82 L94 86 L66 86 Z"/>
      <path fill="#f4c542" d="M80 72 C74 63 67 66 72 72 Z M80 72 C86 63 93 66 88 72 Z"/>
      <path fill="#2e7d32" d="M54 72 C60 78 64 82 68 84 L66 90 C60 88 54 84 50 78 Z"/>
      <circle fill="#f6c7a1" cx="68" cy="87" r="4.5"/>
    </g>
  </svg>`;
}

const CHRISTMAS_CSS = `
.wave { transform-box: fill-box; transform-origin: 90% 95%; animation: wave calc(var(--cycle) * 1.4) ease-in-out infinite; }
.carry { transform-box: fill-box; transform-origin: 0 50%; animation: swing-tiny var(--cycle) ease-in-out infinite; }
@keyframes wave { 0%, 100% { transform: rotate(-18deg); } 50% { transform: rotate(16deg); } }
`;

/* ---- Australian Christmas ----------------------------------------------- */

// Santa's head on its own, for the summer outfits. Centred on the face.
function santaHead(x, y, { sunnies = false, zinc = false } = {}) {
  const eyes = sunnies
    ? `<path fill="#1a1a1a" d="M-3 -7 L13 -7 L12 -2 C10 0 7 -0.5 6 -3 C5 -0.5 2 0 0 -2 Z"/>
       <path class="ln" style="stroke:#1a1a1a;stroke-width:1.4" d="M-3 -6 L-11 -4"/>
       <path class="ln" style="stroke:#90caf9;stroke-width:1" d="M1 -5.5 L4 -5.5 M8 -5.5 L11 -5.5"/>`
    : `<circle class="ns" fill="#262626" cx="4" cy="-4" r="1.6"/>`;
  const nose = zinc
    ? `<circle fill="#ffffff" cx="7" cy="3" r="2.9"/><path class="ns" fill="#ffffff" d="M9 -1 L13 0 L13 2 L9 1 Z"/>`
    : `<circle fill="#e8998d" cx="7" cy="3" r="2.6"/>`;
  return `<g transform="translate(${x} ${y})">
    <circle fill="#f6c7a1" cx="0" cy="0" r="12"/>
    <path fill="#ffffff" d="M-13 0 C-16 14 -8 25 1 25 C10 25 17 14 13 0 C8 8 -8 8 -13 0 Z"/>
    <path class="ns" fill="#ffffff" d="M-6 7 C-2 3 3 3 8 7 C3 10 -2 10 -6 7 Z"/>
    <circle class="ns" fill="#f19a8a" opacity="0.7" cx="9" cy="2" r="2.6"/>
    ${nose}${eyes}
    <path fill="#d62828" d="M-13 -7 C-16 -20 -24 -26 -34 -24 C-24 -32 -2 -32 9 -22 C12 -18 13 -13 12 -7 Z"/>
    <rect fill="#ffffff" x="-15" y="-11" width="30" height="8" rx="4"/>
    <circle fill="#ffffff" cx="-34" cy="-23" r="5"/>
  </g>`;
}

function kangaroo(x, y, phase = 0, hat = false) {
  const d = delayed(phase);
  return `<g transform="translate(${x} ${y})"><g class="roo" style="${d}">
    <path fill="#b8763d" d="M26 46 C14 50 2 60 -8 70 C6 66 18 60 30 56 Z"/>
    <path fill="#c8874a" d="M24 48 C22 34 34 22 50 20 C62 19 70 26 68 38 C66 50 54 58 40 58 C31 58 25 55 24 48 Z"/>
    <path class="ns" fill="#eac08a" d="M46 38 C56 40 63 46 61 54 C55 58 47 58 41 56 C47 52 50 45 46 38 Z"/>
    <path fill="#b8763d" d="M67 11 C63 1 63 -6 67 -8 C71 -4 71 4 71 11 Z"/>
    <path fill="#c8874a" d="M56 26 C58 15 66 8 75 8 C83 8 89 12 92 16 C90 20 84 22 78 22 C72 23 67 27 64 32 Z"/>
    <path fill="#c8874a" d="M73 9 C71 -1 73 -7 77 -8 C80 -3 78 4 76 10 Z"/>
    <circle fill="#3a2418" cx="91.5" cy="15" r="2"/>
    <circle class="ns" fill="#1b120c" cx="79" cy="12" r="1.6"/>
    <path class="ln" style="stroke:#b8763d;stroke-width:3.5" d="M60 36 C66 40 69 44 70 49"/>
    <path class="ln" style="stroke:#c62828;stroke-width:4" d="M58 28 C61 32 65 34 69 33"/>
    <circle fill="#f4c542" cx="65" cy="35" r="2.4"/>
    ${hat ? `<path fill="#d62828" d="M70 8 C70 -2 78 -8 87 -5 C83 -3 80 2 81 8 Z"/>
      <rect fill="#ffffff" x="68" y="6" width="15" height="5" rx="2.5"/><circle fill="#ffffff" cx="88" cy="-5" r="3"/>` : ""}
    <g class="roo-leg" style="${d}">
      <path fill="#b8763d" d="M30 44 C24 54 28 64 40 66 C46 60 47 52 43 45 Z"/>
      <path fill="#b8763d" d="M35 63 L62 69 C65 71 63 74 58 74 L33 70 Z"/>
    </g>
  </g></g>`;
}

function kangaroosSvg() {
  return `${svgOpen("kangaroos", [0, -40, 560, 210])}
    ${sparkle(4, 128, 0.7, "#ffe082", 0)}${sparkle(-14, 104, 0.5, "#ffffff", 0.3)}
    ${sparkle(20, 156, 0.45, "#ffe082", 0.55)}
    <path class="ln" style="stroke:#5d3a1e;stroke-width:2" d="M182 100 C250 104 340 94 470 70"/>
    ${kangaroo(226, 50, 0)}${kangaroo(318, 40, 0.33)}${kangaroo(410, 30, 0.66, true)}
    ${SLEIGH_BACK}
    ${santaHead(120, 44, { sunnies: true })}
    ${SLEIGH_FRONT("470 62")}
    ${speech(72, -40, 96, "G'day!", "#00843d")}
  </svg>`;
}

function surfingSvg() {
  return `${svgOpen("surfing", [0, -10, 200, 180])}
    <path class="ns" fill="#4fc3f7" d="M0 170 L0 128 C28 112 58 108 88 114 C126 122 156 108 174 88 C186 74 198 76 196 90 C194 104 180 116 170 126 C190 124 200 134 200 146 L200 170 Z"/>
    <path class="ns" fill="#81d4fa" d="M174 88 C180 82 190 80 192 88 C188 96 180 102 172 104 C176 98 178 94 174 88 Z"/>
    <path class="ns" fill="#0288d1" d="M0 170 L0 150 C40 142 80 146 120 150 C150 152 180 146 200 150 L200 170 Z"/>
    <path class="ln foam" style="stroke:#ffffff;stroke-width:4" d="M84 114 C122 122 154 108 172 88 C182 76 194 76 194 86"/>
    <path class="ln foam" style="stroke:#e1f5fe;stroke-width:2.5" d="M10 146 C30 140 50 142 70 146 M120 148 C140 144 160 144 180 148"/>
    ${sparkle(198, 74, 0.5, "#ffffff", 0)}${sparkle(186, 62, 0.35, "#ffffff", 0.4)}
    <g class="rider">
      <path fill="#ffca28" d="M38 128 C70 118 140 112 178 116 C186 117 186 123 178 124 C140 130 80 134 46 136 C36 136 32 131 38 128 Z"/>
      <path class="ns" fill="#e53935" d="M60 128 C90 122 140 118 170 119 L170 121.5 C140 122 92 126 62 131 Z"/>
      <path fill="#f6c7a1" d="M92 96 L98 98 L86 124 L79 122 Z"/>
      <path fill="#f6c7a1" d="M108 96 L114 94 L127 118 L121 121 Z"/>
      <path fill="#d62828" d="M88 86 C84 70 88 54 102 52 C116 50 124 64 118 86 Z"/>
      <path class="ns" fill="#ffffff" d="M95 54 C99 58 105 58 109 53 L111 55 C106 61 99 61 93 56 Z"/>
      <path fill="#d62828" d="M86 84 L118 84 L120 100 L106 102 L102 94 L98 102 L84 100 Z"/>
      <path class="ns" fill="#ffffff" d="M86 84 L118 84 L118 88 L86 88 Z"/>
      <circle class="ns" fill="#ffeb3b" cx="92" cy="95" r="2"/><circle class="ns" fill="#ffeb3b" cx="113" cy="94" r="2"/>
      <path class="ln" style="stroke:#f6c7a1;stroke-width:7" d="M92 62 C80 60 70 54 62 48"/>
      <circle fill="#f6c7a1" cx="60" cy="47" r="4.5"/>
      <path class="ln" style="stroke:#f6c7a1;stroke-width:7" d="M112 62 C124 64 136 60 146 52"/>
      <circle fill="#f6c7a1" cx="148" cy="51" r="4.5"/>
      ${santaHead(104, 38, { sunnies: true })}
    </g>
  </svg>`;
}

function cricketSvg() {
  const leg = (x, offset) => `<g class="leg swing" style="${delayed(offset)}">
      <path fill="#ffffff" d="M${x} 102 L${x + 12} 102 L${x + 12} 134 L${x} 134 Z"/>
      <path class="ln" style="stroke:#cfd8dc;stroke-width:1.2" d="M${x + 4} 105 L${x + 4} 131 M${x + 8} 105 L${x + 8} 131"/>
      <path fill="#ffffff" d="M${x - 2} 132 L${x + 14} 132 C${x + 20} 132 ${x + 22} 136 ${x + 20} 140 L${x - 2} 140 Z"/>
    </g>`;
  return `${svgOpen("cricket", [0, -40, 130, 200])}
    ${leg(40, 0.5)}
    <path fill="#d62828" d="M34 104 C32 80 40 64 54 64 C68 64 76 80 74 104 Z"/>
    <path class="ns" fill="#ffffff" d="M34 99 L74 99 L74 105 L34 105 Z"/>
    <rect fill="#262626" x="35" y="86" width="39" height="6"/>
    <rect fill="#f4c542" x="51" y="85" width="8" height="8" rx="1.5"/>
    ${leg(54, 0)}
    ${santaHead(58, 50, { zinc: true })}
    <g class="carry">
      <path fill="#e8c58a" d="M76 70 L85 66 L108 114 L99 118 Z"/>
      <path class="ln" style="stroke:#c9a265;stroke-width:1" d="M82 72 L102 114"/>
      <path fill="#37474f" d="M68 57 L74 54 L81 68 L75 71 Z"/>
      <path fill="#d62828" d="M46 70 C55 72 63 70 69 63 L74 70 C66 77 57 81 46 79 Z"/>
      <circle fill="#ffffff" cx="71" cy="62" r="5"/><circle fill="#ffffff" cx="76" cy="69" r="5"/>
    </g>
    ${speech(52, -40, 96, "Yes! Run!", "#00843d")}
  </svg>`;
}

function coolReindeerSvg() {
  return `${svgOpen("coolreindeer", [0, -34, 124, 112])}
    ${reindeer(4, 4, 0, "swing-small")}
    <g transform="translate(4 4)">
      <path fill="#1a1a1a" d="M74 7 L86 7 L85 12 C83 14 80 13 79 11 C78 13 76 13 75 11 Z"/>
      <path class="ln" style="stroke:#1a1a1a;stroke-width:1.3" d="M74 8 L69 9"/>
      <circle fill="#ffffff" cx="90.5" cy="14.5" r="2.6"/>
      <path class="ln" style="stroke:#78909c;stroke-width:2.2" d="M76 4 C82 -6 92 -12 100 -14"/>
      <circle fill="#eceff1" cx="106" cy="-18" r="10"/>
      <g class="spin"><path class="ns" fill="#4fc3f7" d="M106 -18 C102 -26 106 -28 108 -26 Z M106 -18 C114 -20 114 -16 112 -14 Z M106 -18 C102 -12 100 -14 100 -16 Z"/></g>
      <circle class="ns" fill="#78909c" cx="106" cy="-18" r="2"/>
      <path class="ln breeze" style="stroke:#81d4fa;stroke-width:1.6" d="M96 -12 C92 -10 94 -6 90 -4 M98 -6 C94 -3 96 0 92 2"/>
      <path class="ns drip" fill="#4fc3f7" d="M66 16 C64 20 66 22 68 22 C70 22 71 20 68 16 Z"/>
      <path class="ns drip" style="animation-delay:-0.45s" fill="#4fc3f7" d="M60 22 C58 26 60 28 62 28 C64 28 65 26 62 22 Z"/>
    </g>
  </svg>`;
}

function floatieSvg() {
  return `${svgOpen("floatie", [0, -10, 190, 130])}
    <ellipse fill="#f06292" cx="95" cy="96" rx="72" ry="20"/>
    <ellipse class="ns" fill="#c2185b" cx="95" cy="92" rx="44" ry="9"/>
    <path fill="#f06292" d="M150 94 C166 78 164 52 154 40 C148 32 152 20 162 22 C170 24 172 32 166 37 C164 39 160 39 159 37 C166 52 172 76 164 98 Z"/>
    <path fill="#212121" d="M168 27 L178 32 L169 36 Z"/>
    <circle class="ns" fill="#212121" cx="162" cy="28" r="1.7"/>
    <path fill="#d62828" d="M60 90 C52 74 58 60 72 58 C88 56 100 68 104 90 Z"/>
    <path fill="#f6c7a1" d="M112 78 L136 66 L140 73 L117 86 Z"/>
    <path fill="#d62828" d="M96 80 L117 73 L121 84 L102 92 Z"/>
    <path fill="#29b6f6" d="M135 61 L148 59 L150 66 L138 70 Z"/>
    <path class="ln" style="stroke:#f6c7a1;stroke-width:6" d="M80 66 C86 58 89 52 91 45"/>
    <circle fill="#f6c7a1" cx="92" cy="43" r="4"/>
    <path fill="#e1f5fe" d="M86 22 L98 22 L95 41 L89 41 Z"/>
    <path class="ns" fill="#ffb74d" d="M87 28 L97 28 L95 41 L89 41 Z"/>
    <path class="ln" style="stroke:#e53935;stroke-width:1.8" d="M93 30 L99 12"/>
    <path fill="#ab47bc" d="M86 17 C90 9 101 9 105 15 Z"/>
    ${santaHead(66, 48, { sunnies: true })}
    <path fill="#f06292" d="M23 94 C24 106 56 116 95 116 C134 116 166 106 167 94 C156 102 128 106 95 106 C62 106 34 102 23 94 Z"/>
    <path class="ns" fill="#ffffff" opacity="0.85" d="M44 103 L54 106 L52 113 L42 109 Z M90 106 L100 106 L100 116 L90 116 Z M136 106 L146 103 L148 109 L138 113 Z"/>
  </svg>`;
}

function snowflake(x, y, s, delay) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path class="ln blow" style="stroke:#4fc3f7;stroke-width:1.8;animation-delay:${delay}s" d="M0 -5 L0 5 M-4.3 -2.5 L4.3 2.5 M-4.3 2.5 L4.3 -2.5"/></g>`;
}

function airconSvg() {
  const cloud = "stroke:#b0c4d8;stroke-width:1.4";
  const unit = "stroke:#90a4ae;stroke-width:1.4";
  return `${svgOpen("aircon", [0, -40, 230, 170])}
    <path fill="#ffffff" style="${cloud}" d="M20 118 C6 118 4 100 18 98 C16 84 34 78 44 86 C50 72 72 72 78 86 C86 76 104 78 108 90 C116 80 136 82 140 94 C150 84 170 86 172 98 C184 90 202 94 202 106 C216 106 220 122 206 124 L24 124 C18 124 16 120 20 118 Z"/>
    <path class="ns" fill="#eaf2fb" d="M24 118 L206 118 C204 121 205 123 206 124 L24 124 Z"/>
    <path class="ln" style="stroke:#8d6e63;stroke-width:3" d="M38 108 L72 52 M60 108 L90 86 M46 92 L98 94"/>
    <path fill="#42a5f5" d="M58 38 L80 40 C76 58 70 76 66 96 L42 96 C46 76 52 56 58 38 Z"/>
    <path class="ns" fill="#ffffff" d="M56 46 L78 48 L77 54 L54 52 Z M52 62 L74 64 L72 70 L50 68 Z M47 78 L70 80 L69 86 L45 84 Z"/>
    <path fill="#d62828" d="M60 90 C56 74 62 62 74 62 C86 62 90 76 88 92 Z"/>
    <path fill="#f6c7a1" d="M104 84 L126 94 L122 100 L101 92 Z"/>
    <path fill="#d62828" d="M84 84 L106 82 L108 94 L86 96 Z"/>
    <path fill="#29b6f6" d="M124 92 L134 98 L131 103 L120 98 Z"/>
    <path class="ln" style="stroke:#f6c7a1;stroke-width:6" d="M66 74 C58 80 56 86 60 90"/>
    <path class="ln" style="stroke:#f6c7a1;stroke-width:6" d="M80 72 C88 70 94 66 96 60"/>
    <circle fill="#f6c7a1" cx="97" cy="57" r="4"/>
    <path fill="#e1f5fe" d="M92 38 L103 38 L101 55 L94 55 Z"/>
    <path class="ns" fill="#ef5350" d="M93 43 L102 43 L101 55 L94 55 Z"/>
    <path class="ln" style="stroke:#ffffff;stroke-width:1.6" d="M99 44 L104 28"/>
    ${santaHead(72, 48, { sunnies: true })}
    <path class="ln" style="stroke:#90a4ae;stroke-width:4" d="M184 118 L184 62 M172 120 L196 120"/>
    <rect fill="#ffffff" style="${unit}" x="140" y="26" width="80" height="36" rx="9"/>
    <path class="ln" style="stroke:#cfd8dc;stroke-width:1.2" d="M146 34 L190 34"/>
    <path fill="#eceff1" style="${unit}" d="M144 50 L216 50 L212 60 C210 61 150 61 148 60 Z"/>
    <path class="ln" style="stroke:#90a4ae;stroke-width:1.2" d="M150 54 L210 54 M152 57 L208 57"/>
    <rect class="ns" fill="#263238" x="196" y="31" width="18" height="10" rx="2"/>
    <text x="205" y="39" text-anchor="middle" font-size="8" font-weight="700" fill="#69f0ae">18°</text>
    <circle class="ns" fill="#69f0ae" cx="190" cy="36" r="1.5"/>
    <path class="ln blow" style="stroke:#29b6f6;stroke-width:2.4" d="M146 64 C136 68 138 74 128 78 C120 82 122 88 112 90"/>
    <path class="ln blow" style="stroke:#4fc3f7;stroke-width:2.2;animation-delay:-0.4s" d="M150 68 C140 74 142 80 132 84"/>
    <path class="ln blow" style="stroke:#29b6f6;stroke-width:2.2;animation-delay:-0.8s" d="M142 58 C132 58 130 64 120 64 C112 64 110 70 102 70"/>
    ${snowflake(134, 70, 1, 0)}${snowflake(118, 60, 0.8, -0.35)}${snowflake(124, 86, 0.7, -0.7)}${snowflake(108, 76, 0.9, -1.0)}
    ${speech(10, -40, 124, "Ahhh, bliss!", "#0277bd")}
  </svg>`;
}

const AUSSIE_CSS = `${CHRISTMAS_CSS}
.blow { animation: blow 1.2s linear infinite; }
@keyframes blow { 0% { opacity: 0; transform: translateX(0); } 25% { opacity: 1; } 100% { opacity: 0; transform: translateX(-34px); } }
.roo { animation: roo-hop var(--cycle) ease-in-out infinite; }
.roo-leg { transform-box: fill-box; transform-origin: 30% 10%; animation: roo-kick var(--cycle) ease-in-out infinite; }
.rider { transform-box: fill-box; transform-origin: 50% 100%; animation: rock calc(var(--cycle) * 2) ease-in-out infinite; }
.foam { animation: flicker 0.6s ease-in-out infinite; }
.spin { transform-box: fill-box; transform-origin: center; animation: spin 0.25s linear infinite; }
.breeze { animation: breeze 0.6s linear infinite; }
.drip { animation: drip 0.9s ease-in infinite; }
@keyframes roo-hop { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-9px); } }
@keyframes roo-kick { 0%, 100% { transform: rotate(6deg); } 50% { transform: rotate(-22deg); } }
@keyframes rock { 0%, 100% { transform: rotate(-3deg) translateY(1px); } 50% { transform: rotate(3deg) translateY(-3px); } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes breeze { 0% { opacity: 0; transform: translateX(4px); } 40% { opacity: 0.9; } 100% { opacity: 0; transform: translateX(-8px); } }
@keyframes drip { 0% { opacity: 0; transform: translateY(-2px); } 30% { opacity: 1; } 100% { opacity: 0; transform: translateY(10px); } }
`;

/* ---- Halloween ---------------------------------------------------------- */

function witchSvg() {
  return `${svgOpen("witch", [0, -20, 300, 180])}
    ${sparkle(0, 104, 0.6, "#b388ff", 0)}${sparkle(-16, 124, 0.45, "#76ff03", 0.35)}
    ${sparkle(-6, 90, 0.35, "#b388ff", 0.6)}
    <path fill="#c9953e" d="M66 110 C46 100 22 96 4 100 C14 108 14 120 6 130 C24 132 48 128 68 122 Z"/>
    <path class="ln" style="stroke:#9a6b25;stroke-width:1.2" d="M60 112 L14 105 M62 116 L10 116 M60 120 L14 127"/>
    <path fill="#7b4a24" d="M61 106 L71 105 L72 123 L62 124 Z"/>
    <path class="ln" style="stroke:#6b4423;stroke-width:6" d="M66 116 L288 96"/>
    <path class="ln tailcat" style="stroke:#1d1a22;stroke-width:3.5" d="M88 108 C76 106 72 96 78 90"/>
    <path fill="#1d1a22" d="M88 112 C84 100 88 88 98 86 C108 86 112 98 110 110 Z"/>
    <path fill="#1d1a22" d="M92 77 L91 65 L98 72 Z M100 72 L107 65 L106 77 Z"/>
    <circle fill="#1d1a22" cx="99" cy="80" r="9"/>
    <circle class="ns" fill="#ffd54a" cx="96" cy="79" r="1.8"/><circle class="ns" fill="#ffd54a" cx="103" cy="79" r="1.8"/>
    <g class="cape"><path fill="#6a1b9a" d="M142 64 C120 66 96 76 78 96 C90 94 98 98 104 106 C114 98 128 94 142 94 Z"/></g>
    <path fill="#ffffff" d="M168 104 L200 118 L196 127 L164 113 Z"/>
    <path class="ns" fill="#7b1fa2" d="M174 107 L180 109.6 L176 118.6 L170 116 Z M186 112.2 L192 114.8 L188 123.8 L182 121.2 Z"/>
    <path fill="#1d1a22" d="M196 116 L208 121 C216 124 220 120 222 115 C223 124 216 130 206 130 L194 128 Z"/>
    <path fill="#1d1a22" d="M132 58 C126 76 128 98 136 116 L178 116 C180 106 176 96 170 88 C168 76 166 66 160 58 Z"/>
    <g class="hair"><path fill="#ff7043" d="M140 40 C126 40 112 48 100 60 C114 56 126 58 136 60 C130 66 124 72 116 76 C130 74 140 68 146 58 Z"/></g>
    <path fill="#8bc34a" d="M138 44 C138 34 146 28 154 28 C164 28 170 36 169 46 C168 56 160 62 152 62 C144 62 138 54 138 44 Z"/>
    <path fill="#8bc34a" d="M164 41 L181 50 L164 51 Z"/>
    <circle class="ns" fill="#689f38" cx="172" cy="47.5" r="1.4"/>
    <circle class="ns" fill="#1d1a22" cx="160" cy="40" r="2"/>
    <path class="ln" style="stroke:#1d1a22;stroke-width:1.6" d="M156 35 L164 37 M156 54 C160 57 164 56 166 52"/>
    <path fill="#1d1a22" d="M150 66 C164 72 178 82 188 92 L182 99 C172 92 160 84 148 78 Z"/>
    <circle fill="#8bc34a" cx="187" cy="97" r="5"/>
    <ellipse fill="#1d1a22" cx="153" cy="31" rx="27" ry="5.5" transform="rotate(-6 153 31)"/>
    <path fill="#1d1a22" d="M138 30 C142 16 140 2 126 -10 C146 -4 160 12 168 28 Z"/>
    <path class="ns" fill="#7b1fa2" d="M139 25 C148 23 158 22 166 23 L167 27 C158 26 148 27 138 29 Z"/>
    <rect class="ns" fill="#f4c542" x="150" y="22.5" width="6" height="5"/>
  </svg>`;
}

function bat(x, y, s, delay) {
  const wd = `animation-delay:${delay}s`;
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="bat" style="${wd}">
    <g class="wing-l" style="${wd}"><path fill="#3a2d4a" d="M-5 -2 C-14 -14 -30 -16 -42 -10 C-36 -5 -34 1 -36 6 C-29 2 -23 4 -21 9 C-16 4 -10 4 -6 6 Z"/></g>
    <g class="wing-r" style="${wd}"><path fill="#3a2d4a" d="M5 -2 C14 -14 30 -16 42 -10 C36 -5 34 1 36 6 C29 2 23 4 21 9 C16 4 10 4 6 6 Z"/></g>
    <path fill="#2b2136" d="M-6 -8 L-7 -18 L-2 -11 L2 -11 L7 -18 L6 -8 C8 0 6 10 0 12 C-6 10 -8 0 -6 -8 Z"/>
    <circle class="ns" fill="#ffcc33" cx="-2.6" cy="-6" r="1.6"/><circle class="ns" fill="#ffcc33" cx="2.6" cy="-6" r="1.6"/>
    <path class="ns" fill="#ffffff" d="M-2.4 -1 L-1.4 2.2 L-0.4 -1 Z M0.4 -1 L1.4 2.2 L2.4 -1 Z"/>
  </g></g>`;
}

function batsSvg() {
  return `${svgOpen("bats", [0, 0, 260, 160])}
    ${bat(50, 70, 1.1, 0)}${bat(118, 34, 0.8, -0.13)}${bat(176, 88, 1.2, -0.3)}
    ${bat(226, 44, 0.75, -0.5)}${bat(96, 122, 0.7, -0.21)}
  </svg>`;
}

function ghostSvg() {
  return `${svgOpen("ghost", [0, -34, 150, 204])}
    <g class="ghost">
      <path fill="#f7f8ff" d="M26 84 C12 80 4 70 6 60 C12 66 20 70 28 72 Z"/>
      <path fill="#f7f8ff" d="M124 84 C138 80 146 70 144 60 C138 66 130 70 122 72 Z"/>
      <path fill="#f7f8ff" d="M24 92 C24 42 46 16 75 16 C104 16 126 42 126 92 L126 152 C118 144 110 144 104 154 C98 164 90 164 86 154 C80 144 70 144 64 154 C58 164 50 164 46 154 C40 144 32 144 24 152 Z"/>
      <path class="ns" fill="#e3e7f7" d="M100 30 C116 42 122 62 122 92 L122 146 C116 142 112 142 108 146 L108 92 C108 62 106 44 100 30 Z"/>
      <ellipse class="ns" fill="#1d1a2a" cx="60" cy="72" rx="7" ry="10"/><ellipse class="ns" fill="#1d1a2a" cx="90" cy="72" rx="7" ry="10"/>
      <circle class="ns" fill="#ffffff" cx="62" cy="68" r="2.3"/><circle class="ns" fill="#ffffff" cx="92" cy="68" r="2.3"/>
      <ellipse class="ns" fill="#1d1a2a" cx="75" cy="100" rx="7" ry="9"/>
      <ellipse class="ns" fill="#f8a5c2" opacity="0.6" cx="46" cy="88" rx="6" ry="3.5"/><ellipse class="ns" fill="#f8a5c2" opacity="0.6" cx="104" cy="88" rx="6" ry="3.5"/>
    </g>
    ${speech(86, -34, 64, "BOO!", "#5b2a86")}
  </svg>`;
}

function skeletonSvg() {
  const bone = (d, w = 6) =>
    `<path class="ln" style="stroke:#2f3440;stroke-width:${w + 3}" d="${d}"/>` +
    `<path class="ln" style="stroke:#f5f1e6;stroke-width:${w}" d="${d}"/>`;
  const leg = (x, offset) => `<g class="leg swing" style="${delayed(offset)}">
      ${bone(`M${x} 106 L${x} 136`)}
      <g class="shin" style="${delayed(offset)}">${bone(`M${x} 136 L${x} 164`)}${bone(`M${x} 165 L${x + 11} 166`, 5)}</g>
    </g>`;
  const arm = (offset) => `<g class="arm swing-small" style="${delayed(offset)}">
      ${bone("M52 66 L50 88", 5)}${bone("M50 88 L54 108", 5)}
      <circle fill="#f5f1e6" style="stroke:#2f3440;stroke-width:1.5" cx="54" cy="110" r="3.5"/>
    </g>`;
  return `${svgOpen("skeleton", [0, 0, 120, 185])}
    ${leg(54, 0.5)}${arm(0)}
    ${bone("M55 58 L54 64", 5)}${bone("M54 62 L56 104", 5)}
    ${bone("M55 67 C70 65 74 76 62 80", 4)}${bone("M55 75 C70 74 73 85 62 88", 4)}${bone("M55 83 C68 83 70 91 62 94", 4)}
    <path fill="#f5f1e6" style="stroke:#2f3440;stroke-width:1.6" d="M45 101 C45 95 66 95 68 101 C68 109 60 113 56 113 C50 113 45 109 45 101 Z"/>
    ${leg(57, 0)}${arm(0.5)}
    <g class="skull">
      <path fill="#f5f1e6" style="stroke:#2f3440;stroke-width:2" d="M38 34 C38 18 50 10 60 10 C74 10 82 20 80 36 C80 42 76 46 72 48 L72 52 L52 52 L52 48 C44 46 38 42 38 34 Z"/>
      <ellipse class="ns" fill="#2f3440" cx="60" cy="31" rx="5.5" ry="6.5"/><ellipse class="ns" fill="#2f3440" cx="73" cy="32" rx="4.2" ry="6"/>
      <path class="ns" fill="#2f3440" d="M74 39 L77 45 L71 45 Z"/>
      <g class="jaw"><path fill="#f5f1e6" style="stroke:#2f3440;stroke-width:2" d="M52 50 L74 50 C76 56 72 60 64 60 C56 60 52 56 52 50 Z"/>
        <path class="ln" style="stroke:#2f3440;stroke-width:1.2" d="M58 50 L58 54 M63 50 L63 55 M68 50 L68 54"/></g>
    </g>
  </svg>`;
}

function pumpkinSvg() {
  return `${svgOpen("pumpkin", [0, 0, 120, 116])}
    <path fill="#e8730c" d="M14 68 C14 40 34 28 60 28 C86 28 106 40 106 68 C106 96 86 108 60 108 C34 108 14 96 14 68 Z"/>
    <path fill="#f28c1c" d="M24 68 C24 44 34 30 48 30 C40 40 38 54 38 68 C38 84 40 98 48 106 C34 104 24 90 24 68 Z"/>
    <path fill="#f28c1c" d="M96 68 C96 44 86 30 72 30 C80 40 82 54 82 68 C82 84 80 98 72 106 C86 104 96 90 96 68 Z"/>
    <path fill="#f79a2b" d="M44 68 C44 44 50 30 60 30 C70 30 76 44 76 68 C76 92 70 106 60 106 C50 106 44 92 44 68 Z"/>
    <path fill="#5d7a2a" d="M56 31 C55 21 58 13 66 9 C69 12 65 18 65 31 Z"/>
    <path class="ln" style="stroke:#5d7a2a;stroke-width:2.5" d="M64 22 C72 16 82 20 78 28"/>
    <g class="face">
      <path fill="#ffd54a" d="M36 58 L50 51 L48 65 Z"/><path fill="#ffd54a" d="M76 51 L90 58 L78 65 Z"/>
      <path fill="#ffd54a" d="M60 67 L66 67 L63 73 Z"/>
      <path fill="#ffd54a" d="M34 78 L42 82 L48 77 L54 83 L60 77 L66 83 L72 77 L78 83 L84 77 L92 78 C84 96 42 96 34 78 Z"/>
    </g>
  </svg>`;
}

const HALLOWEEN_CSS = `
.cape, .hair { transform-box: fill-box; transform-origin: 100% 0; animation: flutter calc(var(--cycle) * 0.8) ease-in-out infinite; }
.hair { animation-delay: -0.15s; }
.tailcat { transform-box: fill-box; transform-origin: 100% 100%; animation: swing-small calc(var(--cycle) * 2) ease-in-out infinite; }
.bat { animation: wobble 0.9s ease-in-out infinite alternate; }
.wing-l { transform-box: fill-box; transform-origin: 100% 30%; animation: bat-l 0.22s ease-in-out infinite; }
.wing-r { transform-box: fill-box; transform-origin: 0% 30%; animation: bat-r 0.22s ease-in-out infinite; }
.ghost { transform-box: fill-box; transform-origin: 50% 15%; animation: sway-soft calc(var(--cycle) * 2.5) ease-in-out infinite, flicker 1.3s ease-in-out infinite; }
.skeleton .leg, .skeleton .arm, .skeleton .shin { transform-box: fill-box; transform-origin: 0 0; }
.skeleton .shin { animation: bend var(--cycle) ease-in-out infinite; }
.skull { transform-box: fill-box; transform-origin: 40% 100%; animation: swing-tiny var(--cycle) ease-in-out infinite; }
.jaw { transform-box: fill-box; transform-origin: 0 0; animation: chatter 0.16s ease-in-out infinite alternate; }
.face { animation: flicker 0.45s ease-in-out infinite alternate; }
@keyframes flutter { 0%, 100% { transform: skewY(0deg) scaleX(1); } 50% { transform: skewY(-7deg) scaleX(1.07); } }
@keyframes bat-l { 0%, 100% { transform: rotate(28deg); } 50% { transform: rotate(-32deg); } }
@keyframes bat-r { 0%, 100% { transform: rotate(-28deg); } 50% { transform: rotate(32deg); } }
@keyframes sway-soft { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg); } }
@keyframes bend { 0%, 45%, 100% { transform: rotate(0deg); } 75% { transform: rotate(38deg); } }
@keyframes chatter { from { transform: rotate(0deg); } to { transform: rotate(9deg); } }
`;

/* ---- Easter ------------------------------------------------------------- */

function bunnySvg() {
  return `${svgOpen("bunny", [0, -20, 170, 180])}
    <g class="ear ear-far"><path fill="#e9e4dc" d="M100 40 C93 16 94 0 100 -6 C108 0 110 18 108 40 Z"/></g>
    <circle fill="#ffffff" cx="36" cy="104" r="12"/>
    <path fill="#f6f3ee" d="M38 112 C28 84 46 60 74 58 C102 56 120 78 118 106 C116 126 98 138 78 138 C58 138 44 128 38 112 Z"/>
    <path class="ns" fill="#ffffff" d="M84 76 C104 80 112 100 104 120 C98 130 86 134 78 132 C92 122 96 98 84 76 Z"/>
    <path fill="#f6f3ee" d="M50 130 C46 140 54 146 68 146 L98 146 C106 146 106 136 98 134 L64 128 Z"/>
    <path fill="#f6f3ee" d="M96 52 C94 36 106 26 120 26 C136 26 146 38 144 52 C142 64 132 70 120 70 C108 70 98 62 96 52 Z"/>
    <g class="ear"><path fill="#f6f3ee" d="M108 34 C100 10 102 -8 110 -14 C120 -8 122 12 118 34 Z"/>
      <path class="ns" fill="#f8bbd0" d="M110 30 C106 12 107 -2 111 -7 C115 -2 116 14 114 30 Z"/></g>
    <ellipse class="ns" fill="#2b2b2b" cx="127" cy="44" rx="3.2" ry="4"/>
    <circle class="ns" fill="#ffffff" cx="128" cy="42.5" r="1.2"/>
    <circle class="ns" fill="#f8bbd0" opacity="0.7" cx="132" cy="56" r="4"/>
    <path fill="#f48fb1" d="M141 51 C144 50 146 52 145 54 C143 56 141 55 141 51 Z"/>
    <path class="ln" style="stroke:#8d6e63;stroke-width:1.3" d="M143 56 C142 60 138 61 136 59"/>
    <path class="ln" style="stroke:#bdb5ab;stroke-width:1" d="M140 55 L156 52 M140 57 L156 60"/>
    <path fill="#42a5f5" d="M104 66 L95 60 L95 72 Z M104 66 L113 60 L113 72 Z"/>
    <circle fill="#1e88e5" cx="104" cy="66" r="3"/>
    <path class="ln" style="stroke:#8d5a2b;stroke-width:3.5" d="M118 96 C120 74 152 74 154 96"/>
    <ellipse fill="#f48fb1" cx="126" cy="94" rx="7" ry="9"/>
    <ellipse fill="#81d4fa" cx="138" cy="91" rx="7" ry="9.5"/>
    <ellipse fill="#fff176" cx="149" cy="95" rx="6.5" ry="8.5"/>
    <path class="ln" style="stroke:#ffffff;stroke-width:1.5" d="M131.5 92 L134.5 89 L137.5 92 L140.5 89 L143.5 92"/>
    <circle class="ns" fill="#ffffff" cx="124" cy="91" r="1.4"/><circle class="ns" fill="#ffffff" cx="128" cy="96" r="1.4"/>
    <path fill="#c48a48" d="M114 96 L158 96 L152 120 C150 124 146 126 142 126 L130 126 C126 126 122 124 120 120 Z"/>
    <path class="ln" style="stroke:#8d5a2b;stroke-width:1.2" d="M116 104 L156 104 M118 112 L154 112 M126 96 L128 126 M136 96 L136 126 M146 96 L144 126"/>
    <ellipse fill="#f6f3ee" cx="114" cy="100" rx="7" ry="6"/>
  </svg>`;
}

function chickSvg() {
  const leg = (x, offset) => `<g class="leg swing" style="${delayed(offset)}">
      <path class="ln" style="stroke:#f57c00;stroke-width:3" d="M${x} 82 L${x} 94 M${x} 94 L${x + 7} 95 M${x} 94 L${x + 5} 98"/></g>`;
  return `${svgOpen("chick", [0, 0, 100, 100])}
    ${leg(45, 0.5)}${leg(56, 0)}
    <g class="waddle">
      <path fill="#ffd93b" d="M21 52 L8 46 L16 59 Z"/>
      <path fill="#ffd93b" d="M18 58 C18 36 34 22 54 22 C74 22 86 38 84 58 C82 76 68 86 52 86 C34 86 18 76 18 58 Z"/>
      <g class="cwing"><path fill="#ffc400" d="M36 52 C26 56 26 70 36 74 C46 72 52 62 46 54 Z"/></g>
      <path fill="#fffdf6" d="M30 34 C32 16 46 6 60 8 C74 10 82 20 80 32 L74 27 L68 33 L62 26 L56 33 L50 27 L44 33 L38 28 Z"/>
      <circle class="ns" fill="#b3e5fc" cx="48" cy="18" r="2.5"/><circle class="ns" fill="#f8bbd0" cx="64" cy="16" r="2"/>
      <circle class="ns" fill="#2b2b2b" cx="66" cy="44" r="3"/><circle class="ns" fill="#ffffff" cx="67" cy="43" r="1"/>
      <path fill="#ff9800" d="M82 48 L96 52 L82 57 Z"/>
      <circle class="ns" fill="#ffab91" opacity="0.8" cx="70" cy="54" r="4"/>
    </g>
  </svg>`;
}

function butterfly(x, y, s, wingA, wingB, delay) {
  const d = `animation-delay:${delay}s`;
  return `<g transform="translate(${x} ${y}) rotate(62) scale(${s})"><g class="bfly" style="${d}">
    <g class="bw-l" style="${d}">
      <path fill="${wingA}" d="M-2 -3 C-12 -24 -36 -26 -34 -8 C-32 2 -16 3 -2 0 Z"/>
      <path fill="${wingB}" d="M-2 2 C-12 4 -28 12 -21 23 C-15 29 -4 19 -2 6 Z"/>
      <circle class="ns" fill="#ffffff" opacity="0.8" cx="-20" cy="-11" r="3.5"/>
    </g>
    <g class="bw-r" style="${d}">
      <path fill="${wingA}" d="M2 -3 C12 -24 36 -26 34 -8 C32 2 16 3 2 0 Z"/>
      <path fill="${wingB}" d="M2 2 C12 4 28 12 21 23 C15 29 4 19 2 6 Z"/>
      <circle class="ns" fill="#ffffff" opacity="0.8" cx="20" cy="-11" r="3.5"/>
    </g>
    <ellipse fill="#4e342e" cx="0" cy="2" rx="2.4" ry="12"/>
    <path class="ln" style="stroke:#4e342e;stroke-width:1.2" d="M-1 -9 C-4 -16 -8 -19 -10 -18 M1 -9 C4 -16 8 -19 10 -18"/>
  </g></g>`;
}

function butterfliesSvg() {
  return `${svgOpen("butterflies", [0, 0, 220, 140])}
    ${butterfly(56, 56, 1, "#f48fb1", "#ce93d8", 0)}
    ${butterfly(132, 98, 0.8, "#81d4fa", "#80cbc4", -0.25)}
    ${butterfly(184, 38, 0.65, "#fff176", "#ffcc80", -0.45)}
  </svg>`;
}

function monarchsSvg() {
  return `${svgOpen("monarchs", [0, 0, 220, 140])}
    ${butterfly(56, 56, 1, "#ff9800", "#f57c00", 0)}
    ${butterfly(132, 98, 0.8, "#ffa726", "#ef6c00", -0.25)}
    ${butterfly(184, 38, 0.7, "#fb8c00", "#e65100", -0.45)}
  </svg>`;
}

const EASTER_CSS = `
.ear { transform-box: fill-box; transform-origin: 50% 100%; animation: ear-flop var(--cycle) ease-in-out infinite; }
.ear-far { animation-delay: -0.05s; }
.waddle { transform-box: fill-box; transform-origin: 50% 100%; animation: swing-tiny var(--cycle) ease-in-out infinite; }
.cwing { transform-box: fill-box; transform-origin: 50% 10%; animation: cflap calc(var(--cycle) / 2) ease-in-out infinite alternate; }
.bfly { animation: wobble 0.7s ease-in-out infinite alternate; }
.bw-l { transform-box: fill-box; transform-origin: 100% 50%; animation: bw 0.16s ease-in-out infinite alternate; }
.bw-r { transform-box: fill-box; transform-origin: 0% 50%; animation: bw 0.16s ease-in-out infinite alternate; }
@keyframes ear-flop { 0%, 100% { transform: rotate(4deg); } 50% { transform: rotate(-14deg); } }
@keyframes cflap { from { transform: rotate(10deg); } to { transform: rotate(-35deg); } }
@keyframes bw { from { transform: scaleX(1); } to { transform: scaleX(0.2); } }
`;

/* ---- Minecraft ---------------------------------------------------------- */
// Fan-made blocky pixel art. Every character is drawn on a 4-unit pixel grid.

const PX = 4;

// Draws rows of characters as pixels; each character maps to a colour in the
// palette and "." is see-through. Runs of the same colour become one rect.
function pixels(x, y, rows, palette, size = PX) {
  let out = "";
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; ) {
      const c = row[i];
      let run = 1;
      while (row[i + run] === c) run++;
      if (palette[c]) {
        out += `<rect fill="${palette[c]}" x="${x + i * size}" y="${y + j * size}" ` +
          `width="${run * size + 0.3}" height="${size + 0.3}"/>`;
      }
      i += run;
    }
  });
  return out;
}

// Deterministic speckled texture, so every visit looks the same.
function mottled(width, height, seed, chars) {
  let s = seed * 7919 + 17;
  const rows = [];
  for (let j = 0; j < height; j++) {
    let row = "";
    for (let i = 0; i < width; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      row += chars[(s >> 8) % chars.length];
    }
    rows.push(row);
  }
  return rows;
}

const overlay = (rows, top) =>
  rows.map((row, j) => [...row].map((c, i) => (top[j]?.[i] && top[j][i] !== "." ? top[j][i] : c)).join(""));

function darken(hex, factor) {
  const n = Number.parseInt(hex.slice(1), 16);
  const ch = (v) => Math.round(v * factor).toString(16).padStart(2, "0");
  return `#${ch(n >> 16)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
}
const darker = (palette, factor = 0.72) =>
  Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, darken(v, factor)]));

function grassBlock(x, y) {
  const rows = overlay(mottled(8, 8, 3, "DDDDddl"), [
    "GGgGGGgG", "gGGGgGGG", "G.gG.GgG", "...g..g.",
  ]);
  const palette = { G: "#5d9e35", g: "#4c8a2b", D: "#8b5a2b", d: "#6e4521", l: "#a06a38" };
  const s = 8 * PX;
  return `<path class="ns" fill="#79c24a" d="M${x} ${y} L${x + 8} ${y - 6} L${x + s + 8} ${y - 6} L${x + s} ${y} Z"/>
    <path class="ns" fill="#5e3c1a" d="M${x + s} ${y} L${x + s + 8} ${y - 6} L${x + s + 8} ${y + s - 6} L${x + s} ${y + s} Z"/>
    <path class="ns" fill="#4c8a2b" d="M${x + s} ${y} L${x + s + 8} ${y - 6} L${x + s + 8} ${y} L${x + s} ${y + 6} Z"/>
    ${pixels(x, y, rows, palette)}`;
}

/* Steve, the blocky miner, walking with a diamond pickaxe. */
const STEVE = {
  H: "#4b3020", h: "#3a2416", S: "#c99a7c", s: "#b07f63", W: "#ffffff", B: "#4a3a9c", M: "#7a4e36",
  T: "#00a3a3", t: "#008585", d: "#006b6b", P: "#3b3ba5", p: "#2d2d85", G: "#5e5e5e", g: "#474747",
};
const STEVE_HEAD = ["HHHHHHHH", "HHHHHHHh", "HHHSSSSS", "HHSSSSSS", "HHSSSWBS", "HSSSSSSs", "HSSSMMMs", "hSSSSSSs"];
const STEVE_BODY = ["tTTt", "tTTt", "TTTt", "tTTt", "TTTd", "tTTt", "tTTt", "TTTt", "tTTd", "tTTt", "TTTt", "tTTt"];
const STEVE_ARM = ["TTTt", "TTTt", "tTTt", "TTTt", "SSSs", "SSSs", "SSSs", "sSSs", "SSSs", "SSSs", "SSSs", "sSSs"];
const STEVE_LEG = ["PPPp", "PPPp", "pPPp", "PPPp", "PPPp", "pPPp", "PPPp", "PPPp", "pPPp", "PPPp", "GGGg", "GGGg"];

function steveSvg() {
  const far = darker(STEVE);
  const leg = (pal, offset) => `<g class="leg swing" style="${delayed(offset)}">${pixels(28, 80, STEVE_LEG, pal)}</g>`;
  const arm = (pal, offset, extra = "") =>
    `<g class="arm swing" style="${delayed(offset)}">${pixels(28, 32, STEVE_ARM, pal)}${extra}</g>`;
  const pickaxe = `<g transform="rotate(60 36 80)">
      ${pixels(34, 50, ["h", "H", "h", "H", "h", "H", "h", "H", "h", "H"], { H: "#7a5230", h: "#5c3d22" }, 3)}
      ${pixels(21, 44, ["..ddddddddd..", ".dDDDDDDDDDd.", "dDd.......dDd"], { D: "#5ee8df", d: "#27a89f" }, 2.5)}
    </g>`;
  return `${svgOpen("pixel steve", [0, -4, 80, 134])}
    ${arm(far, 0)}${leg(far, 0)}
    ${pixels(28, 32, STEVE_BODY, STEVE)}
    ${pixels(20, 0, STEVE_HEAD, STEVE)}
    ${leg(STEVE, 0.5)}${arm(STEVE, 0.5, pickaxe)}
  </svg>`;
}

/* Enderman, very tall, carrying a grass block, blinking away mid-walk. */
const ENDER = { K: "#141414", k: "#242424", E: "#e07cf5", e: "#b84fd6" };
const ENDER_HEAD = ["kKKKKKKk", "KKKKKKKK", "KKkKKKKK", "KKKKKKKK", "KKKKKeEE", "KKKKKKKK", "KkKKKKKK", "KKKKKKKk"];

function endermanSvg() {
  const far = { K: "#0a0a0a", k: "#141414" };
  const limb = mottled(2, 26, 11, "KKKKk");
  const leg = (pal, offset) =>
    `<g class="leg swing-small" style="${delayed(offset)}">${pixels(40, 80, mottled(2, 28, 5, "KKKKk"), pal)}</g>`;
  const arm = (pal, dx) => `<g transform="rotate(-42 ${44 + dx} 36)">${pixels(40 + dx, 36, limb, pal)}</g>`;
  const motes = [[20, 40, 0], [92, 20, -0.3], [12, 120, -0.5], [100, 150, -0.15], [70, 6, -0.65], [24, 170, -0.4]]
    .map(([x, y, d]) => `<rect class="twinkle" fill="#c86bf0" x="${x}" y="${y}" width="5" height="5" style="animation-delay:${d}s"/>`)
    .join("");
  return `${svgOpen("pixel enderman", [0, -12, 140, 206])}
    <g class="blink">
      ${motes}
      ${arm(far, -4)}${leg(far, 0)}
      ${pixels(36, 32, mottled(4, 12, 2, "KKKKk"), ENDER)}
      ${pixels(28, 0, ENDER_HEAD, ENDER)}
      ${leg(ENDER, 0.5)}
      ${grassBlock(97, 80)}
      ${arm(ENDER, 0)}
    </g>
  </svg>`;
}

/* Creeper, shuffling along, then flashing and hissing (but not exploding). */
const CREEPER = { A: "#5bbf4a", B: "#48a83a", C: "#7ad466", D: "#3a8a2e", f: "#151515" };
const CREEPER_FACE = ["........", "........", ".ff..ff.", ".ff..ff.", "...ff...", "..ffff..", "..ffff..", "..f..f.."];

function creeperSvg() {
  const foot = (x, seed, offset) =>
    `<g class="step" style="${delayed(offset)}">${pixels(x, 80, mottled(4, 6, seed, "AABBD"), CREEPER)}</g>`;
  return `${svgOpen("pixel creeper", [0, -40, 64, 148])}
    <g class="swell">
      ${foot(16, 3, 0)}${foot(32, 5, 0.5)}
      ${pixels(16, 32, mottled(8, 12, 21, "AAABBCD"), CREEPER)}
      ${pixels(16, 0, overlay(mottled(8, 8, 7, "AAABBCD"), CREEPER_FACE), CREEPER)}
      <rect class="fuse" fill="#ffffff" x="16" y="0" width="32" height="104"/>
    </g>
    ${speech(-6, -40, 84, "Sssss...", "#2e7d32")}
  </svg>`;
}

/* Skeleton archer, walking with a bow drawn, firing an arrow mid-walk. */
const BONES = { W: "#dadada", w: "#bdbdbd", g: "#9a9a9a", K: "#333333", k: "#5a5a5a" };
const BONES_HEAD = ["wWWWWWWw", "WWWWWWWW", "WWWWWWWW", "WWWWKKWW", "WWWWKKWw", "WWWWWWWW", "wWWWkWkW", "wwWWWWWw"];
const BONES_BODY = ["wWWw", "W..W", "wWWw", "W..W", "wWWw", "W..W", "wWWw", ".WW.", ".WW.", ".Ww.", "wWWw", "wWWw"];

function mcSkeletonSvg() {
  const far = darker(BONES, 0.75);
  const limb = mottled(2, 12, 4, "WWWw");
  const leg = (pal, offset) => `<g class="leg swing" style="${delayed(offset)}">${pixels(32, 80, limb, pal)}</g>`;
  const aim = (pal, dy) => `<g transform="rotate(-78 36 ${36 + dy})">${pixels(32, 34 + dy, limb, pal)}</g>`;
  return `${svgOpen("pixel mcskeleton", [0, -4, 112, 134])}
    ${aim(far, -3)}${leg(far, 0)}
    ${pixels(28, 32, BONES_BODY, BONES)}
    ${pixels(20, 0, BONES_HEAD, BONES)}
    ${leg(BONES, 0.5)}
    <path class="ln" style="stroke:#6d4c2a;stroke-width:4" d="M82 20 C96 30 96 62 82 72"/>
    <path class="ln" style="stroke:#e0e0e0;stroke-width:1.2" d="M82 20 L76 46 L82 72"/>
    <g class="shoot">
      <path class="ln" style="stroke:#8d6e63;stroke-width:2.2" d="M70 46 L104 46"/>
      <path class="ns" fill="#9e9e9e" d="M104 42 L111 46 L104 50 Z"/>
      <path class="ns" fill="#f5f5f5" d="M70 46 L64 41 L68 46 L64 51 Z"/>
    </g>
    ${aim(BONES, 3)}
  </svg>`;
}

/* Denis the dog, trotting along with a wagging tail. */
const DOG = { F: "#ece8e0", f: "#d3cec4", g: "#bdb7ac", n: "#262626", R: "#c62828", r: "#9a1f1f" };

function denisSvg() {
  const far = darker(DOG, 0.8);
  const leg = (x, pal, offset) =>
    `<g class="leg swing-small" style="${delayed(offset)}">${pixels(x, 60, mottled(2, 8, x, "FFf"), pal)}</g>`;
  return `${svgOpen("pixel denis", [0, -36, 100, 132])}
    ${leg(20, far, 0.5)}${leg(46, far, 0)}
    <g class="wag"><g transform="rotate(-35 14 42)">${pixels(10, 12, mottled(2, 8, 9, "FFf"), DOG)}</g></g>
    ${pixels(16, 36, mottled(9, 6, 13, "FFFFFf"), DOG)}
    ${pixels(52, 12, ["Ff", "FF"], far)}
    ${pixels(52, 20, ["FFFFFF", "FFFFFF", "FFFFnF", "FFFFFF", "fFFFFF", "ffFFFF"], DOG)}
    ${pixels(64, 12, ["FF", "fF"], DOG)}
    ${pixels(76, 32, ["FFn", "FFF", "fFF"], DOG)}
    ${pixels(48, 36, ["RR", "rR", "RR", "Rr", "RR"], DOG)}
    ${leg(24, DOG, 0)}${leg(50, DOG, 0.5)}
    ${speech(40, -36, 72, "Woof!", "#5d4037")}
  </svg>`;
}

const MINECRAFT_CSS = `
.pixel rect { stroke: none; shape-rendering: crispEdges; }
.step { animation: step var(--cycle) ease-in-out infinite; }
.swell { transform-box: fill-box; transform-origin: 50% 100%; animation: swell 1.5s ease-in var(--event-at) 1; }
.fuse { opacity: 0; animation: fuse 0.25s steps(1, end) var(--event-at) 6; }
.blink { animation: blink 0.8s linear var(--event-at) 1; }
.shoot { animation: shoot 0.6s ease-in var(--event-at) 1 both; }
.wag { transform-box: fill-box; transform-origin: 90% 100%; animation: swing-small calc(var(--cycle) * 0.6) ease-in-out infinite; }
@keyframes step { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
@keyframes swell { 0% { transform: scale(1); } 90% { transform: scale(1.12, 1.08); } 100% { transform: scale(1); } }
@keyframes fuse { 0% { opacity: 0.75; } 50% { opacity: 0; } }
@keyframes blink { 0% { opacity: 1; } 15%, 70% { opacity: 0; } 100% { opacity: 1; } }
@keyframes shoot { 0% { transform: translateX(0); opacity: 1; } 100% { transform: translateX(220px); opacity: 0; } }
`;

/* ---- Unicorn (a rare visitor in every theme) ----------------------------- */

const RAINBOW = ["#ff595e", "#ff924c", "#ffca3a", "#8ac926", "#1982c4", "#6a4c93"];

function unicornSvg() {
  const trail = RAINBOW.map((c, i) =>
    `<path class="ln" style="stroke:${c};stroke-width:5.5" d="M100 ${62 + i * 5} C70 ${52 + i * 5} 30 ${78 + i * 5} -60 ${58 + i * 5}"/>`).join("");
  const leg = (fill, x, offset) => `<g class="leg gallop" style="${delayed(offset)}">
      <path fill="${fill}" d="M${x} 90 L${x - 4} 118 L${x + 2} 119 L${x + 8} 91 Z"/>
      <path fill="#f48fb1" d="M${x - 5} 116 L${x + 3} 117 L${x + 3} 123 L${x - 5} 122 Z"/>
    </g>`;
  const wing = (fill, tip, cls) => `<g class="uwing ${cls}"><g transform="translate(152 66) scale(1.3) translate(-152 -66)">
      <path fill="${fill}" d="M152 66 C142 42 132 22 112 8 C117 20 113 25 106 29 C114 31 116 37 112 42 C120 44 122 50 120 55 C128 57 134 61 136 68 Z"/>
      <path class="ln" style="stroke:${tip};stroke-width:1.6" d="M112 9 C120 18 130 30 138 44 M106 29 C118 34 128 42 140 54 M112 42 C122 46 130 52 140 62"/>
    </g></g>`;
  return `${svgOpen("unicorn", [-60, -30, 300, 170])}
    <g opacity="0.85">${trail}</g>
    ${sparkle(-20, 50, 0.6, "#fff59d", 0)}${sparkle(20, 92, 0.45, "#f8bbd0", -0.3)}${sparkle(-46, 82, 0.5, "#b3e5fc", -0.55)}
    ${sparkle(50, 40, 0.4, "#ffffff", -0.2)}
    ${wing("#e9e1f7", "#c5b3e6", "far")}
    ${leg("#ece6f7", 108, 0.5)}${leg("#ece6f7", 166, 0.08)}
    <g class="utail">
      <path fill="#f48fb1" d="M96 70 C78 62 66 74 50 64 C60 78 76 82 94 80 Z"/>
      <path fill="#ce93d8" d="M96 74 C80 72 70 86 54 82 C66 92 82 90 96 82 Z"/>
      <path fill="#81d4fa" d="M96 78 C84 82 78 96 64 96 C76 102 90 96 98 84 Z"/>
    </g>
    <path fill="#fdfcff" d="M92 78 C92 62 110 54 136 54 C160 54 176 60 180 74 C184 90 170 100 140 100 C112 100 92 94 92 78 Z"/>
    <path fill="#fdfcff" d="M166 66 C170 52 178 40 188 32 L204 44 C196 52 190 62 186 78 Z"/>
    <path fill="#fdfcff" d="M186 30 C194 22 208 22 216 28 C224 32 230 38 228 44 C224 50 214 50 206 48 C200 48 192 44 188 40 Z"/>
    <path fill="#fdfcff" d="M193 27 L190 14 L199 23 Z"/>
    <path fill="#ffd54f" d="M201 23 L214 -4 L208 25 Z"/>
    <path class="ln" style="stroke:#f9a825;stroke-width:1.2" d="M203 19 L209 20 M205 13 L211 14 M208 6 L212 7"/>
    <g class="umane">
      <path fill="#f48fb1" d="M190 22 C178 24 168 38 160 56 C170 50 178 46 187 40 Z"/>
      <path fill="#ce93d8" d="M186 34 C174 40 168 54 164 70 C174 62 180 54 188 48 Z"/>
      <path fill="#81d4fa" d="M184 46 C176 54 172 66 170 78 C178 70 184 62 188 56 Z"/>
    </g>
    <ellipse class="ns" fill="#3b2a54" cx="206" cy="35" rx="3.4" ry="4.2"/>
    <circle class="ns" fill="#ffffff" cx="207" cy="33.5" r="1.3"/>
    <path class="ln" style="stroke:#3b2a54;stroke-width:1.2" d="M203 31 L200 28 M205 30.5 L203.5 27"/>
    <circle class="ns" fill="#f8bbd0" cx="213" cy="42" r="3.2"/>
    <circle class="ns" fill="#c7b8e0" cx="224" cy="40" r="1.3"/>
    ${leg("#fdfcff", 112, 0)}${leg("#fdfcff", 170, 0.58)}
    ${wing("#ffffff", "#f8bbd0", "near")}
  </svg>`;
}

const UNICORN_CSS = `
.uwing { transform-box: fill-box; transform-origin: 85% 100%; animation: uflap var(--cycle) ease-in-out infinite; }
.uwing.far { animation-delay: calc(var(--cycle) * -0.1); }
.umane, .utail { transform-box: fill-box; transform-origin: 100% 0; animation: flutter calc(var(--cycle) * 0.9) ease-in-out infinite; }
.utail { transform-origin: 100% 30%; }
@keyframes uflap { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(-0.45) skewX(-6deg); } }
@keyframes flutter { 0%, 100% { transform: skewY(0deg) scaleX(1); } 50% { transform: skewY(-7deg) scaleX(1.07); } }
`;

/* ---- Weather ------------------------------------------------------------ */

function sunSvg() {
  const rays = Array.from({ length: 12 }, (_, i) =>
    `<path fill="#ffb300" transform="rotate(${i * 30})" d="M-7 -41 L0 ${i % 2 ? -56 : -64} L7 -41 Z"/>`).join("");
  return `${svgOpen("sun", [-70, -70, 140, 140])}
    <g class="spin-slow">${rays}</g>
    <circle fill="#ffd54f" r="40"/>
    <circle class="ns" fill="#fff3c4" opacity="0.6" cx="-14" cy="-16" r="12"/>
    <path fill="#263238" d="M-31 -11 L-4 -11 L-6 1 C-8 8 -25 8 -28 1 Z M4 -11 L31 -11 L28 1 C25 8 8 8 6 1 Z"/>
    <path class="ln" style="stroke:#263238;stroke-width:3" d="M-5 -9 L5 -9"/>
    <path class="ln" style="stroke:#90caf9;stroke-width:1.6" d="M-25 -7 L-19 -7 M10 -7 L16 -7"/>
    <circle class="ns" fill="#ff8a65" opacity="0.55" cx="-25" cy="13" r="6"/><circle class="ns" fill="#ff8a65" opacity="0.55" cx="25" cy="13" r="6"/>
    <path class="ln" style="stroke:#8d4b00;stroke-width:3" d="M-15 16 C-8 25 8 25 15 16"/>
  </svg>`;
}

function cloudSvg(kind) {
  const look = {
    fluffy: { fill: "#ffffff", face: "#5d6d7e" },
    rain: { fill: "#c3ced8", face: "#3f4d5a" },
    storm: { fill: "#7d8b99", face: "#263238" },
  }[kind];
  const face = {
    fluffy: `<path class="ln" style="stroke:${look.face};stroke-width:2.6" d="M58 58 C62 52 68 52 72 58 M88 58 C92 52 98 52 102 58 M72 66 C77 72 83 72 88 66"/>
      <circle class="ns" fill="#f8bbd0" cx="56" cy="66" r="5"/><circle class="ns" fill="#f8bbd0" cx="104" cy="66" r="5"/>`,
    rain: `<circle class="ns" fill="${look.face}" cx="66" cy="57" r="3.2"/><circle class="ns" fill="${look.face}" cx="94" cy="57" r="3.2"/>
      <path class="ln" style="stroke:${look.face};stroke-width:2.4" d="M72 70 C77 65 83 65 88 70 M60 50 L70 47 M100 50 L90 47"/>`,
    storm: `<path class="ln" style="stroke:${look.face};stroke-width:3" d="M58 48 L72 54 M102 48 L88 54 M70 70 C76 64 84 64 90 70"/>
      <circle class="ns" fill="${look.face}" cx="67" cy="58" r="3.4"/><circle class="ns" fill="${look.face}" cx="93" cy="58" r="3.4"/>`,
  }[kind];
  const drops = kind === "fluffy" ? "" : [[46, 0], [66, -0.35], [86, -0.15], [106, -0.5], [126, -0.25], [56, -0.6], [96, -0.45], [116, -0.05]]
    .map(([x, d], i) => `<g transform="translate(${x} ${84 + (i % 3) * 6})"><path class="rain ns" fill="#4fa8e8" style="animation-delay:${d}s" d="M0 0 C-3 5 -3.5 8 0 9 C3.5 8 3 5 0 0 Z"/></g>`).join("");
  const bolt = kind === "storm"
    ? `<path class="bolt" fill="#ffeb3b" style="stroke:#f9a825;stroke-width:1.5" d="M84 76 L70 104 L83 104 L74 132 L100 96 L87 96 L96 76 Z"/>` : "";
  return `${svgOpen(`cloud-${kind}`, [0, 0, 160, kind === "fluffy" ? 100 : 140])}
    ${drops}${bolt}
    <path fill="${look.fill}" d="M30 82 C10 82 6 58 24 52 C22 32 46 24 58 36 C64 16 96 14 104 34 C116 24 140 30 138 50 C156 52 156 82 134 82 Z"/>
    ${face}
  </svg>`;
}

function owlSvg() {
  const stars = [[16, 4, 0], [140, -6, -0.4], [150, 70, -0.2]].map(([x, y, d]) => sparkle(x, y, 0.5, "#fff9c4", d)).join("");
  return `${svgOpen("owl", [0, -20, 160, 140])}
    <path class="ns" fill="#fff3b0" opacity="0.9" d="M118 -14 A20 20 0 1 0 136 16 A16 16 0 1 1 118 -14 Z"/>
    ${stars}
    <g class="owing-l"><path fill="#7b5e57" d="M62 58 C40 40 18 36 4 44 C14 50 16 58 12 66 C24 62 30 68 30 76 C40 70 50 72 56 80 Z"/>
      <path class="ln" style="stroke:#5d4037;stroke-width:1.4" d="M14 50 C26 54 40 60 54 70 M22 64 C32 66 42 70 50 76"/></g>
    <g class="owing-r"><path fill="#7b5e57" d="M98 58 C120 40 142 36 156 44 C146 50 144 58 148 66 C136 62 130 68 130 76 C120 70 110 72 104 80 Z"/>
      <path class="ln" style="stroke:#5d4037;stroke-width:1.4" d="M146 50 C134 54 120 60 106 70 M138 64 C128 66 118 70 110 76"/></g>
    <path fill="#8d6e63" d="M80 30 C104 30 112 56 108 80 C104 100 92 108 80 108 C68 108 56 100 52 80 C48 56 56 30 80 30 Z"/>
    <path class="ns" fill="#d7ccc8" d="M80 62 C96 62 100 80 96 94 C92 102 86 104 80 104 C74 104 68 102 64 94 C60 80 64 62 80 62 Z"/>
    <path class="ln" style="stroke:#a1887f;stroke-width:1.3" d="M72 76 L76 80 L80 76 L84 80 L88 76 M70 88 L74 92 L78 88 L82 92 L86 88 L90 92"/>
    <path fill="#8d6e63" d="M60 38 L55 18 L70 31 Z M100 38 L105 18 L90 31 Z"/>
    <circle fill="#ffffff" cx="68" cy="52" r="12"/><circle fill="#ffffff" cx="92" cy="52" r="12"/>
    <circle class="ns" fill="#ffb300" cx="69" cy="53" r="7.5"/><circle class="ns" fill="#ffb300" cx="93" cy="53" r="7.5"/>
    <circle class="ns" fill="#1b1b1b" cx="70" cy="53" r="4.2"/><circle class="ns" fill="#1b1b1b" cx="94" cy="53" r="4.2"/>
    <circle class="ns" fill="#ffffff" cx="71.5" cy="51" r="1.5"/><circle class="ns" fill="#ffffff" cx="95.5" cy="51" r="1.5"/>
    <path fill="#ff9800" d="M76 61 L84 61 L80 71 Z"/>
    <path class="ln" style="stroke:#ff9800;stroke-width:2.2" d="M72 108 L70 114 M74 108 L74 114 M86 108 L86 114 M88 108 L90 114"/>
  </svg>`;
}

function kiteSvg() {
  const bows = [[128, 116], [110, 132], [90, 146], [70, 158]]
    .map(([x, y], i) => `<path fill="${["#e53935", "#fdd835", "#1e88e5", "#43a047"][i]}" d="M${x - 8} ${y - 5} L${x} ${y} L${x - 8} ${y + 5} Z M${x + 8} ${y - 5} L${x} ${y} L${x + 8} ${y + 5} Z"/>`).join("");
  return `${svgOpen("kite", [-30, 0, 230, 190])}
    <path class="ln" style="stroke:#9e9e9e;stroke-width:1.2" d="M132 60 C90 110 30 150 -40 210"/>
    <g class="kitetail"><path class="ln" style="stroke:#795548;stroke-width:1.6" d="M140 104 C134 116 126 120 118 126 C108 134 100 140 90 146 C80 152 72 156 60 164"/>${bows}</g>
    <path fill="#e53935" d="M140 10 L140 50 L104 50 Z"/>
    <path fill="#fdd835" d="M140 10 L176 50 L140 50 Z"/>
    <path fill="#1e88e5" d="M104 50 L140 50 L140 104 Z"/>
    <path fill="#43a047" d="M140 50 L176 50 L140 104 Z"/>
    <path class="ln" style="stroke:#5d4037;stroke-width:2" d="M140 10 L140 104 M104 50 L176 50"/>
    <circle class="ns" fill="#212121" cx="131" cy="40" r="2.6"/><circle class="ns" fill="#212121" cx="149" cy="40" r="2.6"/>
    <path class="ln" style="stroke:#212121;stroke-width:2" d="M133 60 C137 64 143 64 147 60"/>
  </svg>`;
}

function duckSvg() {
  const drops = [[6, 34, 0], [114, 40, -0.3], [16, 70, -0.5], [104, 76, -0.15], [0, 100, -0.4], [118, 106, -0.6]]
    .map(([x, y, d]) => `<g transform="translate(${x} ${y})"><path class="rain ns" fill="#4fa8e8" style="animation-delay:${d}s" d="M0 0 C-3 5 -3.5 8 0 9 C3.5 8 3 5 0 0 Z"/></g>`).join("");
  const boot = (x, offset) => `<g class="leg swing-small" style="${delayed(offset)}">
      <path fill="#e53935" d="M${x} 110 L${x + 10} 110 L${x + 10} 124 L${x + 18} 124 C${x + 21} 124 ${x + 21} 132 ${x + 17} 132 L${x} 132 Z"/></g>`;
  return `${svgOpen("duck", [0, -30, 120, 166])}
    ${drops}
    ${boot(44, 0.5)}
    <path fill="#ffd54f" d="M28 92 C24 74 40 64 60 66 C78 68 90 78 88 94 C86 108 70 116 56 116 C40 116 30 106 28 92 Z"/>
    <path fill="#ffd54f" d="M30 84 L18 76 L26 92 Z"/>
    ${boot(58, 0)}
    <circle fill="#ffd54f" cx="76" cy="54" r="15"/>
    <path fill="#ff9800" d="M88 52 L103 57 L88 62 Z"/>
    <circle class="ns" fill="#1b1b1b" cx="80" cy="49" r="2.6"/><circle class="ns" fill="#ffffff" cx="81" cy="48" r="0.9"/>
    <circle class="ns" fill="#ffab91" opacity="0.8" cx="76" cy="59" r="3.5"/>
    <path class="ln" style="stroke:#6d4c41;stroke-width:3" d="M60 -8 L62 66 C62 74 70 74 70 67"/>
    <path fill="#ef5350" d="M14 18 C20 -16 104 -16 110 18 C102 12 94 12 88 18 C82 12 72 12 62 18 C52 12 42 12 36 18 C30 12 22 12 14 18 Z"/>
    <path class="ns" fill="#ffffff" opacity="0.85" d="M36 18 C40 2 50 -8 61 -12 C55 -2 54 8 62 18 C52 12 42 12 36 18 Z M88 18 C84 2 74 -8 63 -12 C69 -2 70 8 62 18 C72 12 82 12 88 18 Z"/>
    <path fill="#ffca28" d="M44 86 C52 80 66 82 68 92 C60 98 48 98 44 86 Z"/>
  </svg>`;
}

function snowmanSvg() {
  const flakes = [[8, 20, 0], [92, 6, -0.3], [96, 70, -0.6], [4, 90, -0.45]].map(([x, y, d]) => sparkle(x, y, 0.45, "#bbdefb", d)).join("");
  return `${svgOpen("snowman", [0, -24, 100, 156])}
    ${flakes}
    <path class="ln" style="stroke:#6d4c41;stroke-width:3" d="M34 62 L12 48 M18 52 L12 42 M68 62 L88 46 M83 50 L90 40"/>
    <circle fill="#ffffff" cx="50" cy="104" r="26"/>
    <circle fill="#ffffff" cx="50" cy="64" r="19"/>
    <circle fill="#ffffff" cx="50" cy="32" r="15"/>
    <circle class="ns" fill="#37474f" cx="50" cy="94" r="2.6"/><circle class="ns" fill="#37474f" cx="50" cy="106" r="2.6"/>
    <circle class="ns" fill="#37474f" cx="50" cy="62" r="2.4"/><circle class="ns" fill="#37474f" cx="50" cy="72" r="2.4"/>
    <circle class="ns" fill="#37474f" cx="45" cy="28" r="2.2"/><circle class="ns" fill="#37474f" cx="56" cy="28" r="2.2"/>
    <path fill="#ff8f00" d="M52 33 L70 36 L52 39 Z"/>
    <path class="ln" style="stroke:#37474f;stroke-width:1.8" d="M44 40 C48 43 54 43 58 40"/>
    <path fill="#e53935" d="M34 46 C42 50 58 50 66 46 L66 53 C58 57 42 57 34 53 Z"/>
    <g class="scarf"><path fill="#e53935" d="M58 50 L63 72 L70 70 L64 50 Z"/></g>
    <rect fill="#263238" x="33" y="14" width="34" height="5" rx="2"/>
    <rect fill="#263238" x="39" y="-6" width="22" height="21" rx="2"/>
    <rect class="ns" fill="#e53935" x="39" y="9" width="22" height="4"/>
  </svg>`;
}

function penguinSvg(ctx = {}) {
  const say = ctx.temperature ? `Brrr! ${ctx.temperature}` : "Brrr!";
  return `${svgOpen("penguin", [0, -44, 100, 150])}
    <g class="wobble">
      <path fill="#ff9800" d="M34 98 C30 104 40 106 48 102 Z M66 98 C70 104 60 106 52 102 Z"/>
      <g class="flip-l"><path fill="#263238" d="M24 54 C12 62 10 76 14 82 C20 76 24 68 28 62 Z"/></g>
      <g class="flip-r"><path fill="#263238" d="M76 54 C88 62 90 76 86 82 C80 76 76 68 72 62 Z"/></g>
      <path fill="#263238" d="M50 20 C72 20 80 50 78 76 C76 96 64 100 50 100 C36 100 24 96 22 76 C20 50 28 20 50 20 Z"/>
      <path class="ns" fill="#ffffff" d="M50 36 C64 38 68 58 66 78 C64 92 58 96 50 96 C42 96 36 92 34 78 C32 58 36 38 50 36 Z"/>
      <circle class="ns" fill="#ffffff" cx="43" cy="42" r="5"/><circle class="ns" fill="#ffffff" cx="57" cy="42" r="5"/>
      <circle class="ns" fill="#1b1b1b" cx="44" cy="42" r="2.6"/><circle class="ns" fill="#1b1b1b" cx="58" cy="42" r="2.6"/>
      <path fill="#ff9800" d="M45 50 L55 50 L50 58 Z"/>
      <circle class="ns" fill="#f8bbd0" cx="37" cy="52" r="3.5"/><circle class="ns" fill="#f8bbd0" cx="63" cy="52" r="3.5"/>
      <path fill="#29b6f6" d="M28 62 C40 68 60 68 72 62 L72 68 C60 74 40 74 28 68 Z"/>
      <path fill="#e53935" d="M30 30 C30 8 70 8 70 30 Z"/>
      <rect fill="#ffffff" x="28" y="26" width="44" height="7" rx="3.5"/>
      <circle fill="#ffffff" cx="50" cy="8" r="5"/>
    </g>
    ${speechFor(50, -44, say, "#0277bd")}
  </svg>`;
}

function icecreamSvg(ctx = {}) {
  const say = ctx.temperature ? `Phew, ${ctx.temperature}!` : "Phew, it's hot!";
  const leg = (x, offset) => `<g class="leg swing" style="${delayed(offset)}">
      <path class="ln" style="stroke:#5d4037;stroke-width:3" d="M${x} 112 L${x} 130"/>
      <path fill="#42a5f5" d="M${x - 3} 128 L${x + 9} 128 C${x + 13} 128 ${x + 13} 135 ${x + 9} 135 L${x - 3} 135 Z"/></g>`;
  return `${svgOpen("icecream", [0, -44, 100, 182])}
    ${leg(40, 0.5)}${leg(52, 0)}
    <path fill="#d7a35e" d="M24 62 L72 62 L48 118 Z"/>
    <path class="ln" style="stroke:#a8743a;stroke-width:1.3" d="M30 70 L60 104 M40 64 L66 92 M54 64 L70 78 M66 70 L36 104 M56 64 L30 92 M42 64 L27 78"/>
    <path fill="#f48fb1" d="M18 62 C14 44 30 34 48 36 C64 34 80 44 76 62 C68 58 62 66 56 60 C50 66 44 58 38 64 C32 58 24 66 18 62 Z"/>
    <path fill="#f48fb1" d="M28 62 C28 72 34 72 34 64 Z M60 62 C60 76 67 76 67 63 Z"/>
    <path class="ns drip" fill="#f48fb1" d="M64 78 C61 82 62 85 64 85 C66 85 67 82 64 78 Z"/>
    <path fill="#a5d6a7" d="M26 42 C24 24 36 14 48 14 C60 14 72 24 68 42 Z"/>
    <circle class="ns" fill="#5d4037" cx="38" cy="26" r="2"/><circle class="ns" fill="#5d4037" cx="54" cy="22" r="2"/><circle class="ns" fill="#5d4037" cx="60" cy="32" r="2"/>
    <circle fill="#e53935" cx="48" cy="10" r="5.5"/>
    <path class="ln" style="stroke:#558b2f;stroke-width:1.6" d="M48 5 C50 -1 54 -3 58 -2"/>
    <circle class="ns" fill="#1b1b1b" cx="40" cy="47" r="2.6"/><circle class="ns" fill="#1b1b1b" cx="56" cy="47" r="2.6"/>
    <path fill="#c2185b" d="M42 53 C44 59 52 59 54 53 Z"/>
    <path class="ns drip" style="animation-delay:-0.4s" fill="#81d4fa" d="M30 40 C27 45 28 48 30 48 C32 48 33 45 30 40 Z"/>
    ${speechFor(50, -44, say, "#e65100")}
  </svg>`;
}

const WEATHER_CSS = `
.spin-slow { transform-box: fill-box; transform-origin: center; animation: wspin 9s linear infinite; }
.rain { animation: rain 0.75s linear infinite; }
.bolt { animation: bolt 1.6s steps(1, end) infinite; }
.owing-l { transform-box: fill-box; transform-origin: 100% 30%; animation: owl-l var(--cycle) ease-in-out infinite; }
.owing-r { transform-box: fill-box; transform-origin: 0% 30%; animation: owl-r var(--cycle) ease-in-out infinite; }
.kitetail { transform-box: fill-box; transform-origin: 100% 0; animation: tailwave 0.8s ease-in-out infinite; }
.scarf { transform-box: fill-box; transform-origin: 50% 0; animation: swing-small 0.6s ease-in-out infinite; }
.wobble { transform-box: fill-box; transform-origin: 50% 100%; animation: swing-tiny var(--cycle) ease-in-out infinite; }
.flip-l { transform-box: fill-box; transform-origin: 100% 0; animation: swing-small calc(var(--cycle) / 2) ease-in-out infinite; }
.flip-r { transform-box: fill-box; transform-origin: 0 0; animation: swing-small calc(var(--cycle) / 2) ease-in-out infinite reverse; }
.drip { animation: drip 1s ease-in infinite; }
@keyframes wspin { to { transform: rotate(360deg); } }
@keyframes rain { 0% { transform: translateY(0); opacity: 0; } 15% { opacity: 1; } 100% { transform: translateY(34px); opacity: 0; } }
@keyframes bolt { 0%, 38% { opacity: 0; } 40%, 46% { opacity: 1; } 48%, 64% { opacity: 0; } 66%, 70% { opacity: 1; } 72%, 100% { opacity: 0; } }
@keyframes owl-l { 0%, 100% { transform: rotate(18deg); } 50% { transform: rotate(-26deg); } }
@keyframes owl-r { 0%, 100% { transform: rotate(-18deg); } 50% { transform: rotate(26deg); } }
@keyframes tailwave { 0%, 100% { transform: skewX(0deg) rotate(0deg); } 50% { transform: skewX(8deg) rotate(4deg); } }
@keyframes drip { 0% { opacity: 0; transform: translateY(-2px); } 30% { opacity: 1; } 100% { opacity: 0; transform: translateY(14px); } }
`;

/* ---- New Year's Eve ----------------------------------------------------- */

function fireworksSvg(ctx = {}) {
  const dur = ctx.duration || DEFAULT_DURATION_S;
  const rise = Math.min(0.6, dur * 0.12);
  const pop = Math.min(1.7, dur * 0.34);
  const shots = [
    [70, 70, ["#ff5252", "#ffd740"], 0.04],
    [205, 52, ["#40c4ff", "#ffffff"], 0.2],
    [140, 112, ["#69f0ae", "#e040fb"], 0.36],
    [245, 128, ["#ffab40", "#ff4081"], 0.5],
  ];
  return `${svgOpen("fireworks", [0, 0, 300, 260])}
    ${shots.map(([x, y, [a, b], at]) => {
      const t = (at * dur).toFixed(2);
      const rays = Array.from({ length: 12 }, (_, i) => {
        const angle = (i * Math.PI) / 6;
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        const col = i % 2 ? a : b;
        return `<path class="ln" style="stroke:${col};stroke-width:3" d="M${(c * 10).toFixed(1)} ${(s * 10).toFixed(1)} L${(c * 34).toFixed(1)} ${(s * 34).toFixed(1)}"/>` +
          `<circle class="ns" fill="${col}" cx="${(c * 42).toFixed(1)}" cy="${(s * 42).toFixed(1)}" r="2.6"/>`;
      }).join("");
      return `<circle class="rocket ns" fill="#fff59d" cx="${x}" cy="${y}" r="3"
          style="--rise:${260 - y}px;animation-duration:${rise}s;animation-delay:${t}s"/>
        <g transform="translate(${x} ${y})"><g class="burst" style="animation-duration:${pop}s;animation-delay:${(+t + rise).toFixed(2)}s">
          ${rays}<circle class="ns" fill="#ffffff" r="4"/></g></g>`;
    }).join("")}
  </svg>`;
}

function bannerPlaneSvg(ctx = {}) {
  const text = ctx.banner || "Happy New Year!";
  const size = Math.min(24, Math.round(560 / Math.max(10, text.length)));
  return `${svgOpen("bannerplane", [0, 0, 460, 110])}
    <path class="ln" style="stroke:#8d6e63;stroke-width:1.5" d="M318 46 L352 56 M318 70 L352 58"/>
    <g class="banner">
      <path fill="#fffde7" style="stroke:#c62828;stroke-width:2" d="M18 32 C80 26 140 38 200 32 C250 27 290 34 318 32 L318 84 C290 86 250 79 200 84 C140 90 80 78 18 84 Z"/>
      <g class="say"><text x="168" y="${64 + size * 0.1}" text-anchor="middle" font-size="${size}" font-weight="800" fill="#c62828">${esc(text)}</text></g>
    </g>
    <path fill="#e53935" d="M352 56 C360 42 420 40 440 48 C452 52 452 62 440 64 C420 72 362 70 352 60 Z"/>
    <path fill="#e53935" d="M354 54 L342 30 L358 30 L370 48 Z"/>
    <path fill="#ffffff" d="M376 60 L408 60 L398 90 L384 90 Z"/>
    <path fill="#81d4fa" d="M404 44 C410 36 424 38 428 46 Z"/>
    <path class="ns" fill="#ffffff" d="M372 52 L436 52 L436 56 L372 56 Z"/>
    <circle fill="#424242" cx="447" cy="56" r="3.5"/>
    <g class="prop"><rect fill="#616161" x="445" y="38" width="4" height="36" rx="2"/></g>
  </svg>`;
}

// A party hat for the celebrating dragon, in head coordinates.
const PARTY_HAT = `
    <g transform="rotate(-14 256 68)">
      <path fill="#ab47bc" d="M242 70 L257 24 L272 70 Z"/>
      <path class="ns" fill="#ffeb3b" d="M248 52 L266 52 L268 58 L246 58 Z M253 36 L261 36 L263 42 L251 42 Z"/>
      <circle fill="#ff4081" cx="257" cy="23" r="5.5"/>
    </g>`;

/* ---- Lunar New Year ----------------------------------------------------- */

function lionDanceSvg() {
  const leg = (x, offset) => `<g class="leg swing-small" style="${delayed(offset)}">
      <path fill="#fdd835" d="M${x} 92 L${x + 11} 92 L${x + 11} 124 L${x} 124 Z"/>
      <path class="ns" fill="#e53935" d="M${x} 104 L${x + 11} 104 L${x + 11} 108 L${x} 108 Z"/>
      <path fill="#212121" d="M${x - 2} 123 L${x + 13} 123 C${x + 18} 123 ${x + 18} 131 ${x + 13} 131 L${x - 2} 131 Z"/></g>`;
  const poms = Array.from({ length: 11 }, (_, i) => {
    const a = (-150 + i * 25) * (Math.PI / 180);
    return `<circle fill="#ffffff" cx="${(168 + Math.cos(a) * 42).toFixed(1)}" cy="${(52 + Math.sin(a) * 42).toFixed(1)}" r="7"/>`;
  }).join("");
  return `${svgOpen("liondance", [0, -50, 216, 186])}
    ${leg(52, 0.5)}${leg(136, 0)}
    <path fill="#ffffff" d="M34 50 C18 40 8 50 12 62 C2 66 6 80 18 78 C22 88 36 84 36 74 Z"/>
    <path fill="#d32f2f" d="M30 46 C50 30 110 26 150 34 L156 98 C120 102 70 102 36 98 C26 84 24 60 30 46 Z"/>
    <path class="ln" style="stroke:#ffca28;stroke-width:2.2" d="M48 52 q8 -8 16 0 q8 -8 16 0 q8 -8 16 0 q8 -8 16 0 q8 -8 16 0 M40 68 q8 -8 16 0 q8 -8 16 0 q8 -8 16 0 q8 -8 16 0 q8 -8 16 0 q8 -8 16 0 M42 84 q8 -8 16 0 q8 -8 16 0 q8 -8 16 0 q8 -8 16 0 q8 -8 16 0 q8 -8 16 0"/>
    <path fill="#ffffff" d="M36 96 q5 9 10 0 q5 9 10 0 q5 9 10 0 q5 9 10 0 q5 9 10 0 q5 9 10 0 q5 9 10 0 q5 9 10 0 q5 9 10 0 q5 9 10 0 q5 9 10 0 q5 9 10 0 L156 100 L36 100 Z"/>
    ${leg(66, 0)}${leg(150, 0.5)}
    <g class="lionhead">
      <circle fill="#fff59d" cx="168" cy="52" r="42"/>
      ${poms}
      <path fill="#e53935" d="M134 30 C140 6 196 4 204 30 C210 48 206 74 194 82 L140 82 C130 70 128 46 134 30 Z"/>
      <path fill="#ffca28" d="M164 12 L170 -6 L176 12 Z"/>
      <circle fill="#b3e5fc" style="stroke:#ffca28;stroke-width:2.5" cx="170" cy="22" r="7"/>
      <path class="ln" style="stroke:#ffffff;stroke-width:4" d="M144 30 C150 24 160 24 166 30 M174 30 C180 24 190 24 196 30"/>
      <ellipse fill="#ffffff" cx="156" cy="42" rx="10" ry="9"/><ellipse fill="#ffffff" cx="184" cy="42" rx="10" ry="9"/>
      <circle class="ns" fill="#1b1b1b" cx="159" cy="43" r="5"/><circle class="ns" fill="#1b1b1b" cx="187" cy="43" r="5"/>
      <circle class="ns" fill="#ffffff" cx="161" cy="41" r="1.6"/><circle class="ns" fill="#ffffff" cx="189" cy="41" r="1.6"/>
      <circle fill="#ffca28" cx="196" cy="58" r="7"/>
      <g class="jaw2">
        <path fill="#e53935" d="M140 72 L206 64 C208 82 198 94 172 94 C154 94 144 86 140 72 Z"/>
        <path class="ns" fill="#ffffff" d="M146 74 L152 80 L158 73 L164 79 L170 72 L176 78 L182 71 L188 77 L194 70 L200 76 L204 68 Z"/>
        <path fill="#ffffff" d="M150 92 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 12 0 Z"/>
      </g>
    </g>
    ${speechFor(120, -50, "Happy Lunar New Year!", "#c62828")}
  </svg>`;
}

function paradeDragonSvg() {
  const segment = (x, i) => `<g transform="translate(${x} 70)"><g class="seg" style="animation-delay:${(-i * 0.11).toFixed(2)}s">
      <path fill="#43a047" d="M-10 -17 L0 -34 L10 -17 Z"/>
      <ellipse fill="#e53935" rx="22" ry="20"/>
      <path class="ln" style="stroke:#ffca28;stroke-width:1.8" d="M-14 -6 q7 -7 14 0 q7 -7 14 0 M-10 4 q5 -6 10 0 q5 -6 10 0"/>
      <path class="ns" fill="#ffca28" d="M-20 7 C-12 18 12 18 20 7 C12 13 -12 13 -20 7 Z"/>
      <path fill="#ffffff" d="M-14 17 q3.5 8 7 0 q3.5 8 7 0 q3.5 8 7 0 q3.5 8 7 0 Z"/>
    </g></g>`;
  return `${svgOpen("paradedragon", [-10, -40, 460, 170])}
    <g transform="translate(14 70)"><g class="seg" style="animation-delay:0.11s">
      <path fill="#43a047" d="M6 0 C-10 -24 -26 -22 -34 -30 C-30 -14 -24 -6 -30 4 C-20 2 -12 8 -14 18 C-4 10 4 8 8 6 Z"/>
      <path fill="#ffca28" d="M4 0 C-6 -10 -14 -10 -20 -14 C-16 -4 -14 2 -18 8 C-8 6 0 6 6 4 Z"/>
    </g></g>
    ${Array.from({ length: 10 }, (_, i) => segment(34 + i * 32, i)).join("")}
    <g transform="translate(0 0)"><g class="seg" style="animation-delay:-1.1s">
      <path class="ln" style="stroke:#ffca28;stroke-width:3" d="M352 34 C346 18 338 8 326 4 M344 20 L332 22 M362 30 C362 14 356 2 346 -6 M358 14 L366 4"/>
      <path fill="#43a047" d="M336 46 L318 30 L340 38 L330 18 L350 34 L350 14 L362 32 Z"/>
      <path fill="#e53935" d="M330 50 C336 28 372 22 396 34 C414 42 424 56 420 70 L398 74 C404 82 400 92 388 92 L348 90 C334 84 326 66 330 50 Z"/>
      <path class="ns" fill="#ffca28" d="M396 36 C412 44 420 56 418 66 L400 68 C404 58 402 48 396 36 Z"/>
      <path fill="#ffffff" d="M350 90 q5 10 10 0 q5 10 10 0 q5 10 10 0 q5 10 10 0 L388 92 Z"/>
      <path fill="#b71c1c" d="M398 74 L424 70 C424 80 414 88 398 86 Z"/>
      <path class="ns" fill="#ffffff" d="M400 74 L404 79 L408 73 L412 78 L416 72 L420 76 L422 71 Z"/>
      <ellipse fill="#ffffff" cx="374" cy="48" rx="10" ry="9"/>
      <circle class="ns" fill="#1b1b1b" cx="377" cy="49" r="5"/><circle class="ns" fill="#ffffff" cx="379" cy="47" r="1.6"/>
      <path fill="#43a047" d="M360 38 C368 30 380 30 388 36 C380 36 370 38 362 44 Z"/>
      <circle class="ns" fill="#1b1b1b" cx="414" cy="52" r="2.2"/>
      <path class="ln whisker" style="stroke:#ffca28;stroke-width:2" d="M416 58 C428 54 438 44 450 46 M412 64 C426 70 436 80 450 76"/>
    </g></g>
  </svg>`;
}

function lantern(x, y, s, delay) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="swing-lantern" style="animation-delay:${delay}s">
    <path class="ln" style="stroke:#8d6e63;stroke-width:1.5" d="M0 -46 L0 -24"/>
    <rect fill="#ffca28" x="-12" y="-26" width="24" height="6" rx="2"/>
    <ellipse fill="#e53935" rx="30" ry="22"/>
    <ellipse class="ns" fill="#ff8a65" opacity="0.45" rx="17" ry="13"/>
    <path class="ln" style="stroke:#b71c1c;stroke-width:1.5" d="M0 -22 L0 22 M-14 -19 C-21 -8 -21 8 -14 19 M14 -19 C21 -8 21 8 14 19"/>
    <circle class="ns" fill="#ffca28" r="7"/><path class="ns" fill="#e53935" d="M0 -4 L4 0 L0 4 L-4 0 Z"/>
    <rect fill="#ffca28" x="-12" y="20" width="24" height="6" rx="2"/>
    <path class="ln" style="stroke:#ffca28;stroke-width:2" d="M-5 26 L-6 46 M0 26 L0 48 M5 26 L6 46"/>
  </g></g>`;
}

function lanternsSvg() {
  return `${svgOpen("lanterns", [0, 0, 240, 180])}
    ${lantern(50, 62, 1, 0)}${lantern(130, 92, 0.85, -0.6)}${lantern(204, 56, 0.72, -1.1)}
  </svg>`;
}

/* ---- Valentine's Day ---------------------------------------------------- */

const HEART = "M0 -6 C-4 -16 -20 -16 -20 -2 C-20 10 -6 18 0 26 C6 18 20 10 20 -2 C20 -16 4 -16 0 -6 Z";

function cupidSvg() {
  const wing = (cls, fill, tip) => `<g class="cwing3 ${cls}">
      <path fill="${fill}" d="M84 52 C76 30 62 18 44 14 C50 24 46 28 40 30 C48 34 48 40 44 44 C52 46 54 52 52 58 C62 58 70 60 76 66 Z"/>
      <path class="ln" style="stroke:${tip};stroke-width:1.4" d="M46 16 C56 24 66 36 74 50 M42 30 C54 36 64 44 72 56 M46 44 C56 48 64 54 72 62"/></g>`;
  return `${svgOpen("cupid", [0, -10, 214, 150])}
    ${wing("far", "#ede7f6", "#d1c4e9")}
    <path fill="#ffccbc" d="M74 86 C60 94 46 94 36 88 C42 82 54 80 66 80 Z"/>
    <path fill="#ffccbc" d="M76 92 C66 104 54 110 42 108 C46 100 56 94 68 90 Z"/>
    <ellipse fill="#ffccbc" cx="90" cy="80" rx="22" ry="18"/>
    <path fill="#ffffff" d="M70 84 C80 98 104 98 112 84 L110 92 C100 104 80 104 72 92 Z"/>
    <path class="ns" fill="#f48fb1" d="M74 70 L106 92 L102 96 L72 76 Z"/>
    <circle fill="#ffccbc" cx="112" cy="48" r="18"/>
    <g fill="#ffd54f">
      <circle cx="98" cy="36" r="7"/><circle cx="108" cy="30" r="7"/><circle cx="120" cy="31" r="7"/><circle cx="128" cy="40" r="6"/><circle cx="96" cy="47" r="6"/>
    </g>
    <circle class="ns" fill="#1b1b1b" cx="119" cy="48" r="2.4"/>
    <circle class="ns" fill="#f48fb1" cx="122" cy="56" r="4"/>
    <path class="ln" style="stroke:#8d4b3a;stroke-width:1.8" d="M114 58 C117 61 121 61 124 58"/>
    <path class="ln" style="stroke:#ffb300;stroke-width:3.5" d="M146 32 C164 46 164 74 146 88"/>
    <path class="ln" style="stroke:#9e9e9e;stroke-width:1.1" d="M146 32 L136 60 L146 88"/>
    <g class="shoot">
      <path class="ln" style="stroke:#8d6e63;stroke-width:2.2" d="M128 60 L178 60"/>
      <g transform="translate(184 60) rotate(-90) scale(0.42)"><path fill="#e91e63" d="${HEART}"/></g>
      <path class="ns" fill="#f48fb1" d="M128 60 L122 54 L126 60 L122 66 Z"/>
    </g>
    <path class="ln" style="stroke:#ffccbc;stroke-width:7" d="M104 74 C116 72 128 66 138 60"/>
    <circle fill="#ffccbc" cx="139" cy="60" r="4.5"/>
    ${wing("near", "#ffffff", "#f8bbd0")}
  </svg>`;
}

function heartsSvg() {
  const hearts = [[40, 64, 1.4, "#e91e63", 0], [102, 32, 1, "#f48fb1", -0.3], [152, 84, 1.6, "#ff4081", -0.6],
    [92, 116, 0.9, "#f06292", -0.15], [196, 40, 0.8, "#ff80ab", -0.45]];
  return `${svgOpen("hearts", [-10, -10, 236, 160])}
    ${hearts.map(([x, y, s, c, d]) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="beat" style="animation-delay:${d}s">
      <path fill="${c}" d="${HEART}"/><ellipse class="ns" fill="#ffffff" opacity="0.55" cx="-9" cy="-4" rx="4" ry="2.6" transform="rotate(-30 -9 -4)"/>
    </g></g>`).join("")}
  </svg>`;
}

function loveBird(x, y, body, wing, delay) {
  return `<g transform="translate(${x} ${y})">
    <path fill="${wing}" d="M-20 4 L-38 -4 L-35 10 Z"/>
    <ellipse fill="${body}" cx="0" cy="4" rx="22" ry="16"/>
    <circle fill="${body}" cx="16" cy="-10" r="12"/>
    <path fill="#ffb300" d="M27 -12 L37 -9 L27 -6 Z"/>
    <circle class="ns" fill="#1b1b1b" cx="19" cy="-13" r="2.2"/>
    <circle class="ns" fill="#ff8a80" cx="18" cy="-5" r="3"/>
    <g class="bwing" style="animation-delay:${delay}s"><path fill="${wing}" d="M-8 2 C-4 -20 12 -30 22 -26 C16 -16 8 -6 6 6 Z"/></g>
  </g>`;
}

function lovebirdsSvg() {
  return `${svgOpen("lovebirds", [0, 0, 226, 160])}
    <path class="ln" style="stroke:#e91e63;stroke-width:1.6" d="M104 41 C112 70 126 86 136 96 M186 31 C178 64 158 84 146 96"/>
    ${loveBird(70, 50, "#f8bbd0", "#f48fb1", 0)}${loveBird(150, 40, "#b3e5fc", "#81d4fa", -0.15)}
    <g transform="translate(141 104) scale(1.25)"><g class="beat"><path fill="#e53935" d="${HEART}"/></g></g>
  </svg>`;
}

/* ---- St Patrick's Day --------------------------------------------------- */

function leprechaunSvg() {
  const leg = (x, offset) => `<g class="leg swing" style="${delayed(offset)}">
      <path fill="#2e7d32" d="M${x} 100 L${x + 10} 100 L${x + 10} 112 L${x} 112 Z"/>
      <path fill="#ffffff" d="M${x} 112 L${x + 10} 112 L${x + 10} 128 L${x} 128 Z"/>
      <path fill="#212121" d="M${x - 2} 127 L${x + 13} 127 C${x + 19} 127 ${x + 19} 135 ${x + 13} 135 L${x - 2} 135 Z"/>
      <rect class="ns" fill="#ffca28" x="${x + 5}" y="128" width="5" height="4"/></g>`;
  return `${svgOpen("leprechaun", [0, -44, 116, 184])}
    ${leg(42, 0.5)}
    <path fill="#2e7d32" d="M30 104 C28 80 38 64 54 64 C70 64 80 80 78 104 L72 110 L54 104 L36 110 Z"/>
    <rect fill="#212121" x="31" y="88" width="46" height="6"/>
    <rect fill="#ffca28" x="49" y="87" width="9" height="8" rx="1.5"/>
    <circle class="ns" fill="#ffca28" cx="62" cy="74" r="2"/><circle class="ns" fill="#ffca28" cx="62" cy="81" r="2"/>
    ${leg(55, 0)}
    <circle fill="#f6c7a1" cx="56" cy="48" r="14"/>
    <path fill="#ef6c00" d="M41 48 C38 66 47 76 57 76 C67 76 74 66 71 48 C66 56 47 56 41 48 Z"/>
    <path class="ns" fill="#ef6c00" d="M46 56 C50 52 62 52 66 56 C60 60 52 60 46 56 Z"/>
    <circle class="ns" fill="#262626" cx="62" cy="45" r="1.9"/>
    <circle class="ns" fill="#f19a8a" opacity="0.7" cx="65" cy="51" r="3"/>
    <ellipse fill="#2e7d32" cx="56" cy="34" rx="22" ry="4.5"/>
    <path fill="#2e7d32" d="M42 34 L46 6 L68 6 L72 34 Z"/>
    <rect fill="#212121" x="44" y="24" width="27" height="6"/>
    <rect class="ns" fill="#ffca28" x="53" y="23" width="8" height="8" rx="1"/><rect class="ns" fill="#212121" x="55.5" y="25.5" width="3" height="3"/>
    <g class="carry">
      <path fill="#212121" d="M68 82 C66 94 70 104 84 106 C98 104 102 94 100 82 Z"/>
      <ellipse fill="#37474f" cx="84" cy="82" rx="17" ry="4"/>
      <circle fill="#ffca28" cx="76" cy="78" r="5"/><circle fill="#ffd54f" cx="85" cy="75" r="5"/><circle fill="#ffca28" cx="93" cy="78" r="5"/><circle fill="#ffe082" cx="84" cy="70" r="4.5"/>
      <path fill="#2e7d32" d="M54 70 C60 76 66 80 70 82 L68 88 C62 86 56 82 50 76 Z"/>
      <circle fill="#f6c7a1" cx="70" cy="85" r="4.5"/>
    </g>
    ${speechFor(58, -44, "Happy St Paddy's!", "#2e7d32")}
  </svg>`;
}

function shamrock(x, y, s, delay, color) {
  const leaf = "M0 0 C-4 -6 -16 -10 -16 -20 C-16 -28 -6 -30 0 -22 C6 -30 16 -28 16 -20 C16 -10 4 -6 0 0 Z";
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="twirl" style="animation-delay:${delay}s">
    <path class="ln" style="stroke:#2e7d32;stroke-width:3" d="M0 0 C2 10 6 18 12 24"/>
    ${[0, 120, 240].map((r) => `<path fill="${color}" transform="rotate(${r})" d="${leaf}"/>`).join("")}
  </g></g>`;
}

function shamrocksSvg() {
  return `${svgOpen("shamrocks", [0, 0, 220, 140])}
    ${shamrock(40, 60, 1.2, 0, "#43a047")}${shamrock(104, 36, 0.8, -0.7, "#66bb6a")}
    ${shamrock(150, 92, 1.4, -1.4, "#2e7d32")}${shamrock(196, 44, 0.7, -2, "#4caf50")}
  </svg>`;
}

function rainbowGoldSvg() {
  const colors = ["#ff595e", "#ff924c", "#ffca3a", "#8ac926", "#1982c4", "#6a4c93"];
  const arcs = colors.map((c, i) => {
    const r = 128 - i * 10;
    return `<path class="ln" style="stroke:${c};stroke-width:10" d="M${150 - r} 168 A${r} ${r} 0 0 1 ${150 + r} 168"/>`;
  }).join("");
  const puff = (x) => `<path fill="#ffffff" d="M${x - 34} 174 C${x - 44} 160 ${x - 30} 148 ${x - 18} 154 C${x - 14} 140 ${x + 6} 138 ${x + 10} 152 C${x + 22} 146 ${x + 36} 156 ${x + 30} 174 Z"/>`;
  return `${svgOpen("rainbowgold", [0, 20, 320, 166])}
    ${arcs}${puff(30)}
    <path fill="#212121" d="M258 150 C256 162 260 172 274 174 C288 172 292 162 290 150 Z"/>
    <ellipse fill="#37474f" cx="274" cy="150" rx="17" ry="4"/>
    <circle fill="#ffca28" cx="266" cy="146" r="5"/><circle fill="#ffd54f" cx="275" cy="143" r="5"/><circle fill="#ffca28" cx="283" cy="146" r="5"/>
    ${sparkle(262, 128, 0.5, "#fff59d", 0)}${sparkle(290, 134, 0.4, "#ffffff", -0.4)}${sparkle(276, 118, 0.35, "#fff59d", -0.2)}
  </svg>`;
}

/* ---- Día de los Muertos ------------------------------------------------- */

function calaveraSvg() {
  const bone = (d, w = 6) =>
    `<path class="ln" style="stroke:#2f3440;stroke-width:${w + 3}" d="${d}"/>` +
    `<path class="ln" style="stroke:#f5f1e6;stroke-width:${w}" d="${d}"/>`;
  const leg = (x, offset) => `<g class="leg swing" style="${delayed(offset)}">
      ${bone(`M${x} 106 L${x} 136`)}${bone(`M${x} 136 L${x} 164`)}${bone(`M${x} 165 L${x + 11} 166`, 5)}</g>`;
  const arm = (path, maraca, color, delay) => `<g class="shake" style="animation-delay:${delay}s">
      ${bone(path, 5)}
      <path class="ln" style="stroke:#6d4c41;stroke-width:3" d="${maraca[0]}"/>
      <ellipse fill="${color}" style="stroke:#2f3440;stroke-width:1.5" cx="${maraca[1]}" cy="${maraca[2]}" rx="7" ry="9"/>
      <path class="ln" style="stroke:#ffffff;stroke-width:1.5" d="M${maraca[1] - 5} ${maraca[2]} L${maraca[1] + 5} ${maraca[2]}"/></g>`;
  const flower = (x, y, c, r = 6) =>
    `<circle fill="${c}" style="stroke:#2f3440;stroke-width:1" cx="${x}" cy="${y}" r="${r}"/><circle class="ns" fill="#fff59d" cx="${x}" cy="${y}" r="${r / 3}"/>`;
  return `${svgOpen("calavera", [0, -46, 124, 232])}
    ${arm("M50 66 L36 52 L34 32", ["M34 32 L33 20", 33, 13], "#ff7043", 0)}
    ${leg(52, 0.5)}
    ${bone("M55 58 L54 64", 5)}${bone("M54 62 L56 104", 5)}
    ${bone("M55 67 C70 65 74 76 62 80", 4)}${bone("M55 75 C70 74 73 85 62 88", 4)}${bone("M55 83 C68 83 70 91 62 94", 4)}
    <path fill="#ec407a" d="M42 64 L72 98 L64 102 L38 70 Z"/>
    <path class="ns" fill="#ffeb3b" d="M46 69 L68 94 L66 96 L44 71 Z"/>
    <path fill="#f5f1e6" style="stroke:#2f3440;stroke-width:1.6" d="M45 101 C45 95 66 95 68 101 C68 109 60 113 56 113 C50 113 45 109 45 101 Z"/>
    ${leg(57, 0)}
    <path fill="#f5f1e6" style="stroke:#2f3440;stroke-width:2" d="M38 34 C38 18 50 10 60 10 C74 10 82 20 80 36 C80 42 76 46 72 48 L72 52 L52 52 L52 48 C44 46 38 42 38 34 Z"/>
    <circle class="ns" fill="#f48fb1" cx="60" cy="31" r="9"/><circle class="ns" fill="#81d4fa" cx="73" cy="32" r="7.5"/>
    <ellipse class="ns" fill="#2f3440" cx="60" cy="31" rx="5" ry="6"/><ellipse class="ns" fill="#2f3440" cx="73" cy="32" rx="3.8" ry="5.5"/>
    <path class="ns" fill="#e91e63" d="M75 42 C73 38 70 39 70 41 C70 43 73 45 74 46 C75 45 78 43 78 41 C78 39 75 38 75 42 Z" transform="rotate(180 74 42)"/>
    <path class="ln" style="stroke:#2f3440;stroke-width:1.2" d="M54 50 L76 50 M58 47 L58 53 M63 47 L63 53 M68 47 L68 53 M73 47 L73 53"/>
    <path class="ln" style="stroke:#26a69a;stroke-width:1.5" d="M44 38 C42 42 44 46 48 45 M46 22 C50 18 56 18 58 21"/>
    ${flower(44, 16, "#ff9800")}${flower(53, 9, "#e91e63", 7)}${flower(64, 7, "#ffc107")}${flower(74, 10, "#e91e63", 6.5)}${flower(81, 18, "#ff9800", 5.5)}
    <path class="ns" fill="#43a047" d="M47 8 C44 2 50 0 51 4 Z M70 2 C72 -4 77 -2 75 3 Z"/>
    ${arm("M58 66 L72 54 L74 34", ["M74 34 L75 22", 75, 15], "#26c6da", -0.15)}
    ${speechFor(62, -46, "¡Feliz Día de Muertos!", "#ad1457")}
  </svg>`;
}

function marigold(x, y, s, delay) {
  const ring = (r, n, c, size) => Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    return `<circle fill="${c}" cx="${(Math.cos(a) * r).toFixed(1)}" cy="${(Math.sin(a) * r).toFixed(1)}" r="${size}"/>`;
  }).join("");
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="twirl" style="animation-delay:${delay}s;animation-duration:7s">
    ${ring(13, 10, "#ff9800", 7)}${ring(7, 8, "#ffb300", 6)}<circle fill="#ffd54f" r="5.5"/>
  </g></g>`;
}

function marigoldsSvg() {
  const petals = [[30, 30, 0], [90, 20, -0.8], [150, 40, -1.6], [200, 24, -0.4], [60, 110, -1.2], [170, 112, -2]]
    .map(([x, y, d]) => `<g transform="translate(${x} ${y})"><ellipse class="petal" fill="#ffa726" rx="4" ry="6" style="animation-delay:${d}s"/></g>`).join("");
  return `${svgOpen("marigolds", [0, 0, 220, 150])}
    ${petals}${marigold(50, 70, 1.2, 0)}${marigold(124, 50, 0.9, -2)}${marigold(180, 92, 1.1, -4)}
  </svg>`;
}

/* ---- Diwali ------------------------------------------------------------- */

function diya(x, y, s, delay) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="bobble" style="animation-delay:${delay}s">
    <g class="flame" style="animation-delay:${delay}s">
      <path class="ns" fill="#ff9800" d="M0 -44 C9 -31 11 -22 0 -13 C-11 -22 -9 -31 0 -44 Z"/>
      <path class="ns" fill="#ffeb3b" d="M0 -37 C5 -29 6 -23 0 -16 C-6 -23 -5 -29 0 -37 Z"/>
      <ellipse class="ns" fill="#ffffff" cx="0" cy="-20" rx="2" ry="4"/>
    </g>
    <path fill="#d84315" d="M-30 -12 C-28 8 22 10 30 -6 L42 -15 C34 -15 30 -12 26 -12 Z"/>
    <path class="ns" fill="#ffca28" d="M-24 -4 C-10 2 10 2 22 -2 L21 0 C10 4 -10 4 -23 -1 Z"/>
    <circle class="ns" fill="#ffeb3b" cx="-14" cy="4" r="1.8"/><circle class="ns" fill="#ffeb3b" cx="-2" cy="6" r="1.8"/><circle class="ns" fill="#ffeb3b" cx="10" cy="5" r="1.8"/>
    <ellipse fill="#8d3a10" cx="-2" cy="-12" rx="27" ry="5"/>
  </g></g>`;
}

function diyasSvg() {
  return `${svgOpen("diyas", [0, 0, 250, 120])}
    ${sparkle(14, 30, 0.45, "#fff59d", 0)}${sparkle(236, 26, 0.4, "#ffffff", -0.5)}
    ${diya(42, 84, 1, 0)}${diya(102, 72, 0.9, -0.4)}${diya(160, 86, 1.05, -0.8)}${diya(216, 74, 0.85, -1.2)}
  </svg>`;
}

function rangoliSvg() {
  const petals = (n, d, colors, dot) => Array.from({ length: n }, (_, i) =>
    `<path fill="${colors[i % colors.length]}" transform="rotate(${(360 / n) * i})" d="${d}"/>` +
    (dot ? `<circle class="ns" fill="#ffffff" transform="rotate(${(360 / n) * i})" cx="0" cy="${dot}" r="3"/>` : "")).join("");
  return `${svgOpen("rangoli", [-110, -110, 220, 220])}
    <g class="bloom"><g class="turn">
      ${petals(12, "M0 -100 C14 -84 14 -66 0 -56 C-14 -66 -14 -84 0 -100 Z", ["#e91e63", "#ff9800"], -78)}
      <circle class="ln" style="stroke:#ffeb3b;stroke-width:4" r="54"/>
      ${petals(8, "M0 -54 C12 -42 12 -30 0 -22 C-12 -30 -12 -42 0 -54 Z", ["#8e24aa", "#29b6f6"], 0)}
      ${petals(8, "M0 -24 C6 -18 6 -12 0 -8 C-6 -12 -6 -18 0 -24 Z", ["#ffeb3b"], 0)}
      <circle fill="#43a047" r="12"/><circle class="ns" fill="#ffffff" r="5"/>
    </g></g>
  </svg>`;
}

/* ---- Eid ---------------------------------------------------------------- */

function crescentSvg() {
  return `${svgOpen("crescent", [0, -46, 170, 186])}
    ${sparkle(150, 20, 0.5, "#fff9c4", 0)}${sparkle(20, 120, 0.4, "#ffffff", -0.4)}${sparkle(140, 116, 0.35, "#fff9c4", -0.2)}
    <path fill="#ffd54f" d="M90 12 A52 52 0 1 0 90 112 A62 62 0 0 1 90 12 Z"/>
    <path fill="#ffd54f" d="M118 44 L122 54 L133 54 L124 61 L127 72 L118 65 L109 72 L112 61 L103 54 L114 54 Z"/>
    ${speechFor(84, -46, "Eid Mubarak!", "#00695c")}
  </svg>`;
}

function fanous(x, y, s, delay, [a, b, c]) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="swing-lantern" style="animation-delay:${delay}s">
    <path class="ln" style="stroke:#8d6e63;stroke-width:1.5" d="M0 -62 L0 -50"/>
    <circle class="ln" style="stroke:#c8a24a;stroke-width:2" cx="0" cy="-47" r="4"/>
    <path fill="#c8a24a" d="M-3 -38 L0 -44 L3 -38 Z"/>
    <path fill="#c8a24a" d="M-14 -24 C-14 -38 14 -38 14 -24 Z"/>
    <rect fill="#b08a2e" x="-18" y="-26" width="36" height="5"/>
    <path fill="${b}" d="M-18 -21 L-8 -21 L-8 14 L-18 10 Z"/>
    <path fill="${a}" d="M-8 -21 L8 -21 L8 14 L-8 14 Z"/>
    <path fill="${c}" d="M8 -21 L18 -21 L18 10 L8 14 Z"/>
    <ellipse class="ns lamp" fill="#fff59d" opacity="0.75" cx="0" cy="-3" rx="5" ry="9"/>
    <path class="ln" style="stroke:#c8a24a;stroke-width:2" d="M-8 -21 L-8 14 M8 -21 L8 14 M-18 -4 L18 -4"/>
    <path fill="#c8a24a" d="M-18 10 L-8 14 L8 14 L18 10 L10 24 L-10 24 Z"/>
    <path fill="#c8a24a" d="M-4 24 L0 33 L4 24 Z"/>
  </g></g>`;
}

function fanousSvg() {
  return `${svgOpen("fanous", [0, 0, 200, 170])}
    ${fanous(48, 82, 1.25, 0, ["#ef5350", "#c62828", "#e57373"])}
    ${fanous(116, 104, 1, -0.7, ["#26a69a", "#00796b", "#4db6ac"])}
    ${fanous(170, 72, 0.85, -1.3, ["#42a5f5", "#1565c0", "#90caf9"])}
  </svg>`;
}

/* ---- Birthdays ---------------------------------------------------------- */

function balloonsSvg(ctx = {}) {
  const balloons = [[50, 42, "#e53935"], [88, 24, "#fdd835"], [126, 42, "#1e88e5"], [68, 74, "#43a047"], [108, 74, "#ec407a"]];
  return `${svgOpen("balloons", [0, -46, 180, 226])}
    ${balloons.map(([x, y, c], i) => `<path class="ln" style="stroke:#9e9e9e;stroke-width:1.2" d="M${x} ${y + 26} C${x + (90 - x) * 0.3} ${y + 60} ${90 + (x - 90) * 0.2} 140 90 172"/>`).join("")}
    ${balloons.map(([x, y, c], i) => `<g class="bobble" style="animation-delay:${-i * 0.3}s">
      <ellipse fill="${c}" cx="${x}" cy="${y}" rx="20" ry="24"/>
      <path fill="${c}" d="M${x - 4} ${y + 26} L${x + 4} ${y + 26} L${x} ${y + 21} Z"/>
      <ellipse class="ns" fill="#ffffff" opacity="0.5" cx="${x - 7}" cy="${y - 9}" rx="5" ry="8" transform="rotate(-20 ${x - 7} ${y - 9})"/></g>`).join("")}
    <path fill="#ab47bc" d="M90 172 L78 166 L80 178 Z M90 172 L102 166 L100 178 Z"/>
    ${speechFor(90, -46, ctx.text || "Happy birthday!", "#c2185b")}
  </svg>`;
}

function cakeSvg(ctx = {}) {
  const leg = (x, offset) => `<g class="leg swing" style="${delayed(offset)}">
      <path class="ln" style="stroke:#6d4c41;stroke-width:3.5" d="M${x} 120 L${x} 138"/>
      <path fill="#7e57c2" d="M${x - 3} 136 L${x + 10} 136 C${x + 14} 136 ${x + 14} 143 ${x + 10} 143 L${x - 3} 143 Z"/></g>`;
  const candle = (x, c, d) => `<rect fill="${c}" x="${x}" y="30" width="7" height="22" rx="1.5"/>
    <g class="flame" style="animation-delay:${d}s"><path class="ns" fill="#ff9800" d="M${x + 3.5} 14 C${x + 9} 22 ${x + 9} 26 ${x + 3.5} 30 C${x - 2} 26 ${x - 2} 22 ${x + 3.5} 14 Z"/>
    <path class="ns" fill="#ffeb3b" d="M${x + 3.5} 19 C${x + 6} 23 ${x + 6} 26 ${x + 3.5} 28 C${x + 1} 26 ${x + 1} 23 ${x + 3.5} 19 Z"/></g>`;
  return `${svgOpen("cake", [0, -50, 130, 196])}
    ${leg(46, 0.5)}${leg(76, 0)}
    <path fill="#f8bbd0" d="M14 80 L116 80 L116 116 C116 120 112 122 108 122 L22 122 C18 122 14 120 14 116 Z"/>
    <path class="ns" fill="#ffffff" d="M14 80 L116 80 L116 88 C110 94 106 86 100 92 C94 98 90 86 84 92 C78 98 72 86 66 93 C60 99 54 86 48 92 C42 98 36 86 30 92 C24 97 20 88 14 90 Z"/>
    <path fill="#fff3e0" d="M32 52 L98 52 L98 80 L32 80 Z"/>
    <path class="ns" fill="#f48fb1" d="M32 52 L98 52 L98 58 C92 64 88 56 82 62 C76 68 70 56 64 63 C58 69 52 56 46 62 C40 67 36 58 32 60 Z"/>
    <g class="ns">
      <rect fill="#42a5f5" x="24" y="100" width="6" height="2.5" rx="1" transform="rotate(30 27 101)"/>
      <rect fill="#ffeb3b" x="98" y="104" width="6" height="2.5" rx="1" transform="rotate(-25 101 105)"/>
      <rect fill="#66bb6a" x="40" y="68" width="6" height="2.5" rx="1" transform="rotate(-20 43 69)"/>
      <rect fill="#ab47bc" x="84" y="70" width="6" height="2.5" rx="1" transform="rotate(35 87 71)"/>
    </g>
    <circle class="ns" fill="#3e2723" cx="54" cy="102" r="3"/><circle class="ns" fill="#3e2723" cx="76" cy="102" r="3"/>
    <path class="ln" style="stroke:#3e2723;stroke-width:2.2" d="M58 110 C62 115 68 115 72 110"/>
    <circle class="ns" fill="#f06292" cx="48" cy="109" r="4"/><circle class="ns" fill="#f06292" cx="82" cy="109" r="4"/>
    ${candle(42, "#42a5f5", 0)}${candle(61, "#ffeb3b", -0.15)}${candle(80, "#66bb6a", -0.3)}
    ${speechFor(65, -50, ctx.text || "Happy birthday!", "#c2185b")}
  </svg>`;
}

const CELEBRATION_CSS = `
.flame { transform-box: fill-box; transform-origin: 50% 100%; animation: flame 0.35s ease-in-out infinite alternate; }
.bobble { animation: bobble 1.6s ease-in-out infinite; }
.swing-lantern { transform-box: fill-box; transform-origin: 50% 0; animation: lantern 1.8s ease-in-out infinite; }
.twirl { transform-box: fill-box; transform-origin: center; animation: twirl 3s linear infinite; }
.beat { transform-box: fill-box; transform-origin: center; animation: beat 0.9s ease-in-out infinite; }
.seg { animation: undulate 1.1s ease-in-out infinite; }
.rocket { opacity: 0; animation-name: rocket; animation-timing-function: ease-out; animation-iteration-count: 1; }
.burst { transform-box: fill-box; transform-origin: center; opacity: 0; animation-name: burst; animation-timing-function: ease-out; animation-iteration-count: 1; }
.prop { transform-box: fill-box; transform-origin: center; animation: prop 0.08s linear infinite alternate; }
.banner { transform-box: fill-box; transform-origin: 100% 50%; animation: banner 0.7s ease-in-out infinite; }
.jaw2 { transform-box: fill-box; transform-origin: 0 0; animation: chomp 0.3s ease-in-out infinite alternate; }
.lionhead { transform-box: fill-box; transform-origin: 30% 90%; animation: swing-small calc(var(--cycle) * 2) ease-in-out infinite; }
.shake { transform-box: fill-box; transform-origin: 50% 100%; animation: shake 0.3s ease-in-out infinite alternate; }
.petal { animation: petal 2.4s linear infinite; }
.bloom { transform-box: fill-box; transform-origin: center; animation: bloom calc(var(--dur) * 0.35) ease-out both; }
.turn { transform-box: fill-box; transform-origin: center; animation: twirl 24s linear infinite; }
.cwing3 { transform-box: fill-box; transform-origin: 90% 90%; animation: cupidflap var(--cycle) ease-in-out infinite; }
.cwing3.far { animation-delay: calc(var(--cycle) * -0.1); }
.bwing { transform-box: fill-box; transform-origin: 20% 100%; animation: birdflap 0.3s ease-in-out infinite alternate; }
.carry { transform-box: fill-box; transform-origin: 0 50%; animation: swing-tiny var(--cycle) ease-in-out infinite; }
.shoot { animation: shoot 0.6s ease-in var(--event-at) 1 both; }
.lamp { animation: flicker 0.5s ease-in-out infinite alternate; }
.whisker { transform-box: fill-box; transform-origin: 0 50%; animation: swing-tiny 0.9s ease-in-out infinite; }
@keyframes flame { from { transform: scale(1, 1); opacity: 1; } to { transform: scale(0.86, 1.14); opacity: 0.85; } }
@keyframes bobble { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
@keyframes lantern { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg); } }
@keyframes twirl { to { transform: rotate(360deg); } }
@keyframes beat { 0%, 100% { transform: scale(1); } 30% { transform: scale(1.16); } 60% { transform: scale(0.96); } }
@keyframes undulate { 0%, 100% { transform: translateY(-12px); } 50% { transform: translateY(12px); } }
@keyframes rocket { 0% { opacity: 1; transform: translateY(var(--rise)); } 100% { opacity: 1; transform: translateY(0); } }
@keyframes burst { 0% { opacity: 1; transform: scale(0.1); } 55% { opacity: 1; } 100% { opacity: 0; transform: scale(1.2); } }
@keyframes prop { from { transform: scaleY(1); } to { transform: scaleY(0.15); } }
@keyframes banner { 0%, 100% { transform: skewY(0deg); } 50% { transform: skewY(-3deg) scaleX(1.02); } }
@keyframes chomp { from { transform: rotate(0deg); } to { transform: rotate(8deg); } }
@keyframes shake { from { transform: rotate(-14deg); } to { transform: rotate(14deg); } }
@keyframes petal { 0% { transform: translate(0, -8px) rotate(0deg); opacity: 0; } 20% { opacity: 1; } 100% { transform: translate(-14px, 30px) rotate(200deg); opacity: 0; } }
@keyframes bloom { from { transform: scale(0.2) rotate(-40deg); } to { transform: scale(1) rotate(0deg); } }
@keyframes cupidflap { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-30deg); } }
@keyframes birdflap { from { transform: rotate(10deg) scaleY(1); } to { transform: rotate(-20deg) scaleY(0.4); } }
@keyframes shoot { 0% { transform: translateX(0); opacity: 1; } 100% { transform: translateX(220px); opacity: 0; } }
`;

const DRAGON_CSS = `
.dragon path { stroke: var(--line); stroke-width: 1.1; stroke-linejoin: round; }
.dragon .bones { fill: none; stroke-width: 1.4; stroke-linecap: round; opacity: 0.9; }
.dragon .jaw, .dragon .sheen { fill: none; stroke-width: 1.4; stroke-linecap: round; }
.dragon .sheen { stroke: rgba(255, 255, 255, 0.18); stroke-width: 2.5; }
.dragon .blast path, .dragon circle, .dragon ellipse { stroke: none; }
.wing {
  transform-box: view-box; transform-origin: ${SHOULDER};
  animation: flap var(--cycle) ease-in-out infinite;
}
.wing-far { animation-delay: calc(var(--cycle) * -0.1); }
.wing2 { transform-origin: 128px 101px; animation-delay: calc(var(--cycle) * -0.4); }
.wing2.wing-far { animation-delay: calc(var(--cycle) * -0.5); }
.zap { animation: zap 0.5s steps(2, end) infinite; }
.shimmer { animation: camo calc(var(--dur) * 0.32) ease-in-out calc(var(--dur) * 0.34) 1; }
.shimmer .c-body { animation: chroma-body 3s linear infinite; }
.shimmer .c-wing { animation: chroma-wing 3s linear infinite; }
.shimmer .c-far { animation: chroma-far 3s linear infinite; }
.shimmer .c-belly { animation: chroma-belly 3s linear infinite; }
.buzz { transform-box: fill-box; transform-origin: 70% 100%; animation: buzz 0.09s linear infinite alternate; }
.buzz.far { animation-delay: -0.045s; }
.ctail { transform-box: fill-box; transform-origin: 100% 40%; animation: sway calc(var(--cycle) * 2) ease-in-out infinite; }
.hwing { transform-box: fill-box; transform-origin: 90% 90%; animation: hflap 0.15s ease-in-out infinite alternate; }
.hwing.far { animation-delay: -0.07s; }
.wseg { animation: weave 1.4s ease-in-out infinite; }
.mane { transform-box: fill-box; transform-origin: 100% 100%; animation: mane 0.8s ease-in-out infinite; }
.whisker { transform-box: fill-box; transform-origin: 0 50%; animation: swing-tiny 0.9s ease-in-out infinite; }
.tail {
  transform-box: view-box; transform-origin: ${TAIL_ROOT};
  animation: sway calc(var(--cycle) * 2) ease-in-out infinite;
}
.head {
  transform-box: view-box; transform-origin: ${NECK};
  animation: nod calc(var(--cycle) * 2) ease-in-out infinite;
}
.blast {
  opacity: 0;
  animation: blast var(--event-len) ease-out var(--event-at) 1 both;
}
@keyframes flap {
  0%, 100% { transform: scaleY(1) skewX(0deg); }
  50% { transform: scaleY(-0.62) skewX(-8deg); }
}
@keyframes sway {
  0%, 100% { transform: rotate(-5deg); }
  50% { transform: rotate(6deg); }
}
@keyframes nod {
  0%, 100% { transform: rotate(-2deg); }
  50% { transform: rotate(3deg); }
}
@keyframes zap { 0% { opacity: 1; } 50% { opacity: 0.35; } }
@keyframes camo { 0%, 100% { opacity: 1; } 40%, 60% { opacity: 0.15; } }
@keyframes chroma-body { 0%, 100% { fill: #3fa796; } 33% { fill: #8e5cc9; } 66% { fill: #e5732a; } }
@keyframes chroma-wing { 0%, 100% { fill: #5cc1b0; } 33% { fill: #b388ff; } 66% { fill: #ffa45c; } }
@keyframes chroma-far { 0%, 100% { fill: #2f7d70; } 33% { fill: #5e3c99; } 66% { fill: #b34f14; } }
@keyframes chroma-belly { 0%, 100% { fill: #d4ebb0; } 33% { fill: #e1bee7; } 66% { fill: #ffe0b2; } }
@keyframes buzz { from { transform: scaleY(1); } to { transform: scaleY(0.25) skewX(-10deg); } }
@keyframes hflap { from { transform: rotate(10deg); } to { transform: rotate(-35deg); } }
@keyframes weave { 0%, 100% { transform: translateY(-15px); } 50% { transform: translateY(15px); } }
@keyframes mane { 0%, 100% { transform: skewX(0deg); } 50% { transform: skewX(12deg); } }
@keyframes blast {
  0% { opacity: 0; transform: translateX(0) scale(0.2); }
  12% { opacity: 1; }
  70% { opacity: 0.9; }
  100% { opacity: 0; transform: translateX(150px) scale(1.7); }
}
`;

/* ------------------------------------------------------------------------ */
/* Cast                                                                     */
/* ------------------------------------------------------------------------ */
// motion: fly | float travel through the air, walk | hop | surf along the bottom,
// show appears in one spot.
// scale: width relative to the size option. vb: the SVG viewBox.
// theme: one theme or a list of themes. weight: how often it is picked within
// its theme. flip: false keeps front-facing art (and its text) unmirrored
// when travelling left.

const dragonActor = (key) => {
  const d = DRAGONS[key];
  return {
    theme: "dragons", name: d.name, motion: "fly", bob: d.bob || "fly",
    scale: d.scale || 1, maxWidth: d.maxWidth, vb: d.vb || [0, -40, 320, 240], weight: 1,
    cycle: d.cycle || 0.42, tilt: d.tilt ?? 22, waves: d.waves,
    line: d.line, glow: d.glow, css: DRAGON_CSS,
    event: { max: 0.9, share: 0.3 }, svg: () => (d.art ? d.art(d) : dragonSvg(d)),
  };
};

const SAY = { max: 1.8, share: 0.4 };

const ACTORS = {
  ...Object.fromEntries(Object.keys(DRAGONS).map((key) => [key, dragonActor(key)])),

  sleigh: {
    theme: "christmas", name: "Santa's sleigh", motion: "fly", bob: "gentle",
    scale: 2, maxWidth: 0.75, vb: [0, -40, 560, 210], weight: 3, cycle: 0.5, tilt: 10,
    line: "#4a2c17", css: CHRISTMAS_CSS, event: SAY, svg: sleighSvg,
  },
  xmasdragon: {
    ...dragonActor("shadow"), theme: ["christmas", "australianchristmas"],
    name: "Dragon in a Santa hat", weight: 2,
    svg: () => dragonSvg(DRAGONS.shadow, { santaHat: true }),
  },
  reindeer: {
    theme: "christmas", name: "Flying reindeer", motion: "fly", bob: "gentle",
    scale: 0.62, vb: [0, -18, 100, 90], weight: 1, cycle: 0.5, tilt: 14,
    line: "#4a2c17", css: CHRISTMAS_CSS, svg: reindeerSvg,
  },
  elf: {
    theme: "christmas", name: "Elf with a present", motion: "walk",
    scale: 0.4, vb: [0, 0, 110, 150], weight: 2, cycle: 0.34,
    line: "#3b2a20", css: CHRISTMAS_CSS, svg: elfSvg,
  },

  kangaroos: {
    theme: "australianchristmas", name: "Santa's kangaroo sleigh", motion: "fly", bob: "gentle",
    scale: 2, maxWidth: 0.75, vb: [0, -40, 560, 210], weight: 3, cycle: 0.5, tilt: 10,
    line: "#4a2c17", css: AUSSIE_CSS, event: SAY, svg: kangaroosSvg,
  },
  surfing: {
    theme: "australianchristmas", name: "Surfing Santa", motion: "surf", bob: "none",
    scale: 0.85, vb: [0, -10, 200, 180], weight: 3, cycle: 0.5,
    line: "#4a2c17", css: AUSSIE_CSS, svg: surfingSvg,
  },
  cricket: {
    theme: "australianchristmas", name: "Santa playing cricket", motion: "walk",
    scale: 0.5, vb: [0, -40, 130, 184], weight: 2, cycle: 0.3,
    line: "#3b2a20", css: AUSSIE_CSS, event: SAY, svg: cricketSvg,
  },
  coolreindeer: {
    theme: "australianchristmas", name: "Reindeer keeping cool", motion: "walk",
    scale: 0.62, vb: [0, -34, 124, 112], weight: 2, cycle: 0.5,
    line: "#4a2c17", css: AUSSIE_CSS, svg: coolReindeerSvg,
  },
  aircon: {
    theme: "australianchristmas", name: "Santa cooling off by the air conditioner", motion: "float", bob: "float",
    scale: 1, vb: [0, -40, 230, 170], weight: 3, cycle: 0.6, tilt: 4, waves: [1, 1.8],
    line: "#4a2c17", css: AUSSIE_CSS, event: SAY, svg: airconSvg,
  },
  floatie: {
    theme: "australianchristmas", name: "Santa on a pool floatie", motion: "float", bob: "float",
    scale: 0.85, vb: [0, -10, 190, 130], weight: 2, cycle: 0.6, tilt: 5, waves: [1.2, 2],
    line: "#4a2c17", css: AUSSIE_CSS, svg: floatieSvg,
  },

  witch: {
    theme: "halloween", name: "Witch on a broomstick", motion: "fly", bob: "gentle",
    scale: 1.2, vb: [0, -20, 300, 180], weight: 3, cycle: 0.45, tilt: 14,
    line: "#120f16", css: HALLOWEEN_CSS, svg: witchSvg,
  },
  bats: {
    theme: "halloween", name: "Bats", motion: "fly", bob: "none", flip: false,
    scale: 1, vb: [0, 0, 260, 160], weight: 2, cycle: 0.5, tilt: 8, waves: [1.5, 2.5],
    line: "#1a1222", glow: "rgba(205, 180, 255, 0.55)", css: HALLOWEEN_CSS, svg: batsSvg,
  },
  ghost: {
    theme: "halloween", name: "Ghost", motion: "float", bob: "float", flip: false,
    scale: 0.55, vb: [0, -34, 150, 204], weight: 2, cycle: 0.6, tilt: 4, waves: [1.5, 2.5],
    line: "#b9bfd8", glow: "rgba(220, 230, 255, 0.8)", css: HALLOWEEN_CSS, event: SAY,
    svg: ghostSvg,
  },
  skeleton: {
    theme: "halloween", name: "Skeleton", motion: "walk",
    scale: 0.46, vb: [0, 0, 120, 185], weight: 3, cycle: 0.42,
    line: "none", css: HALLOWEEN_CSS, svg: skeletonSvg,
  },
  pumpkin: {
    theme: "halloween", name: "Jack-o'-lantern", motion: "hop",
    scale: 0.42, vb: [0, 0, 120, 116], weight: 1, cycle: 0.5,
    line: "#9a4204", glow: "rgba(255, 170, 40, 0.55)", css: HALLOWEEN_CSS, svg: pumpkinSvg,
  },

  bunny: {
    theme: "easter", name: "Easter bunny", motion: "hop",
    scale: 0.62, vb: [0, -20, 170, 180], weight: 4, cycle: 0.55,
    line: "#b3a99e", css: EASTER_CSS, svg: bunnySvg,
  },
  chick: {
    theme: "easter", name: "Chick", motion: "walk",
    scale: 0.32, vb: [0, 0, 100, 100], weight: 2, cycle: 0.3,
    line: "#c99400", css: EASTER_CSS, svg: chickSvg,
  },
  // Weather: who appears depends on the conditions right now (weatherCast).
  sun: {
    theme: "weather", name: "Sun in sunnies", motion: "float", bob: "float", flip: false,
    scale: 0.5, vb: [-70, -70, 140, 140], weight: 1, cycle: 0.6, tilt: 0, waves: [0.6, 1.2],
    line: "#e65100", css: WEATHER_CSS, svg: sunSvg,
  },
  cloud: {
    theme: "weather", name: "Happy cloud", motion: "float", bob: "float", flip: false,
    scale: 0.6, vb: [0, 0, 160, 100], weight: 1, cycle: 0.7, tilt: 3,
    line: "#b0bec5", css: WEATHER_CSS, svg: () => cloudSvg("fluffy"),
  },
  raincloud: {
    theme: "weather", name: "Rain cloud", motion: "float", bob: "float", flip: false,
    scale: 0.6, vb: [0, 0, 160, 140], weight: 1, cycle: 0.7, tilt: 3,
    line: "#78909c", css: WEATHER_CSS, svg: () => cloudSvg("rain"),
  },
  stormcloud: {
    theme: "weather", name: "Storm cloud", motion: "float", bob: "float", flip: false,
    scale: 0.6, vb: [0, 0, 160, 140], weight: 1, cycle: 0.7, tilt: 3,
    line: "#37474f", css: WEATHER_CSS, svg: () => cloudSvg("storm"),
  },
  duck: {
    theme: "weather", name: "Duck with an umbrella", motion: "walk",
    scale: 0.48, vb: [0, -30, 120, 166], weight: 1, cycle: 0.3,
    line: "#5d4037", css: WEATHER_CSS, svg: duckSvg,
  },
  kite: {
    theme: "weather", name: "Kite", motion: "fly", bob: "gentle",
    scale: 0.8, vb: [-30, 0, 230, 190], weight: 1, cycle: 0.6, tilt: 14, waves: [1.5, 2.5],
    line: "#5d4037", css: WEATHER_CSS, svg: kiteSvg,
  },
  snowman: {
    theme: "weather", name: "Snowman", motion: "hop",
    scale: 0.42, vb: [0, -24, 100, 156], weight: 1, cycle: 0.55,
    line: "#90a4ae", css: WEATHER_CSS, svg: snowmanSvg,
  },
  penguin: {
    theme: "weather", name: "Penguin", motion: "walk", flip: false,
    scale: 0.4, vb: [0, -44, 100, 150], weight: 1, cycle: 0.3,
    line: "#263238", css: WEATHER_CSS, event: SAY, svg: penguinSvg,
  },
  owl: {
    theme: "weather", name: "Night owl", motion: "fly", bob: "fly", flip: false,
    scale: 0.6, vb: [0, -20, 160, 140], weight: 1, cycle: 0.4, tilt: 10,
    line: "#4e342e", css: WEATHER_CSS, svg: owlSvg,
  },
  icecream: {
    theme: "weather", name: "Melting ice cream", motion: "walk",
    scale: 0.4, vb: [0, -44, 100, 182], weight: 1, cycle: 0.3,
    line: "#6d4c41", css: WEATHER_CSS, event: SAY, svg: icecreamSvg,
  },

  fireworks: {
    theme: ["newyear", "diwali"], name: "Fireworks", motion: "show", flip: false,
    scale: 1.2, maxWidth: 0.6, vb: [0, 0, 300, 260], weight: 3, cycle: 1,
    line: "none", css: CELEBRATION_CSS, svg: fireworksSvg,
  },
  bannerplane: {
    theme: ["newyear", "birthdays"], name: "Plane with a banner", motion: "fly", bob: "gentle",
    scale: 1.6, maxWidth: 0.7, vb: [0, 0, 460, 110], weight: 2, cycle: 0.5, tilt: 6,
    line: "#7f1d1d", css: CELEBRATION_CSS, svg: bannerPlaneSvg,
  },
  partydragon: {
    ...dragonActor("shadow"), theme: ["newyear", "birthdays"],
    name: "Dragon in a party hat", weight: 2, event: SAY,
    svg: (ctx) => dragonSvg(DRAGONS.shadow, { partyHat: true, blast: false, say: ctx.text }),
  },

  liondance: {
    theme: "lunarnewyear", name: "Lion dance", motion: "walk",
    scale: 0.8, vb: [0, -50, 216, 186], weight: 3, cycle: 0.36,
    line: "#7f1d1d", css: CELEBRATION_CSS, event: SAY, svg: lionDanceSvg,
  },
  paradedragon: {
    theme: "lunarnewyear", name: "Parade dragon", motion: "fly", bob: "none",
    scale: 1.7, maxWidth: 0.75, vb: [-10, -40, 460, 170], weight: 3, cycle: 0.5, tilt: 8, waves: [1, 1.8],
    line: "#7f1d1d", css: CELEBRATION_CSS, svg: paradeDragonSvg,
  },
  lanterns: {
    theme: "lunarnewyear", name: "Red lanterns", motion: "float", bob: "float", flip: false,
    scale: 0.9, vb: [0, 0, 240, 180], weight: 2, cycle: 0.6, tilt: 3,
    line: "#7f1d1d", glow: "rgba(255, 120, 80, 0.55)", css: CELEBRATION_CSS, svg: lanternsSvg,
  },

  cupid: {
    theme: "valentines", name: "Cupid", motion: "fly", bob: "fly",
    scale: 0.75, vb: [0, -10, 214, 150], weight: 3, cycle: 0.35, tilt: 14,
    line: "#8d4b3a", css: CELEBRATION_CSS, svg: cupidSvg,
  },
  hearts: {
    theme: "valentines", name: "Floating hearts", motion: "float", bob: "float", flip: false,
    scale: 0.8, vb: [-10, -10, 236, 160], weight: 2, cycle: 0.6, tilt: 3,
    line: "#ad1457", css: CELEBRATION_CSS, svg: heartsSvg,
  },
  lovebirds: {
    theme: "valentines", name: "Lovebirds", motion: "fly", bob: "gentle",
    scale: 0.8, vb: [0, 0, 226, 160], weight: 2, cycle: 0.5, tilt: 10,
    line: "#6d4c41", css: CELEBRATION_CSS, svg: lovebirdsSvg,
  },

  leprechaun: {
    theme: "stpatricks", name: "Leprechaun", motion: "walk",
    scale: 0.44, vb: [0, -44, 116, 184], weight: 3, cycle: 0.34,
    line: "#1b3a1d", css: CELEBRATION_CSS, event: SAY, svg: leprechaunSvg,
  },
  shamrocks: {
    theme: "stpatricks", name: "Shamrocks", motion: "fly", bob: "gentle", flip: false,
    scale: 0.8, vb: [0, 0, 220, 140], weight: 2, cycle: 0.6, tilt: 6, waves: [1.2, 2.2],
    line: "#1b5e20", css: CELEBRATION_CSS, svg: shamrocksSvg,
  },
  rainbowgold: {
    theme: "stpatricks", name: "Rainbow and pot of gold", motion: "show", flip: false,
    scale: 1.1, maxWidth: 0.55, vb: [0, 20, 320, 166], weight: 2, cycle: 1,
    line: "#90a4ae", css: CELEBRATION_CSS, svg: rainbowGoldSvg,
  },

  calavera: {
    theme: "diadelosmuertos", name: "Dancing calavera", motion: "walk",
    scale: 0.52, vb: [0, -46, 124, 232], weight: 3, cycle: 0.42,
    line: "none", css: CELEBRATION_CSS, event: SAY, svg: calaveraSvg,
  },
  monarchs: {
    theme: "diadelosmuertos", name: "Monarch butterflies", motion: "fly", bob: "gentle",
    scale: 0.85, vb: [0, 0, 220, 140], weight: 2, cycle: 0.5, tilt: 10, waves: [2, 3.5],
    line: "#1b1b1b", css: EASTER_CSS, svg: monarchsSvg,
  },
  marigolds: {
    theme: "diadelosmuertos", name: "Marigolds", motion: "float", bob: "float", flip: false,
    scale: 0.8, vb: [0, 0, 220, 150], weight: 2, cycle: 0.6, tilt: 3,
    line: "#e65100", css: CELEBRATION_CSS, svg: marigoldsSvg,
  },

  diyas: {
    theme: "diwali", name: "Diyas (oil lamps)", motion: "float", bob: "gentle", flip: false,
    scale: 0.9, vb: [0, 0, 250, 120], weight: 3, cycle: 0.6, tilt: 3,
    line: "#5d1f08", glow: "rgba(255, 170, 60, 0.6)", css: CELEBRATION_CSS, svg: diyasSvg,
  },
  rangoli: {
    theme: "diwali", name: "Rangoli", motion: "show", flip: false,
    scale: 0.9, vb: [-110, -110, 220, 220], weight: 2, cycle: 1,
    line: "none", css: CELEBRATION_CSS, svg: rangoliSvg,
  },

  crescent: {
    theme: "eid", name: "Crescent moon", motion: "float", bob: "float", flip: false,
    scale: 0.7, vb: [0, -46, 170, 186], weight: 2, cycle: 0.6, tilt: 3,
    line: "#f9a825", glow: "rgba(255, 213, 79, 0.6)", css: CELEBRATION_CSS, event: SAY, svg: crescentSvg,
  },
  fanous: {
    theme: "eid", name: "Fanous lanterns", motion: "float", bob: "float", flip: false,
    scale: 0.8, vb: [0, 0, 200, 170], weight: 2, cycle: 0.6, tilt: 3,
    line: "#6d5317", glow: "rgba(255, 220, 120, 0.5)", css: CELEBRATION_CSS, svg: fanousSvg,
  },

  balloons: {
    theme: "birthdays", name: "Balloons", motion: "float", bob: "gentle", flip: false,
    scale: 0.7, vb: [0, -46, 180, 226], weight: 3, cycle: 0.6, tilt: 3,
    line: "rgba(0, 0, 0, 0.25)", css: CELEBRATION_CSS, event: SAY, svg: balloonsSvg,
  },
  cake: {
    theme: "birthdays", name: "Birthday cake", motion: "walk", flip: false,
    scale: 0.5, vb: [0, -50, 130, 196], weight: 3, cycle: 0.32,
    line: "#8d5a6a", css: CELEBRATION_CSS, event: SAY, svg: cakeSvg,
  },

  // Belongs to no theme: it turns up by chance (the unicorn option) in all of them.
  unicorn: {
    theme: [], name: "Unicorn", motion: "fly", bob: "fly",
    scale: 1.1, vb: [-60, -30, 300, 170], weight: 0, cycle: 0.45, tilt: 18,
    line: "#b9a6d8", glow: "rgba(255, 215, 250, 0.7)", css: UNICORN_CSS, svg: unicornSvg,
  },

  // Pixel sizes match across the cast: 1.1 screen px per SVG unit at medium.
  steve: {
    theme: "minecraft", name: "Steve", motion: "walk",
    scale: 0.352, vb: [0, -4, 80, 134], weight: 3, cycle: 0.4,
    line: "none", css: MINECRAFT_CSS, svg: steveSvg,
  },
  creeper: {
    theme: "minecraft", name: "Creeper", motion: "walk", flip: false,
    scale: 0.282, vb: [0, -40, 64, 148], weight: 3, cycle: 0.3,
    line: "none", css: MINECRAFT_CSS, event: SAY, svg: creeperSvg,
  },
  enderman: {
    theme: "minecraft", name: "Enderman with a block", motion: "walk",
    scale: 0.616, vb: [0, -12, 140, 206], weight: 2, cycle: 0.6,
    line: "none", css: MINECRAFT_CSS, svg: endermanSvg,
  },
  mcskeleton: {
    theme: "minecraft", name: "Skeleton archer", motion: "walk",
    scale: 0.493, vb: [0, -4, 112, 134], weight: 2, cycle: 0.4,
    line: "none", css: MINECRAFT_CSS, svg: mcSkeletonSvg,
  },
  denis: {
    theme: "minecraft", name: "Denis the dog", motion: "walk",
    scale: 0.44, vb: [0, -36, 100, 132], weight: 2, cycle: 0.3,
    line: "none", css: MINECRAFT_CSS, event: SAY, svg: denisSvg,
  },

  butterflies: {
    theme: "easter", name: "Butterflies", motion: "fly", bob: "gentle",
    scale: 0.85, vb: [0, 0, 220, 140], weight: 2, cycle: 0.5, tilt: 10, waves: [2, 3.5],
    line: "#3e2723", css: EASTER_CSS, svg: butterfliesSvg,
  },
};

/* ------------------------------------------------------------------------ */
/* Weather                                                                  */
/* ------------------------------------------------------------------------ */
// Reads a weather entity straight from the dashboard's live connection to
// Home Assistant (the same data your cards use), so no extra setup or
// internet access is needed. Standard weather conditions are used as they
// are; anything else, such as a forecast text sensor, is matched on words.

const WEATHER_CAST = {
  sunny: ["sun"],
  "clear-night": ["owl"],
  partlycloudy: ["sun", "cloud"],
  cloudy: ["cloud"],
  fog: ["cloud"],
  exceptional: ["cloud"],
  rainy: ["duck", "raincloud"],
  pouring: ["duck", "raincloud"],
  lightning: ["stormcloud"],
  "lightning-rainy": ["stormcloud", "duck"],
  snowy: ["snowman", "penguin"],
  "snowy-rainy": ["snowman", "penguin"],
  hail: ["snowman", "penguin"],
  windy: ["kite"],
  "windy-variant": ["kite", "cloud"],
};

const WEATHER_WORDS = [
  [/thunder|storm|lightning|cyclone/, "lightning-rainy"],
  [/snow|sleet|hail|frost|blizzard/, "snowy"],
  [/rain|shower|drizzle|pour/, "rainy"],
  [/wind|gust|gale|breez/, "windy"],
  [/fog|mist|haz|smoke|dust/, "fog"],
  [/partly|mostly.sunny|few.cloud|scattered/, "partlycloudy"],
  [/cloud|overcast/, "cloudy"],
  [/sun|clear|fine/, "sunny"],
];

const HOT_C = 35;
const COLD_C = 3;

function weatherCondition(state) {
  const s = String(state ?? "").trim().toLowerCase();
  if (WEATHER_CAST[s]) return s;
  if (!s || s === "unknown" || s === "unavailable") return null;
  return WEATHER_WORDS.find(([words]) => words.test(s))?.[1] ?? null;
}

// Prefer the default home forecast, then any daily weather entity.
function findWeatherEntity(states) {
  const ids = Object.keys(states).filter((id) => id.startsWith("weather.")).sort();
  if (ids.includes("weather.forecast_home")) return "weather.forecast_home";
  return ids.find((id) => !id.endsWith("_hourly")) ?? ids[0] ?? null;
}

// setting: an entity id, "auto" (find one), or a fixed condition for testing.
function readWeather(setting) {
  const states = document.querySelector("home-assistant")?.hass?.states ?? {};
  const value = String(setting || "auto").trim();
  const fixed = value !== "auto" && !value.includes(".");
  const entity = fixed ? null : value === "auto" ? findWeatherEntity(states) : value;
  const state = entity ? states[entity] : undefined;
  let condition = weatherCondition(fixed ? value : state?.state);

  // Temperature from the entity itself, or from a temperature sensor's state.
  let temperature = Number.parseFloat(state?.attributes?.temperature ?? (entity?.startsWith("sensor.") ? state?.state : NaN));
  if (!Number.isFinite(temperature)) temperature = null;
  const unitText = String(state?.attributes?.temperature_unit ?? state?.attributes?.unit_of_measurement ?? "°C");
  const fahrenheit = /F/i.test(unitText);
  const celsius = temperature === null ? null : fahrenheit ? ((temperature - 32) * 5) / 9 : temperature;

  // Some integrations report the day's forecast around the clock, so ask the
  // sun (or the clock) whether it is night.
  const sun = states["sun.sun"]?.state;
  const hour = new Date().getHours();
  const night = sun ? sun === "below_horizon" : hour < 6 || hour >= 19;
  if (condition === "sunny" && night) condition = "clear-night";
  if (condition === "clear-night" && !night) condition = "sunny";

  return {
    entity,
    found: Boolean(fixed || state),
    condition,
    temperature,
    celsius,
    night,
    text: temperature === null ? "" : `${Math.round(temperature)}°${fahrenheit ? "F" : ""}`,
  };
}

// Who shows up for this weather. Duplicates make a visitor more likely.
function weatherCast(weather) {
  if (!weather.condition) return null;
  let cast = [...WEATHER_CAST[weather.condition]];
  if (weather.condition === "partlycloudy" && weather.night) cast = ["owl", "cloud"];
  if (weather.celsius !== null && weather.celsius >= HOT_C) cast.push("icecream", "icecream");
  if (weather.celsius !== null && weather.celsius <= COLD_C && !cast.includes("penguin")) cast.push("penguin");
  return cast;
}

/* ------------------------------------------------------------------------ */
/* Flight                                                                   */
/* ------------------------------------------------------------------------ */

const COMMON_CSS = `
:host { all: initial; }
.flight {
  position: absolute; left: 0; top: 0;
  width: var(--w); height: var(--h);
  will-change: transform;
}
.bob, .facing { width: 100%; height: 100%; }
.facing.rtl { transform: scaleX(-1); }
svg { display: block; width: 100%; height: 100%; overflow: visible; filter: var(--glow, none); }
svg :is(path, circle, ellipse, rect) { stroke: var(--line); stroke-width: 1.2; stroke-linejoin: round; stroke-linecap: round; }
svg .ns, svg text { stroke: none; }
svg .ln { fill: none; }
svg text { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.bob-fly { animation: bob-fly var(--cycle) ease-in-out infinite; }
.bob-gentle { animation: bob-gentle calc(var(--cycle) * 2.5) ease-in-out infinite; }
.bob-float { animation: bob-float calc(var(--cycle) * 3) ease-in-out infinite; }
.bob-walk { animation: bob-walk var(--cycle) linear infinite; }
.bob-hop { transform-origin: 50% 100%; animation: bob-hop var(--cycle) linear infinite; }
.leg, .arm { transform-box: fill-box; transform-origin: 50% 0; }
.swing { animation: swing var(--cycle) ease-in-out infinite; }
.swing-small { animation: swing-small var(--cycle) ease-in-out infinite; }
.gallop { animation: gallop var(--cycle) ease-in-out infinite; }
.twinkle { transform-box: fill-box; transform-origin: center; animation: twinkle 0.8s ease-in-out infinite; }
.say { transform-box: fill-box; transform-origin: center; }
.facing.rtl .say { transform: scaleX(-1); }
.pop {
  transform-box: fill-box; transform-origin: 30% 100%; opacity: 0;
  animation: pop var(--event-len) ease-out var(--event-at) 1 both;
}
@keyframes bob-fly { 0%, 100% { transform: translateY(5%); } 50% { transform: translateY(-5%); } }
@keyframes bob-gentle { 0%, 100% { transform: translateY(3%); } 50% { transform: translateY(-3%); } }
@keyframes bob-float { 0%, 100% { transform: translateY(6%); } 50% { transform: translateY(-6%); } }
@keyframes bob-walk { 0%, 50%, 100% { transform: translateY(0); } 25%, 75% { transform: translateY(-3%); } }
@keyframes bob-hop {
  0% { transform: translateY(0) scale(1.08, 0.92); animation-timing-function: ease-out; }
  10% { transform: translateY(-6%) scale(0.95, 1.06); animation-timing-function: ease-out; }
  50% { transform: translateY(-40%) scale(1, 1); animation-timing-function: ease-in; }
  92% { transform: translateY(-3%) scale(0.97, 1.04); }
  100% { transform: translateY(0) scale(1.08, 0.92); }
}
@keyframes swing { 0%, 100% { transform: rotate(-24deg); } 50% { transform: rotate(24deg); } }
@keyframes swing-small { 0%, 100% { transform: rotate(-12deg); } 50% { transform: rotate(12deg); } }
@keyframes swing-tiny { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
@keyframes gallop { 0%, 100% { transform: rotate(-34deg); } 50% { transform: rotate(30deg); } }
@keyframes twinkle { 0%, 100% { opacity: 0.2; transform: scale(0.5); } 50% { opacity: 1; transform: scale(1.1); } }
@keyframes wobble { from { transform: translate(-3px, -5px); } to { transform: translate(4px, 5px); } }
@keyframes flicker { 0%, 100% { opacity: 1; } 50% { opacity: 0.82; } }
@keyframes pop {
  0% { opacity: 0; transform: scale(0.3); }
  12% { opacity: 1; transform: scale(1.12); }
  22% { transform: scale(1); }
  85% { opacity: 1; }
  100% { opacity: 0; transform: scale(1); }
}
`;

const rand = (min, max) => min + Math.random() * (max - min);
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function flightPath(vw, vh, w, h, ltr, actor, steps = 24) {
  const startX = ltr ? -w * 1.05 : vw + w * 0.05;
  const endX = ltr ? vw + w * 0.05 : -w * 1.05;
  const maxY = Math.max(0, vh - h);
  const floaty = actor.motion === "float";
  const baseY = rand(0.05, 0.5) * maxY;
  const swoop = rand(floaty ? 0.05 : 0.12, floaty ? 0.12 : 0.3) * maxY * (Math.random() < 0.5 ? 1 : -1);
  const drift = rand(-0.2, 0.2) * maxY;
  const [minWaves, maxWaves] = actor.waves || [0.8, 1.5];
  const waves = rand(minWaves, maxWaves);
  const tilt = actor.tilt ?? 22;

  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = startX + (endX - startX) * t;
    const y = clamp(baseY + drift * t + swoop * Math.sin(Math.PI * waves * t), 0, maxY);
    points.push([x, y]);
  }
  return points.map(([x, y], i) => {
    const [px, py] = points[Math.max(0, i - 1)];
    const [nx, ny] = points[Math.min(points.length - 1, i + 1)];
    let angle = (Math.atan2(ny - py, Math.abs(nx - px)) * 180) / Math.PI;
    angle = clamp(angle * 0.8, -tilt, tilt) * (ltr ? 1 : -1);
    return { transform: `translate(${x}px, ${y}px) rotate(${angle}deg)`, offset: i / steps };
  });
}

// Walkers and hoppers cross along the bottom edge of the screen.
function groundPath(vw, vh, w, h, ltr) {
  const y = Math.max(0, vh - h - 4);
  const startX = ltr ? -w * 1.05 : vw + w * 0.05;
  const endX = ltr ? vw + w * 0.05 : -w * 1.05;
  return [
    { transform: `translate(${startX}px, ${y}px)` },
    { transform: `translate(${endX}px, ${y}px)` },
  ];
}

// Shows (fireworks, rangoli) appear in one spot, fading in and out.
function showPath(vw, vh, w, h) {
  const at = `translate(${rand(0.04, 0.96) * Math.max(0, vw - w)}px, ${rand(0.04, 0.45) * Math.max(0, vh - h)}px)`;
  return [
    { transform: at, opacity: 0 },
    { transform: at, opacity: 1, offset: 0.08 },
    { transform: at, opacity: 1, offset: 0.85 },
    { transform: at, opacity: 0 },
  ];
}

function activeTheme(cfg, now = new Date()) {
  return cfg.theme === "auto" ? holidayOn(now, cfg) ?? "dragons" : cfg.theme;
}

const warned = new Set();
const warnOnce = (message) => {
  if (warned.has(message)) return;
  warned.add(message);
  console.info(`Dragon Flyby: ${message}`);
};

function createFlyby(cfg) {
  let active = null;
  let lastKey = null;

  // request: a character key, a theme name, or nothing for the current theme.
  // Returns the visitor and the theme it is visiting for.
  function pickActor(request, now) {
    if (request && ACTORS[request]) {
      // A visitor shared by several themes visits for whichever is on today.
      const themes = [].concat(ACTORS[request].theme);
      const current = activeTheme(cfg, now);
      const birthday = birthdaysOn(now, cfg.birthdays).length > 0 && themes.includes("birthdays");
      return { key: request, theme: themes.includes(current) ? current : birthday ? "birthdays" : themes[0] || current };
    }
    const asked = THEMES.includes(request);
    let theme = asked ? request : activeTheme(cfg, now);
    // Any visit, in any theme, might be the rare unicorn instead.
    if (Math.random() * 100 < cfg.unicorn) return { key: "unicorn", theme };
    // On someone's birthday, birthday visitors join whatever theme is set.
    if (!asked && theme !== "birthdays" && cfg.holidays.includes("birthdays")
      && birthdaysOn(now, cfg.birthdays).length && Math.random() < 0.5) theme = "birthdays";

    let cast = null;
    if (theme === "weather") {
      const weather = readWeather(cfg.weather);
      cast = weatherCast(weather);
      if (!cast) {
        warnOnce(weather.found
          ? `can't read the weather from ${weather.entity}, showing dragons instead.`
          : `no weather entity found${weather.entity ? ` (${weather.entity})` : ""}, showing dragons instead.`);
        theme = "dragons";
      }
    }
    if (theme === "dragons" && cfg.dragon !== "random") return { key: cfg.dragon, theme };
    cast ??= Object.keys(ACTORS).filter((k) => [].concat(ACTORS[k].theme).includes(theme));
    const fresh = cast.filter((k) => k !== lastKey);
    const choices = fresh.length ? fresh : cast;
    const total = choices.reduce((sum, k) => sum + ACTORS[k].weight, 0);
    let roll = Math.random() * total;
    for (const k of choices) {
      roll -= ACTORS[k].weight;
      if (roll < 0) return { key: k, theme };
    }
    return { key: choices[choices.length - 1], theme };
  }

  function fly(request) {
    if (active || !document.body) return false;
    const now = new Date();
    const { key, theme } = pickActor(request, now);
    const actor = ACTORS[key];
    lastKey = key;

    // Words some visitors say or carry.
    const newYear = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
    const ctx = {
      theme,
      duration: cfg.duration,
      text: theme === "newyear" ? "Happy New Year!" : birthdayMessage(now, cfg.birthdays),
      banner: theme === "birthdays" ? birthdayMessage(now, cfg.birthdays) : `Happy New Year ${newYear}!`,
      temperature: readWeather(cfg.weather).text,
    };

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const [, , vbW, vbH] = actor.vb;
    const w = Math.round(Math.min(SIZES[cfg.size] * actor.scale, vw * (actor.maxWidth ?? 0.45)));
    const h = Math.round((w * vbH) / vbW);
    const ltr = Math.random() < 0.5;
    const mirror = !ltr && actor.flip !== false;
    const onGround = ["walk", "hop", "surf"].includes(actor.motion);
    const durationMs = Math.round(cfg.duration * 1000);
    let cycle = actor.cycle * ({ large: 1.15, extralarge: 1.25 }[cfg.size] || 1);
    // Slower crossings get slower steps so feet don't skate.
    if (actor.motion === "walk" || actor.motion === "hop") {
      cycle *= clamp(cfg.duration / DEFAULT_DURATION_S, 0.75, 1.6);
    }
    const bob = actor.bob || (onGround ? actor.motion : "fly");
    const event = actor.event || SAY;

    // Click-through overlay, isolated in a shadow root so it neither inherits
    // nor leaks any styling. Nothing else on the page is changed.
    const host = document.createElement("dragon-flyby-overlay");
    host.setAttribute("aria-hidden", "true");
    host.dataset.character = key;
    host.dataset.theme = theme;
    host.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;pointer-events:none;" +
      "overflow:hidden;contain:strict;display:block;";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${COMMON_CSS}${actor.css || ""}</style>
      <div class="flight"><div class="bob bob-${bob}"><div class="facing ${mirror ? "rtl" : ""}">
        ${actor.svg(ctx)}
      </div></div></div>`;
    const flight = root.querySelector(".flight");
    const vars = {
      "--w": `${w}px`,
      "--h": `${h}px`,
      "--cycle": `${cycle.toFixed(3)}s`,
      "--dur": `${cfg.duration}s`,
      "--line": actor.line,
      "--event-at": `${(cfg.duration * 0.42).toFixed(2)}s`,
      "--event-len": `${Math.min(event.max, cfg.duration * event.share).toFixed(2)}s`,
    };
    if (actor.glow) vars["--glow"] = `drop-shadow(0 0 6px ${actor.glow})`;
    for (const [name, value] of Object.entries(vars)) flight.style.setProperty(name, value);

    document.body.appendChild(host);

    const path = actor.motion === "show" ? showPath(vw, vh, w, h)
      : onGround ? groundPath(vw, vh, w, h, ltr) : flightPath(vw, vh, w, h, ltr, actor);
    const animation = flight.animate(path, { duration: durationMs, easing: "linear", fill: "forwards" });

    const done = () => {
      if (active !== record) return;
      clearTimeout(record.timer);
      animation.cancel();
      host.remove();
      active = null;
    };
    const record = { host, timer: setTimeout(done, durationMs) };
    animation.onfinish = done;
    active = record;
    return key;
  }

  function cancel() {
    if (!active) return;
    clearTimeout(active.timer);
    active.host.remove();
    active = null;
  }

  return { fly, cancel };
}

/* ------------------------------------------------------------------------ */
/* Scheduling                                                               */
/* ------------------------------------------------------------------------ */

// Paths that are never dashboards, used when the panel list is unavailable.
const NOT_DASHBOARDS = new Set([
  "config", "developer-tools", "hassio", "profile", "history", "logbook",
  "energy", "media-browser", "todo", "calendar", "auth", "onboarding", "api",
]);

function onDashboard() {
  const segment = decodeURIComponent(window.location.pathname.split("/")[1] || "");
  if (!segment) return true; // "/" redirects to the default dashboard
  const panels = document.querySelector("home-assistant")?.hass?.panels;
  if (panels && panels[segment]) return panels[segment].component_name === "lovelace";
  return !NOT_DASHBOARDS.has(segment);
}

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function start() {
  const cfg = readConfig(import.meta.url);

  // A newer copy (for example after changing options) replaces the old one.
  window.dragonFlyby?.stop?.();

  const flyby = createFlyby(cfg);
  let warnedMotion = false;

  const tick = () => {
    if (document.hidden) return;
    if (cfg.dashboardsOnly && !onDashboard()) return;
    if (prefersReducedMotion()) {
      if (!warnedMotion) {
        console.info("Dragon Flyby: skipped because the device asks for reduced motion.");
        warnedMotion = true;
      }
      return;
    }
    flyby.fly();
  };

  const timer = window.setInterval(tick, cfg.interval * 60 * 1000);
  const firstFlight = cfg.flyOnLoad ? window.setTimeout(tick, 3000) : null;

  window.dragonFlyby = {
    version: VERSION,
    config: cfg,
    themes: [...THEMES],
    characters: Object.keys(ACTORS),
    dragons: Object.keys(DRAGONS),
    theme: () => activeTheme(cfg),
    holiday: () => holidayOn(new Date(), cfg),
    weather: () => readWeather(cfg.weather),
    fly: (request) => flyby.fly(request),
    stop: () => {
      clearInterval(timer);
      clearTimeout(firstFlight);
      flyby.cancel();
    },
  };

  console.info(
    `%c DRAGON-FLYBY %c v${VERSION} - ${activeTheme(cfg)}, every ${cfg.interval} min, ${cfg.duration}s `,
    "color:#fff;background:#23272f;font-weight:700;",
    "color:#23272f;background:#a8e65c;",
  );
}

start();
