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
 * Original artwork. The dragons are inspired by "How to Train Your Dragon", and
 * five were drawn by the family's children.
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
 *   dragons     comma-separated dragons that may appear       (default all)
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

const VERSION = "1.10.0";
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
  // Drawn by the family's children (see "Family dragons" further down).
  startail: {
    name: "Star Tail", art: () => familySideSvg(), vb: [0, -24, 340, 190], scale: 1.05,
    cycle: 0.45, tilt: 14, line: "#3e3760", css: "family", event: { max: 1.2, share: 0.3 },
  },
  startaildrawing: {
    name: "Star Tail (the drawing)", art: () => kidSvg("sideon", "kid-glide"), vb: [0, 0, 615, 432],
    cycle: 0.45, tilt: 14, line: "none", css: "family",
  },
  reddragon: {
    name: "Red Dragon", art: () => familyRedSvg(), vb: [-30, -46, 280, 236], scale: 0.8,
    motion: "float", flip: false, cycle: 0.45, tilt: 4, line: "#7f1d1d", css: "family",
  },
  reddragondrawing: {
    name: "Red Dragon (the drawing)", art: () => kidSvg("reddragon", "kid-sway"), vb: [0, 0, 398, 418], scale: 0.7,
    motion: "float", flip: false, cycle: 0.6, tilt: 4, line: "none", css: "family",
  },
  treedragon: {
    name: "Christmas Tree Dragon", art: () => familyTreeSvg(), vb: [-10, -24, 180, 196], scale: 0.55,
    motion: "hop", flip: false, cycle: 0.5, line: "#1b5e20", css: "family", alsoIn: ["christmas", "australianchristmas"],
  },
  treedragondrawing: {
    name: "Christmas Tree Dragon (the drawing)", art: () => kidSvg("treedragon", "kid-waddle"), vb: [0, 0, 309, 372], scale: 0.52,
    motion: "hop", flip: false, cycle: 0.5, line: "none", css: "family", alsoIn: ["christmas", "australianchristmas"],
  },
  blizzardbones: {
    name: "Blizzard Bones", art: () => blizzardBonesSvg(), vb: [-70, -40, 360, 400], scale: 0.85,
    motion: "float", flip: false, cycle: 0.5, tilt: 4, line: "#34495e", glow: "rgba(128, 216, 255, 0.6)",
    css: "skull", event: { max: 1.2, share: 0.3 }, alsoIn: ["halloween"],
  },
  blizzardbonesdrawing: {
    name: "Blizzard Bones (the drawing)", art: () => kidSvg("blizzardbones", "kid-sway"), vb: [0, 0, 430, 538], scale: 0.6,
    motion: "float", flip: false, cycle: 0.6, tilt: 4, line: "none", css: "family", alsoIn: ["halloween"],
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
    // Dragons that may appear; empty means all of them. "dragon" is the older
    // single-dragon setting, still understood.
    dragons: (params.get("dragons") ?? (params.get("dragon") === "random" ? "" : params.get("dragon") ?? ""))
      .split(",").map((k) => k.trim().toLowerCase()).filter((k) => DRAGONS[k]),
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

/* ---- Family dragons -------------------------------------------------------- */
// Dragons drawn by the family's children, in two versions each: redrawn in the
// app's style, and the original drawing traced into a sticker.

// 1. The side-on dragon: five legs, round spotted wings, a star-tipped tail with
//    a zigzag ridge, stitched back, "3333" scales and a smoky, toothy breath.
function familySideSvg() {
  const c = {
    body: "#8f86bd", shade: "#5f578a", belly: "#dcd6f2", wing: "#b2a9dd", wingFar: "#7a71a8",
    spot: "#f3f0ff", ink: "#3e3760",
  };
  const legs = [100, 126, 152, 178, 204].map((x, i) => `<g class="d-leg" style="${delayed(i % 2 ? 0.5 : 0)}">
      <path fill="${i % 2 ? c.shade : c.body}" d="M${x - 6} 116 L${x + 6} 116 L${x + 5} 146 L${x - 5} 146 Z"/>
      <path fill="${c.shade}" d="M${x - 9} 146 C${x - 9} 140 ${x + 9} 140 ${x + 9} 146 L${x + 11} 151 L${x + 5} 149 L${x + 1} 152 L${x - 3} 149 L${x - 9} 152 Z"/></g>`).join("");
  const ridge = [[90, 84], [76, 78], [64, 70], [53, 60], [44, 48], [37, 36]]
    .map(([x, y]) => `<path fill="${c.shade}" d="M${x + 4} ${y + 4} L${x - 6} ${y - 6} L${x - 3} ${y + 6} Z"/>`).join("");
  const star = [0, 72, 144, 216, 288].map((a) => `<path fill="#ffca28" transform="rotate(${a} 30 20)" d="M27 20 L30 4 L33 20 Z"/>`).join("");
  const spots = (x, y) => `<circle class="ns" fill="${c.spot}" cx="${x}" cy="${y}" r="8"/>
      <circle class="ns" fill="${c.ink}" cx="${x - 3}" cy="${y - 1}" r="1.8"/><circle class="ns" fill="${c.ink}" cx="${x + 3}" cy="${y - 1}" r="1.8"/>`;
  const scales = [140, 152, 164, 176].map((x) => `M${x} 90 q7 3.5 0 7 q7 3.5 0 7`).join(" ");
  const stitches = Array.from({ length: 13 }, (_, i) => `M${116 + i * 9} 68 L${116 + i * 9} 76`).join(" ");
  return `${svgOpen("family-side", [0, -24, 340, 190])}
    <g class="d-wing far"><path fill="${c.wingFar}" d="M134 78 C112 58 106 28 128 14 C148 2 176 12 180 32 C184 52 162 70 134 78 Z"/>${spots(146, 36)}</g>
    <g class="d-tail">
      <path fill="${c.body}" d="M100 92 C74 90 50 76 40 56 C32 40 29 28 30 16 C36 30 42 44 52 58 C64 76 82 92 102 110 Z"/>
      ${ridge}${star}<circle fill="#ffe082" cx="30" cy="20" r="4"/>
    </g>
    ${legs}
    <path fill="${c.body}" d="M92 98 C90 74 118 60 160 60 C200 60 230 66 244 82 C254 94 250 116 234 122 C198 132 130 132 104 124 C94 120 92 108 92 98 Z"/>
    <path class="ns" fill="${c.belly}" d="M104 116 C130 126 196 126 230 114 C224 124 200 130 162 130 C130 130 112 126 104 116 Z"/>
    <path class="ln" style="stroke:${c.ink};stroke-width:1.8" d="M112 72 C150 66 190 64 226 70 ${stitches}"/>
    <path class="ln" style="stroke:${c.ink};stroke-width:1.8" d="${scales}"/>
    <path fill="${c.shade}" d="M274 60 C272 46 266 38 256 33 C263 43 265 52 265 62 Z M290 64 C292 50 290 40 284 31 C286 43 284 53 281 63 Z"/>
    <path fill="${c.body}" d="M224 74 C236 56 270 52 294 62 C310 70 318 82 314 92 L290 96 L312 104 C306 114 286 118 264 116 C244 114 230 104 226 92 Z"/>
    <path class="ns" fill="#7b1f2b" d="M290 96 L314 92 C316 98 314 102 312 104 Z"/>
    <path class="ns" fill="#ffffff" d="M296 93 L299 98 L302 92 L305 97 L308 92 L311 96 L313 92 Z M292 99 L296 103 L299 99 L302 104 L305 100 L308 104 L311 101 Z"/>
    <ellipse fill="#ffffff" cx="262" cy="74" rx="8" ry="12"/>
    <ellipse class="ns" fill="${c.ink}" cx="264" cy="76" rx="2.6" ry="8"/>
    <circle class="ns" fill="#ffffff" cx="262" cy="69" r="1.8"/>
    <circle class="ns" fill="${c.shade}" cx="244" cy="96" r="3.5"/><circle class="ns" fill="${c.shade}" cx="252" cy="104" r="2.6"/><ellipse class="ns" fill="${c.ink}" cx="302" cy="72" rx="3" ry="2"/>
    <g class="d-wing"><path fill="${c.wing}" d="M196 74 C182 52 186 24 212 16 C238 8 260 24 256 44 C252 62 226 72 196 74 Z"/>${spots(224, 38)}</g>
    <g transform="translate(316 96)"><g class="d-breath">
      <path class="ns" fill="#ff7043" d="M0 0 C12 -12 40 -16 66 -6 C50 -4 46 2 68 6 C40 18 12 12 0 0 Z"/>
      <path class="ns" fill="#ffca28" d="M0 0 C10 -6 26 -8 40 -2 C30 0 30 2 42 4 C26 8 10 6 0 0 Z"/>
      <path class="ln" style="stroke:#9e9e9e;stroke-width:2.5" d="M20 -16 C30 -24 40 -12 50 -20 C60 -28 66 -16 76 -22 M24 16 C34 22 44 12 54 20 C64 28 70 18 80 24"/>
    </g></g>
  </svg>`;
}

// 2. The Christmas tree dragon: a tiered tree body, square nose, open mouth,
//    trunk legs and little dragon wings.
function familyTreeSvg() {
  const leg = (x, offset) => `<g class="d-leg" style="${delayed(offset)}">
      <path fill="#8d6e63" d="M${x - 7} 136 L${x + 7} 136 L${x + 6} 160 L${x - 6} 160 Z"/>
      <path fill="#6d4c41" d="M${x - 11} 160 C${x - 11} 153 ${x + 11} 153 ${x + 11} 160 L${x + 13} 166 L${x + 6} 163 L${x + 1} 167 L${x - 4} 163 L${x - 11} 166 Z"/></g>`;
  return `${svgOpen("family-tree", [-10, -24, 180, 196])}
    <g class="f-wing-l"><path fill="#81c784" d="M40 80 C22 64 6 62 -4 70 C4 74 6 80 2 86 C10 84 16 88 16 94 C24 90 32 92 36 98 Z"/></g>
    <g class="f-wing-r"><path fill="#81c784" d="M120 80 C138 64 154 62 164 70 C156 74 154 80 158 86 C150 84 144 88 144 94 C136 90 128 92 124 98 Z"/></g>
    ${leg(58, 0.5)}${leg(102, 0)}
    <path fill="#43a047" d="M80 0 L104 44 L96 44 L124 90 L114 90 L152 138 L8 138 L46 90 L36 90 L64 44 L56 44 Z"/>
    <path class="ns" fill="#2e7d32" opacity="0.55" d="M80 0 L104 44 L96 44 L124 90 L114 90 L152 138 L96 138 C100 100 92 40 80 0 Z"/>
    <path fill="#43a047" d="M73 6 L66 -6 L77 2 Z M87 6 L94 -6 L83 2 Z"/>
    <ellipse fill="#ffffff" cx="68" cy="50" rx="7" ry="9"/><ellipse fill="#ffffff" cx="92" cy="50" rx="7" ry="9"/>
    <circle class="ns" fill="#1b1b1b" cx="69" cy="52" r="4"/><circle class="ns" fill="#1b1b1b" cx="93" cy="52" r="4"/>
    <circle class="ns" fill="#ffffff" cx="70.5" cy="50" r="1.4"/><circle class="ns" fill="#ffffff" cx="94.5" cy="50" r="1.4"/>
    <rect fill="#a5d6a7" x="70" y="62" width="20" height="16" rx="5"/>
    <circle class="ns" fill="#2e7d32" cx="76" cy="71" r="2"/><circle class="ns" fill="#2e7d32" cx="84" cy="71" r="2"/>
    <rect fill="#7b1f2b" x="68" y="86" width="24" height="22" rx="7"/>
    <path class="ns" fill="#ef9a9a" d="M71 104 C74 96 86 96 89 104 Z"/>
    <path class="ns" fill="#ffffff" d="M74 86 L77 92 L80 86 Z"/>
    <circle class="ns" fill="#f48fb1" opacity="0.7" cx="56" cy="68" r="5"/><circle class="ns" fill="#f48fb1" opacity="0.7" cx="104" cy="68" r="5"/>
  </svg>`;
}

// 3. The red dragon: round face, tall topknot, big wings either side, snout
//    with nostrils, open mouth with a tooth, little arms and stubby legs.
function familyRedSvg() {
  const c = { body: "#e53935", shade: "#b71c1c", belly: "#ffcdd2", wing: "#ef5350", membrane: "#ff8a80", ink: "#4a1010" };
  const foot = (x, offset) => `<g class="d-leg" style="${delayed(offset)}">
      <path fill="${c.shade}" d="M${x - 8} 156 L${x + 8} 156 L${x + 7} 176 L${x - 7} 176 Z"/>
      <path fill="${c.shade}" d="M${x - 11} 176 C${x - 11} 170 ${x + 11} 170 ${x + 11} 176 L${x + 13} 181 L${x + 6} 179 L${x + 1} 182 L${x - 4} 179 L${x - 11} 181 Z"/></g>`;
  return `${svgOpen("family-red", [-30, -46, 280, 236])}
    <g class="f-wing-l"><path fill="${c.wing}" d="M72 86 C44 78 6 90 -28 128 C-14 128 -8 136 -10 146 C2 138 14 140 18 150 C24 138 36 134 46 138 C48 124 56 116 70 114 Z"/>
      <path class="ln" style="stroke:${c.shade};stroke-width:1.6" d="M72 88 C40 86 8 100 -26 128 M70 94 L-10 146 M70 102 L18 150 M70 108 L46 138"/></g>
    <g class="f-wing-r"><path fill="${c.wing}" d="M148 84 C166 58 196 26 232 -2 C232 14 226 24 216 30 C230 34 234 46 228 56 C216 52 206 56 202 66 C192 62 182 68 180 80 C168 78 158 84 152 96 Z"/>
      <path class="ln" style="stroke:${c.shade};stroke-width:1.6" d="M150 86 C172 60 200 30 230 0 M154 88 L216 30 M160 90 L202 66 M166 90 L180 80"/></g>
    ${foot(92, 0.5)}${foot(128, 0)}
    <g class="balloon">
      <path class="ln" style="stroke:#6d4c41;stroke-width:1.6" d="M114 14 C108 20 118 26 112 32 C108 36 110 38 110 40"/>
      <ellipse fill="#fdd835" style="stroke:#c49000;stroke-width:1.6" cx="114" cy="-14" rx="22" ry="27"/>
      <path fill="#fbc02d" style="stroke:#c49000;stroke-width:1.4" d="M109 15 L114 11 L119 15 Z"/>
      <ellipse class="ns" fill="#ffffff" opacity="0.6" cx="105" cy="-25" rx="5" ry="9" transform="rotate(-20 105 -25)"/>
    </g>
    <path fill="${c.body}" d="M66 70 C66 44 86 34 110 34 C136 34 154 44 154 70 L156 134 C156 156 136 162 110 162 C84 162 64 156 64 134 Z"/>
    <path class="ns" fill="${c.belly}" d="M84 120 C84 108 136 108 136 120 L136 144 C136 154 126 158 110 158 C94 158 84 154 84 144 Z"/>
    <path fill="#e91e63" d="M110 38 L101 33 L102 42 Z M110 38 L119 33 L118 42 Z"/><circle fill="#ad1457" cx="110" cy="38" r="2.4"/>
    <path fill="${c.body}" d="M66 92 C52 90 44 100 48 110 C52 118 62 118 68 112 Z"/>
    <path fill="${c.body}" d="M154 92 C168 90 176 100 172 110 C168 118 158 118 152 112 Z"/>
    <ellipse fill="#ffffff" cx="94" cy="64" rx="9" ry="12" transform="rotate(-12 94 64)"/>
    <ellipse fill="#ffffff" cx="126" cy="64" rx="9" ry="12" transform="rotate(12 126 64)"/>
    <circle class="ns" fill="${c.ink}" cx="95" cy="66" r="5"/><circle class="ns" fill="${c.ink}" cx="125" cy="66" r="5"/>
    <circle class="ns" fill="#ffffff" cx="97" cy="63" r="1.8"/><circle class="ns" fill="#ffffff" cx="127" cy="63" r="1.8"/>
    <ellipse fill="#ff8a80" cx="110" cy="88" rx="13" ry="10"/>
    <circle class="ns" fill="${c.shade}" cx="105" cy="88" r="2.4"/><circle class="ns" fill="${c.shade}" cx="115" cy="88" r="2.4"/>
    <path fill="${c.ink}" d="M94 104 C94 98 126 98 126 104 C126 118 118 124 110 124 C102 124 94 118 94 104 Z"/>
    <path class="ns" fill="#ef9a9a" d="M100 118 C104 112 116 112 120 118 C116 122 104 122 100 118 Z"/>
    <path class="ns" fill="#ffffff" d="M100 101 L103 108 L106 101 Z"/>
    <circle class="ns" fill="#ff8a80" opacity="0.8" cx="82" cy="84" r="6"/><circle class="ns" fill="#ff8a80" opacity="0.8" cx="138" cy="84" r="6"/>
  </svg>`;
}

const DRAFT_CSS = `
.d-wing { transform-box: fill-box; transform-origin: 40% 100%; animation: dflap var(--cycle) ease-in-out infinite; }
.d-wing.far { animation-delay: calc(var(--cycle) * -0.12); }
.d-leg { transform-box: fill-box; transform-origin: 50% 0; animation: swing-small var(--cycle) ease-in-out infinite; }
.d-tail { transform-box: fill-box; transform-origin: 100% 100%; animation: swing-tiny calc(var(--cycle) * 2) ease-in-out infinite; }
.d-breath { opacity: 0; animation: dbreath var(--event-len) ease-out var(--event-at) 1 both; }
.balloon { transform-box: fill-box; transform-origin: 50% 100%; animation: swing-tiny 1.6s ease-in-out infinite; }
.f-wing-l { transform-box: fill-box; transform-origin: 100% 40%; animation: fwl var(--cycle) ease-in-out infinite; }
.f-wing-r { transform-box: fill-box; transform-origin: 0% 60%; animation: fwr var(--cycle) ease-in-out infinite; }
@keyframes dflap { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(-0.45) skewX(-6deg); } }
@keyframes dbreath { 0% { opacity: 0; transform: translateX(0) scale(0.3); } 15% { opacity: 1; } 100% { opacity: 0; transform: translateX(70px) scale(1.4); } }
@keyframes fwl { 0%, 100% { transform: rotate(12deg); } 50% { transform: rotate(-20deg); } }
@keyframes fwr { 0%, 100% { transform: rotate(-12deg); } 50% { transform: rotate(20deg); } }
`;

// The original drawings, traced: their own lines, a pale fill and a white
// sticker border so they stand out on any dashboard.
const KID_ART = {"sideon":{"viewBox":[0,0,615,432],"ink":"#706f75","fill":"#e9e4f5","sticker":"M432 422C428 417 427 416 427 413C427 411 426 409 425 407L423 405L419 409C416 412 415 412 414 411C413 410 412 409 411 409C411 409 409 408 407 407C405 406 405 406 402 409C398 412 396 412 390 409C388 408 387 408 383 410L379 412L373 406C366 400 366 400 369 390C373 379 376 369 377 359C379 338 381 322 382 320C382 318 382 316 380 314C374 308 371 312 366 332C364 341 362 350 361 352C359 357 358 363 356 370C356 373 356 375 358 376C361 380 360 383 351 393C338 407 339 407 335 403C332 401 332 401 330 402C327 405 325 404 322 402C322 401 320 400 320 400C319 400 317 401 316 402C314 405 313 405 307 398C301 392 299 384 302 381C303 380 304 376 304 364C305 355 306 344 307 338C309 324 309 323 296 324C282 324 282 325 277 361C275 382 274 385 268 392C263 396 262 397 260 397C258 396 257 397 255 398C253 401 251 400 243 392C237 386 235 383 235 381C234 379 234 375 233 372C233 369 232 360 232 352L233 338L230 336L227 333L225 335C222 339 216 360 215 376C215 383 214 386 213 388C212 389 211 391 211 393C211 395 210 397 205 401L199 407L195 404C192 402 188 398 185 396L180 390L181 382C181 378 182 373 182 370C186 360 187 352 189 332C190 326 190 321 191 320C193 314 190 313 165 313C139 314 139 314 138 323C138 328 138 328 142 333C149 340 151 347 148 352C144 358 146 366 150 366C154 366 163 378 163 382C163 392 152 401 145 398C143 397 142 396 141 397C141 398 139 398 138 398C135 397 134 397 133 398C130 402 116 392 116 388C116 387 115 386 114 384L112 382L118 376C124 370 124 369 124 364C124 361 125 356 126 352C129 344 129 344 122 337L116 331L117 319L117 308L109 300C104 295 98 287 94 282C84 267 76 260 63 255C40 246 34 242 19 227C9 217 4 208 4 204C4 203 3 198 2 194C1 187 1 180 3 170C4 167 4 163 4 161C4 154 8 143 18 122C33 93 34 90 30 86L27 84L23 89C17 94 17 94 10 88C5 83 5 83 6 79C7 77 7 76 6 74C5 73 4 72 4 72C4 71 3 70 2 69C1 67 1 67 2 66C3 65 4 64 4 63C4 63 5 62 5 61C7 60 7 59 5 56C3 50 3 44 8 40C11 37 12 35 11 34C11 32 12 30 19 24L28 16L35 24C41 31 44 32 46 33C48 33 51 34 54 37C57 40 58 41 62 41C66 41 67 42 73 48C81 55 82 55 86 48C90 40 109 23 117 21C120 20 124 19 126 17C129 16 132 15 132 15C133 15 138 14 143 12C151 9 155 9 169 8L186 7L192 10C195 12 201 15 204 15C225 21 248 38 272 67L277 73L282 73C289 72 290 70 294 62C296 57 300 53 310 42C342 10 376 -1 408 11C409 12 415 14 421 16C435 21 453 34 453 39C453 42 447 51 442 57L436 62L413 63L391 63L388 66L385 68L387 71C389 72 391 73 395 73C404 75 414 77 420 79L425 81L429 78C435 72 441 73 451 80C459 85 462 85 468 78C494 47 500 45 520 55C526 58 533 62 536 64C541 66 547 67 549 65C549 64 550 64 552 64C553 64 556 63 559 62L563 60L568 65L573 71L569 75C561 83 562 86 574 99C580 104 585 111 586 112L587 115L582 121L577 126L570 119C562 112 558 111 552 116L550 118L553 121C554 123 556 124 557 124C559 124 562 127 566 130L572 137L567 142C562 147 561 147 560 146C558 145 552 144 537 144C513 143 512 143 497 133C483 124 485 124 462 145C455 151 455 151 453 149C452 147 452 147 448 150C446 153 445 153 444 151C442 150 435 156 435 159C435 160 434 162 432 164L429 166L432 169C435 172 438 173 447 171C450 171 452 171 455 172C459 173 459 173 462 171C464 169 464 169 466 171C468 172 471 173 474 173C477 174 481 175 484 176C488 178 489 178 492 177C494 176 495 176 497 177C499 178 499 178 501 177C504 174 504 174 510 180L515 186L514 190C513 193 512 195 512 196C511 197 511 198 511 199C512 200 502 209 495 215C491 218 490 218 487 218C483 217 482 217 480 219L478 221L489 232C501 244 504 249 500 253C498 255 500 260 503 264L505 266L515 257C526 246 528 246 534 251C541 257 550 255 561 244L567 239L573 239L578 240L585 234L592 227L597 232C602 238 602 238 601 241C598 245 581 261 579 261C578 261 574 261 572 261C567 261 567 261 562 266C550 277 542 279 534 273C527 268 529 267 515 281L502 294L510 302C520 311 522 312 532 308L538 306L543 309C547 311 551 314 554 317C557 319 560 321 560 321C565 321 575 301 575 293C575 289 576 289 595 271L600 266L605 271L610 277L604 284C598 289 597 291 596 296C594 308 585 324 576 334C565 345 562 345 553 338C551 335 546 332 543 330L538 328L533 329C521 333 519 333 507 321C502 317 497 312 494 311C492 311 489 308 486 306L482 302L479 305C477 307 475 310 474 312C472 319 474 393 477 398C479 402 476 408 468 416C460 425 460 425 454 419L450 415L444 421L437 427L432 422Z","body":"M435 419C434 417 433 415 433 413C433 410 432 409 428 404L423 399L419 403C416 406 415 406 414 405C413 404 412 403 411 403C411 403 409 402 407 401C405 400 405 400 402 403C398 406 396 406 390 403C388 402 387 402 383 404L379 406L376 403C372 400 372 399 375 390C379 379 382 369 383 359C385 338 387 322 388 320C388 317 379 306 376 306C370 306 364 316 360 332C358 341 356 350 355 352C353 357 352 363 350 370C350 373 350 375 352 376C355 380 354 383 346 392C339 400 338 400 334 397C332 395 332 395 330 396C327 399 325 398 322 396C322 395 320 394 320 394C319 394 317 395 316 396C314 399 313 399 310 395C307 392 306 383 308 381C309 380 310 376 310 364C311 355 312 344 313 338L315 328L310 322L305 317L296 318L286 318L281 323C276 329 275 333 271 361C269 384 266 392 260 391C258 390 257 391 255 392C254 393 253 394 252 394C249 394 241 385 241 381C240 379 240 375 239 372C239 369 238 360 238 352L239 338L233 333L227 327L222 332C219 336 217 339 216 342C212 353 210 366 209 376C209 383 208 386 207 388C206 389 205 391 205 393C205 395 204 397 202 398L199 401L193 396L186 391L187 383C187 378 188 373 188 371C192 360 193 353 195 332C196 326 196 321 197 320C198 318 197 317 193 312L188 307L165 307L143 308L138 313C130 320 130 326 136 333C143 340 145 347 142 352C138 358 139 361 144 367C147 370 150 372 150 372C154 372 157 377 157 382C157 391 151 395 145 392C143 391 142 390 141 391C141 392 139 392 138 392C135 391 134 391 133 392C131 395 122 392 122 388C122 387 121 386 120 384L118 382L124 376C130 370 130 369 130 364C130 361 131 356 132 352C135 344 135 344 128 337L122 331L123 319L123 308L115 300C110 295 104 287 100 282C89 266 76 254 63 249C41 240 34 236 22 224C15 216 10 208 10 204C10 203 9 198 8 194C7 187 7 180 9 170C10 167 10 163 10 161C10 154 14 143 24 122C40 91 40 91 33 83L27 78L23 82C18 88 17 88 13 85C11 83 11 82 12 79C13 77 13 76 12 74C11 73 10 72 10 71C10 71 9 70 8 69C7 68 7 68 8 66C9 65 10 64 10 63C10 63 11 62 11 61C13 60 13 59 11 56C9 50 9 44 14 40C17 37 18 35 17 34C17 32 18 30 22 27L28 22L35 30C41 37 43 39 46 39C48 39 51 40 53 43C57 46 58 47 62 47C66 47 67 48 73 54L80 60L85 55C88 53 91 49 92 48C95 41 110 29 117 27C120 26 124 25 126 23C129 22 132 21 132 21C133 21 138 20 143 18C151 15 155 15 169 14L186 13L192 16C195 18 201 21 204 21C225 27 239 37 269 70L277 79L282 79C289 78 296 71 300 62C308 45 335 24 361 15C373 11 394 12 408 17C409 18 415 20 421 22C435 27 447 35 447 39C447 41 442 51 439 54L436 56L413 57L391 57L385 63L379 68L384 74C389 78 390 79 395 79C404 81 414 83 420 85L425 87L429 84C435 78 441 79 451 86C461 93 461 92 483 67C496 53 503 52 520 61C526 64 533 68 536 70C541 72 547 73 549 71C549 70 550 70 552 70C553 70 556 69 559 68L563 66L565 68L567 71L562 75C555 83 556 86 568 99C581 112 582 114 579 118L577 120L570 113C561 105 558 105 549 113L544 118L550 124C553 128 556 130 558 130C559 130 561 131 563 133L566 137L564 139C561 141 561 141 560 140C558 139 552 138 537 138C513 137 512 137 497 127C483 118 485 118 462 139C455 145 455 145 453 143C452 141 452 141 448 144C446 147 445 147 444 145C442 144 429 156 429 159C429 160 428 162 426 164L423 166L429 172C435 178 437 179 447 177C450 177 452 177 455 178C459 179 459 179 462 177C464 175 464 175 466 177C468 178 471 179 474 179C477 180 481 181 484 182C488 184 489 184 492 183C494 182 495 182 497 183C499 184 499 184 501 183C507 177 511 187 506 196C505 197 505 198 505 199C506 200 505 201 495 209C491 212 490 212 487 212C483 211 482 211 477 216L472 222L483 232C495 244 498 249 495 253C492 256 494 260 500 266L505 272L515 263C526 252 528 252 534 258C541 263 550 261 561 250L567 245L573 245L578 246L585 240L592 233L594 235C597 239 595 242 587 249C581 255 580 255 572 255C567 255 567 255 562 260C550 271 542 273 534 267C527 262 529 261 511 278L496 294L507 305C520 318 522 318 532 314L538 312L543 315C547 317 551 320 554 323C561 328 560 328 568 321C575 314 581 300 581 293C581 290 582 289 590 281L600 272L602 274L604 277L598 284C592 289 591 291 590 296C588 306 579 324 572 331C564 339 561 339 552 330C544 324 539 321 533 323C521 327 519 327 507 315C502 311 497 306 494 305C492 305 489 302 486 300L482 296L476 302C471 306 469 309 468 312C466 319 468 393 471 398C473 401 470 407 465 413C460 419 460 419 454 413L450 409L443 415L437 421L435 419Z","lines":"M436 418C434 416 435 406 437 399C441 387 444 376 444 371C444 369 446 358 449 347C452 336 455 326 455 325C456 322 456 304 456 304C455 302 440 302 436 303C432 304 432 304 432 308C435 320 434 322 431 330C426 341 425 351 426 358C428 368 425 388 420 396C419 398 418 400 418 401C418 403 415 404 414 403C413 402 412 401 411 401C411 401 409 400 407 399C404 398 404 398 401 401C399 404 396 404 390 401C388 400 387 400 383 402C379 404 379 404 377 402C374 400 375 399 377 390C381 379 384 369 385 359C388 329 389 319 392 309C392 307 392 306 391 305C389 304 371 304 366 305L362 306L362 312C362 316 356 341 353 352C351 357 350 363 348 373C347 377 348 378 349 377C350 375 352 378 351 381C351 383 348 387 345 391C338 398 337 399 334 394L333 392L330 394C327 397 325 397 322 394C322 393 320 392 320 392C319 392 317 393 316 394C314 396 313 397 311 394C309 392 308 383 310 381C311 380 312 376 312 365C313 347 315 334 319 322C320 318 321 314 321 313C321 313 315 314 309 315C302 316 294 316 287 315C277 315 277 315 277 317C275 324 271 350 270 361C268 375 266 385 264 387C263 389 260 389 258 388C258 387 257 388 256 389C255 391 253 392 252 392C249 392 243 385 243 381C242 379 242 375 241 372C240 367 241 317 241 312C242 309 241 308 231 308C222 307 221 307 222 309C223 310 224 311 223 312C223 313 222 315 222 318C221 320 219 327 217 334C211 351 208 363 207 376C207 383 206 386 205 388C204 389 203 391 203 393C203 394 202 396 201 397C199 399 199 399 193 395L188 391L188 383C189 376 191 368 193 362C194 361 194 359 194 357C194 355 195 350 195 344C196 339 197 331 198 327C198 323 200 316 200 313L202 306L199 306C198 306 182 306 164 306L132 305L132 309C131 311 131 316 130 321L130 329L134 333C141 339 143 347 139 353C137 356 136 366 138 370C139 373 142 374 148 374C153 374 155 377 155 383C155 390 151 393 145 390C143 389 142 389 141 389C140 390 139 390 137 389C135 388 134 389 133 390C131 394 124 391 124 387C124 386 123 385 122 384C120 382 120 382 121 381C123 378 127 376 130 376C132 376 133 375 132 371C131 364 132 358 134 352C137 343 136 340 127 333C124 331 124 331 125 325C125 321 125 315 125 311L126 303L122 301C116 299 109 293 103 282C99 278 95 271 93 269C90 266 88 263 87 262C85 259 70 249 63 247C41 238 33 233 23 223C1 199 2 172 26 122C40 95 40 94 40 85C39 74 37 71 30 71C30 71 27 74 24 78C19 85 17 86 14 84C14 83 14 81 15 77C18 69 18 69 13 69C8 70 6 68 10 65C11 64 13 63 14 63C16 63 16 62 15 59C14 57 12 54 11 51C10 46 10 46 11 44C13 42 13 42 17 44C19 44 21 45 22 45C22 45 21 42 20 38C19 32 20 28 23 29C23 30 24 29 24 29C24 28 25 27 26 26C28 24 28 24 31 28C33 30 34 33 34 34C34 34 35 36 36 38C37 40 38 41 38 42C37 43 39 42 41 42C48 39 53 42 53 48C53 51 54 52 56 50C57 48 66 49 68 51C72 54 72 56 67 72C67 74 67 74 71 75C76 78 78 80 77 83C77 85 76 87 76 88C76 88 75 90 75 92C74 95 74 95 78 95C80 96 83 97 84 99L86 101L84 105C83 107 81 110 80 113C76 118 76 118 81 117C83 117 85 117 86 118C88 120 88 120 84 125C81 130 81 130 83 131C85 133 85 133 78 141C72 147 71 148 73 149C74 149 75 151 76 151C77 153 77 153 70 163L68 166L73 166C82 165 83 167 76 177C72 184 72 185 76 185C80 185 81 187 80 191C78 195 77 202 79 202C79 202 80 202 81 201C85 199 87 202 87 209C87 216 88 215 93 202C98 191 105 178 110 170C114 164 117 161 123 157C129 153 138 145 138 144C138 143 137 142 135 141C133 140 129 135 126 131C122 127 117 120 113 117C106 108 102 102 95 85C90 73 90 72 90 64C90 55 92 48 97 43C100 39 113 30 117 29C120 28 124 27 126 25C129 24 132 23 132 23C133 23 138 22 143 20C151 17 155 17 169 16L186 15L192 18C195 20 201 23 204 23C219 27 233 35 247 49C256 57 270 73 272 78L273 81L283 81C288 80 293 80 293 79C293 79 296 74 300 67C305 57 306 54 314 46C327 34 343 23 361 17C374 12 394 14 410 20C412 21 419 23 424 25C433 28 444 35 445 38C445 40 440 50 438 53C436 54 433 55 414 55C392 55 391 55 384 57C381 59 375 61 372 62C367 63 356 69 350 73C347 75 340 85 340 86C340 87 371 86 375 85L378 84L374 84C372 84 369 84 368 83C366 83 363 83 360 84C356 85 354 85 353 83C350 81 354 79 363 78C375 78 409 83 420 87L425 89L429 86C435 80 442 81 450 87C460 95 466 92 477 77C484 68 490 62 496 59C503 56 507 56 520 63C526 66 533 70 536 72C541 74 547 75 549 73C549 72 550 72 552 72C553 72 556 71 559 70C562 68 563 68 564 69C565 71 564 71 562 73C560 75 558 76 557 76C556 76 556 78 556 85C557 98 558 99 563 100C568 101 569 101 572 105C578 112 580 115 578 117C576 118 576 117 572 112C569 107 567 106 564 105C559 104 553 106 546 111C540 115 539 115 535 114C529 113 527 112 520 107C503 93 494 93 480 105C471 111 468 114 465 115C462 115 462 116 463 118C463 120 463 121 462 121C461 122 461 123 462 124C464 128 468 126 475 120C482 113 486 112 493 117C495 118 499 121 501 123C509 128 517 130 531 130C550 130 559 132 562 134C564 136 564 137 563 138C561 139 561 139 560 138C558 137 552 136 537 136C513 135 512 135 497 125C485 117 484 117 476 124C469 131 466 133 462 131C459 128 459 128 459 135C457 146 453 145 453 134C453 128 453 128 451 128C449 128 448 129 448 133C447 136 447 139 448 140C448 144 446 146 443 143C442 141 442 139 442 134L442 127L439 127C436 127 434 128 436 130C437 130 436 148 435 150C433 151 430 149 430 146C430 143 427 154 427 158C427 162 424 165 422 163C421 162 420 160 420 158C419 155 418 154 417 155C416 155 415 154 414 153C412 151 412 151 411 155C410 158 409 160 408 161C406 163 403 159 403 156C403 153 403 153 402 154C401 155 400 155 399 154C399 153 398 154 396 156C394 159 393 159 392 158C391 157 390 158 389 160C387 165 385 164 382 159C377 149 376 148 375 155C374 160 372 162 370 162C369 161 367 162 366 164C364 166 364 166 366 165C367 164 369 164 370 165C372 166 376 171 375 173C375 175 377 175 380 173C388 167 397 167 405 173C407 174 410 176 411 176C412 176 413 177 414 177C415 178 416 179 417 178C419 178 422 178 424 179C427 180 429 180 429 179C430 179 432 179 434 179C437 180 440 180 444 179C449 179 452 179 455 180C459 181 462 181 462 180C460 178 464 177 467 179C468 180 471 181 474 181C477 182 481 183 484 184C488 186 489 186 492 185C494 184 495 184 497 185C499 187 499 187 501 185C502 183 504 182 506 184C507 186 506 192 504 196C503 197 503 198 503 199C504 199 503 201 501 202C500 203 497 205 495 207C491 210 490 210 486 209C484 209 480 208 477 207C474 205 473 205 469 206C461 209 455 209 444 206C437 204 432 203 431 203C428 203 426 201 427 200C427 198 423 195 419 195C416 194 416 194 418 195C423 198 423 198 422 200C420 202 419 201 413 199C409 197 408 197 405 198C400 199 391 199 388 197C386 197 386 197 387 199C388 200 390 202 391 202C392 202 395 203 397 205C399 208 401 209 403 209C406 209 413 212 415 214C416 215 418 217 420 218C423 219 423 219 425 218C427 216 427 216 433 219C438 223 438 223 441 221C443 220 443 220 446 222C448 224 451 225 451 225C456 224 459 225 462 228C466 232 469 233 471 231C476 227 491 238 493 247C494 251 494 251 493 253C491 254 491 255 492 260C493 262 494 265 494 266C495 268 496 269 497 274C497 277 498 278 501 278C503 278 504 277 509 272C523 255 527 253 534 259C541 265 550 263 561 252L567 247L573 247C580 248 584 246 587 240C590 235 591 235 593 236C595 239 592 243 586 248C581 253 580 253 572 253C567 253 567 253 562 258C556 263 546 269 542 269C540 269 537 268 535 266C532 264 530 262 529 262C528 261 521 263 520 266C518 269 510 278 506 281C501 285 499 285 495 280L491 276L489 281C488 286 488 287 489 291C491 296 491 297 495 298C498 299 502 302 506 306C519 319 522 320 532 316L538 314L544 317C547 319 551 322 554 324C560 329 562 330 566 329C571 326 583 301 583 293C583 290 584 289 591 282C599 275 600 274 601 276C602 277 601 278 596 283C591 288 589 290 589 292C589 300 578 323 571 330C564 337 561 337 552 328C550 327 546 324 543 322C538 320 538 320 533 321C521 325 518 324 508 314C503 309 498 305 494 304C490 301 488 299 486 297L484 293L481 296C479 297 476 299 474 300C471 301 470 302 468 308L465 315L466 343C466 373 467 395 469 398C471 402 463 416 460 416C458 416 455 413 455 411C455 410 453 408 450 407C447 406 444 404 444 403C442 401 441 404 441 411C441 416 438 420 436 418ZM463 398C462 391 460 364 460 355C460 350 460 344 460 341L458 336L454 352C452 360 450 370 449 374C449 377 448 384 446 388L444 397L446 399C450 402 452 402 454 399C455 397 455 397 457 399C458 400 460 402 460 404L461 408L463 405C464 403 464 401 463 398ZM400 395L403 392L408 394C411 395 413 396 414 395C419 393 422 370 420 358C419 349 420 340 425 330C428 323 429 318 427 312C426 307 426 307 422 308C416 311 407 311 403 310C400 310 398 309 398 309C397 310 394 331 393 346C391 365 389 373 385 386C381 397 381 398 384 396C387 394 387 394 391 396C397 399 397 399 400 395ZM336 388C338 391 339 391 339 389C340 388 340 387 340 387C340 386 332 384 326 383C320 383 319 383 317 386C315 388 315 388 317 387C319 386 319 386 323 388L326 391L330 388L333 386L336 388ZM256 379C257 379 258 380 259 381C261 382 261 382 261 380C261 379 261 378 262 376C262 374 262 374 257 376C254 376 252 377 252 377C252 377 251 378 250 379C249 381 249 381 250 382C251 384 251 384 253 381C254 380 256 379 256 379ZM201 379C201 368 203 358 211 334C213 327 215 318 216 315C217 312 218 310 218 309C220 308 218 307 213 307L207 307L205 319C204 325 203 333 203 336C201 346 198 365 197 370C194 379 194 381 196 382C200 384 201 383 201 379ZM346 355C348 346 351 335 352 330C354 325 355 319 356 315L356 309L353 309C352 310 345 310 339 311L328 311L326 317C326 321 324 325 323 328C322 334 320 343 319 352C319 356 319 364 318 368L318 378L325 378C328 378 334 379 336 379L340 381L341 376C342 373 344 364 346 355ZM255 370C257 370 259 369 261 369C263 369 263 369 263 361C264 353 268 325 270 321C270 319 271 317 270 316C270 314 269 313 259 311C253 310 248 309 248 310C247 310 246 365 247 370L247 375L249 373C251 372 253 371 255 370ZM319 308C325 307 335 306 340 306C351 305 356 304 359 300C361 297 363 296 365 298C366 299 368 300 375 299C380 299 386 299 388 300C392 301 394 300 395 300C396 299 399 300 399 303C399 305 407 306 413 305C420 304 426 301 426 300C426 299 427 297 429 296C431 293 432 293 433 294C435 295 435 295 433 297C432 299 432 299 434 298C437 297 446 297 460 297C462 297 463 297 463 295C463 294 464 291 465 289C468 285 470 286 469 292L469 296L473 294C479 292 481 291 484 280C488 269 488 264 486 256L484 250L472 250C462 250 460 250 452 247C444 244 442 244 429 244C411 244 408 243 391 235C375 227 372 225 374 223C375 222 378 223 389 229C408 238 407 238 429 239C446 240 449 240 453 242C459 245 477 247 481 245C483 245 484 245 485 245C487 246 487 246 486 243C483 239 476 235 471 237C466 238 467 239 462 234C457 230 457 230 454 231C452 232 451 231 447 229C443 226 442 226 440 227C438 228 437 228 433 226C428 223 428 223 425 224C421 225 421 225 417 222C411 217 406 215 403 215C400 215 398 214 395 211C393 209 391 207 390 207C389 208 387 207 385 205L382 201L380 204C378 206 376 206 373 206C371 206 369 207 368 208C368 209 366 210 366 210C364 210 356 200 353 195C351 188 350 187 346 187C344 187 343 187 342 187C342 188 341 188 340 188C339 188 338 189 338 193C336 205 336 206 332 210C328 215 325 214 319 208C313 202 312 198 312 182C312 166 313 160 318 156C320 154 321 154 323 155C324 156 324 157 322 159L320 161L323 161C332 164 338 171 338 178C338 181 338 182 339 182C340 181 341 182 342 182C342 182 344 183 346 182C349 182 350 182 349 179C349 177 348 175 346 173C342 169 341 164 341 159C342 156 341 155 339 152C337 150 333 144 331 140C327 131 327 131 327 122C327 114 327 112 326 113C325 114 324 113 322 112C320 110 318 109 318 109C316 109 316 112 317 114C319 117 316 119 313 116C310 113 307 114 307 118C308 122 306 124 303 120C302 119 301 117 300 116C299 115 298 114 299 113C299 111 299 109 298 108C297 107 297 106 299 105C301 103 301 103 303 106C306 111 309 111 308 106C308 102 310 100 312 103C314 105 315 106 315 103C314 101 317 98 319 99C320 101 320 99 318 97C316 95 319 92 322 94C323 95 323 95 323 94C323 93 324 92 325 91C326 89 326 89 320 88C317 87 311 86 305 86C296 86 295 86 295 88C296 89 295 90 295 91C291 93 284 90 286 87C287 86 287 86 282 86C278 87 269 87 262 88C252 88 244 89 236 91C230 92 223 93 221 94C214 95 203 100 198 104C195 106 190 110 186 112C183 115 176 119 172 123C168 126 161 131 156 134C152 136 148 139 147 140C147 141 148 142 150 144C153 146 153 147 152 148C150 149 149 149 146 147L142 145L138 150C136 153 130 158 126 161C117 167 114 170 106 186C100 196 95 210 96 211C97 212 96 214 93 217C89 222 87 229 86 240C85 251 86 253 92 257C95 259 98 261 99 261C100 261 101 262 102 262C103 264 100 267 97 266C96 266 97 267 100 271C102 273 106 278 108 282C114 291 116 293 121 296L126 298L128 296C130 294 130 294 131 295C132 296 133 297 133 298C133 299 150 300 180 300C201 300 203 300 204 298C206 297 206 297 208 299C210 301 211 301 224 302C238 303 239 303 241 301L243 298L245 301C248 304 251 305 264 307C270 308 271 308 272 307C274 306 274 306 276 308C280 311 298 311 319 308ZM262 277C261 275 261 275 263 271C266 265 267 264 269 266C270 268 270 268 269 270C268 272 267 274 267 275C267 278 265 279 262 277ZM179 277C177 274 181 272 190 272C196 271 198 271 199 272C201 274 199 276 192 276C190 277 186 277 184 278C181 278 180 278 179 277ZM350 273C341 265 341 248 350 244C356 242 358 243 362 247L366 250L366 258C366 262 366 266 367 267C368 268 368 268 367 269C366 270 366 271 365 271C365 270 364 272 362 273C358 277 355 277 350 273ZM220 273C218 273 214 272 212 271C209 270 204 268 201 266L195 262L197 260L199 258L201 260C203 263 210 265 218 267C224 269 228 271 226 273C225 274 224 274 220 273ZM359 268C359 268 358 265 356 264C354 260 353 260 356 258C357 257 357 257 359 258C360 259 360 259 360 255C360 251 359 250 357 250C352 248 351 250 350 257C350 263 352 268 354 269C357 270 359 270 359 268ZM259 267C257 265 258 253 260 250C262 246 264 249 263 258C263 268 262 270 259 267ZM81 240C82 235 82 229 83 228C83 226 83 226 79 226C72 226 64 222 60 218C56 213 47 196 44 186C41 179 40 166 40 157C41 148 44 141 50 133C61 119 66 106 63 92C60 82 59 79 54 74C52 72 48 67 46 63C41 54 38 52 35 55C33 57 33 57 32 56C30 55 30 55 28 56C28 57 27 57 27 56C27 55 25 58 25 60C25 64 27 65 29 62C32 60 32 60 34 61C34 62 35 63 35 64C35 65 36 66 37 68C44 72 47 84 45 94C44 96 39 108 34 119C18 152 12 171 13 188C15 213 28 228 59 239C64 241 71 245 74 246C77 248 80 250 80 250C80 250 81 246 81 240ZM330 243C323 237 323 224 329 218C333 215 336 215 340 219C344 223 343 237 338 243C334 247 334 247 330 243ZM223 241C220 240 217 238 216 238C214 238 212 236 210 234C209 232 208 231 206 231C204 231 201 230 199 228C197 226 195 225 194 226C193 226 191 225 187 220C182 215 182 215 184 213C185 211 185 211 187 213C192 220 193 221 195 220C196 220 198 221 200 223C203 225 205 226 207 226C209 226 211 227 213 229C214 231 216 233 217 233C218 233 221 235 224 237C228 240 229 241 228 243C226 244 227 244 223 241ZM336 226C337 227 336 223 335 222C333 221 331 223 331 226C331 229 331 229 333 227C334 227 335 226 336 226ZM152 225C151 224 149 222 148 220C146 215 147 216 144 217C142 218 141 218 140 217C139 215 139 215 141 213C143 211 144 210 143 209C142 207 142 206 143 205C145 204 145 204 147 206C149 209 150 210 153 207C155 206 156 205 154 204C152 201 155 198 157 201C160 203 160 202 158 196C156 192 156 192 157 190C159 189 159 189 161 192C163 194 164 197 164 197C164 198 164 199 165 199C165 198 166 197 165 196C165 193 167 190 169 192C170 193 172 193 172 193C173 192 174 193 175 194C176 195 176 196 174 198L171 200L174 203C176 205 177 206 176 207C175 208 174 208 171 205C167 201 166 202 169 208C170 212 171 213 170 214C168 215 164 211 163 208C163 207 160 208 157 211L151 215L154 220C156 223 157 225 156 226C154 227 154 227 152 225ZM227 223C225 219 226 215 229 217C229 218 230 217 232 215C234 211 232 208 229 208C226 208 224 205 226 204C228 201 230 202 235 206C240 210 240 212 234 219C230 224 229 225 227 223ZM82 214C82 206 82 206 79 207C75 208 73 204 73 199C73 196 74 193 74 192C75 190 73 189 70 189C65 189 65 187 69 179C72 176 74 172 74 172C74 171 71 171 68 171C58 172 57 171 64 162C68 159 70 156 70 155C70 155 68 156 66 156C64 157 63 157 62 156C60 155 61 154 66 147C71 141 72 140 71 138C70 137 70 136 73 133C74 131 77 128 78 126L80 123L78 124C75 124 71 122 71 119C71 118 73 115 74 112C76 110 78 106 79 104L81 101L77 100C75 100 72 99 71 98L69 96L69 99C71 107 63 126 54 135C42 149 43 172 56 199C59 207 63 214 64 215C65 216 67 217 77 220C81 222 81 221 82 214ZM244 216C242 213 242 213 243 212C244 210 245 210 245 211C247 212 249 208 249 204C249 202 248 202 243 201C240 200 236 194 238 192C239 191 240 190 240 191C241 191 243 184 243 180C243 176 242 175 241 178C240 181 237 182 236 181C233 179 234 178 238 174C242 169 245 169 247 172L249 174L252 172C255 170 255 170 257 171C261 174 262 176 262 182C262 187 262 188 265 191C269 194 269 200 265 208C261 217 260 218 257 215C255 212 255 212 257 211C260 209 262 204 262 199C262 194 262 194 259 194C258 194 256 195 255 195C254 196 254 196 253 195C250 193 251 191 254 188C256 186 257 178 255 177C254 176 249 180 249 183C249 184 248 187 247 190C246 193 246 195 246 195C249 195 255 201 255 204C255 207 252 213 250 216C247 219 247 219 244 216ZM275 211C273 209 273 208 275 207C277 205 279 196 279 189C279 187 273 184 270 185C267 186 267 184 267 178C267 170 266 168 263 170C261 172 261 172 260 170C259 169 259 168 262 166C265 162 267 162 270 165C272 167 272 170 273 174C273 179 274 179 277 180C283 182 285 186 285 192C283 202 282 208 280 210C277 214 277 214 275 211ZM289 211C288 209 288 209 289 207C291 204 292 189 291 185C291 183 289 180 288 179C287 177 287 177 285 179C283 181 283 181 281 180C280 178 280 176 280 170C280 166 280 162 279 162C279 162 278 162 277 163C274 165 272 161 275 159C280 154 286 157 286 165C286 170 286 170 291 175C297 181 297 182 297 194C296 207 292 215 289 211ZM330 204C331 202 331 194 331 187L332 173L329 170C325 168 321 166 320 168C318 169 317 177 318 180C319 181 318 182 318 183C317 184 318 198 320 202C323 208 329 209 330 204ZM221 202C219 200 219 200 220 199C221 198 222 197 222 198C223 198 227 191 227 188C227 186 226 185 225 184C223 184 222 183 222 182C221 181 223 178 225 178C227 178 233 185 233 187C233 190 229 198 226 201C223 205 223 205 221 202ZM378 199C380 198 380 196 377 196C375 196 373 198 373 199C374 201 375 201 378 199ZM325 198C322 194 321 181 323 179C326 177 328 180 329 189C330 199 329 202 325 198ZM129 194C128 192 128 191 135 183C138 180 140 179 141 180C142 181 141 182 138 186C136 188 133 192 132 193C131 195 130 195 129 194ZM471 189C470 186 467 185 466 185C466 186 472 191 473 191C473 191 472 190 471 189ZM480 188C480 188 478 187 477 186C475 186 475 186 476 187C477 188 478 189 479 189C481 189 481 189 480 188ZM181 179C179 177 177 174 175 172C174 169 172 168 170 168C167 168 167 169 169 175C171 179 172 180 171 181C169 182 166 180 163 174C162 172 160 169 159 168C158 168 157 166 157 166C158 165 157 163 156 162C155 160 155 159 157 157C160 155 162 156 161 159C161 162 162 163 166 163L170 162L168 158C167 154 167 154 168 152C170 151 172 153 174 158C175 160 175 161 179 161C185 161 185 161 182 156C180 152 180 152 181 150C183 148 186 150 186 153C186 154 187 156 188 157C190 160 191 160 195 159L200 158L197 154C195 150 194 149 197 147C198 145 200 147 201 150C201 151 202 153 203 155C204 157 205 157 206 156C209 154 212 157 210 159C208 161 211 165 217 169C221 171 221 171 220 173C218 175 216 173 208 167L204 163L199 164C197 165 194 165 194 166C194 166 195 167 197 169C199 173 199 173 198 175C197 176 196 175 192 171C189 167 188 166 186 166C185 167 183 167 182 167C178 167 178 168 183 175C186 180 187 181 186 182C185 183 183 182 181 179ZM395 181C397 180 396 179 392 179C387 178 385 181 389 181C393 182 393 182 395 181ZM353 167C353 166 352 167 351 168C349 169 349 170 350 171C351 172 352 172 353 170C353 169 354 167 353 167ZM362 167C363 167 362 166 360 165C359 164 358 164 358 166C358 167 361 169 362 167ZM218 164C213 160 206 147 208 144C209 142 210 142 212 146C213 148 214 149 216 149C221 149 222 148 221 144C220 141 220 141 221 139C223 137 226 139 227 143C227 146 228 147 231 145C232 144 232 144 231 141C229 138 229 137 230 136C232 134 233 135 235 138C238 142 238 143 241 141C242 139 242 139 240 137C238 135 238 134 240 133C241 132 242 132 246 136C248 138 250 141 250 141C250 142 251 143 252 144C253 146 253 146 252 148C250 149 250 149 248 147C246 145 245 144 243 145C241 147 241 147 242 148C244 151 240 153 238 151C236 149 235 149 232 150C231 152 231 152 233 154C235 156 235 157 234 158C232 159 232 159 229 156C226 153 225 153 221 154C216 155 216 156 221 161C223 164 224 165 223 166C221 167 220 166 218 164ZM353 160C354 160 355 159 356 158C356 157 357 156 358 156C359 156 360 157 360 158C362 160 364 161 365 158C365 157 366 155 368 154L370 151L363 152C360 152 356 153 354 153C353 154 351 154 350 154C348 154 347 155 347 158C346 162 348 164 350 161C351 161 352 160 353 160ZM388 149C390 147 390 147 392 148C393 150 394 150 398 146C401 143 401 143 400 141C398 140 394 141 384 145C379 147 379 146 382 150C384 153 385 154 385 152C385 151 387 150 388 149ZM355 146C358 144 364 132 364 128C365 108 359 93 351 93C349 93 347 93 346 94C346 95 345 95 343 95C339 95 334 108 333 121C333 131 333 131 336 138C342 149 343 149 348 149C350 148 354 147 355 146ZM371 145C373 145 377 143 379 142C382 140 389 137 397 135C404 134 411 131 413 130C415 128 420 126 424 124C430 122 431 122 443 122C455 122 455 122 454 120C453 118 453 117 454 116C455 115 456 114 456 114C456 112 447 104 446 104C446 104 441 102 436 100L427 95L424 97C423 99 422 99 421 98C420 97 420 95 420 95C421 94 420 93 419 93C419 92 418 92 418 93C421 97 401 97 389 93C383 91 375 91 366 92L361 92L364 96C367 100 368 105 370 116C371 127 370 132 366 141L362 147L365 147C366 146 369 146 371 145ZM346 143C343 139 343 134 344 124C345 119 346 111 346 106C348 96 350 92 352 95C354 96 354 98 352 106C349 132 349 134 350 138C352 141 352 142 351 144C349 146 349 145 346 143ZM263 140C261 137 260 136 258 136C254 136 252 134 255 131C257 130 258 129 257 127C256 125 256 125 257 123C259 122 259 122 261 125C264 130 268 130 266 125C265 124 265 123 266 121C267 120 268 120 270 123C272 126 273 126 274 125C276 124 276 122 276 121C277 119 277 119 267 119C265 118 262 118 261 118C261 117 255 117 249 116C240 116 237 116 236 114C235 113 233 113 231 113C227 113 221 106 224 103C225 102 225 102 228 104C229 107 230 107 231 106C233 104 236 105 238 108C239 110 241 110 246 111C257 111 260 112 261 112C261 113 263 113 266 113C268 113 271 113 272 114C273 115 275 115 277 114C280 112 280 112 282 114C283 116 284 116 285 115C285 114 286 114 287 114C287 115 289 114 291 114C295 113 297 115 294 117C292 119 292 119 296 124C299 127 300 128 299 130C298 131 297 130 293 126C288 121 287 121 286 123C284 124 284 125 286 127C287 129 288 131 289 132C290 133 290 134 288 135C287 136 286 136 284 133C282 132 281 130 280 129C280 127 279 127 277 129C275 131 275 131 276 133C278 136 278 136 277 138C276 139 275 139 273 136C271 134 270 133 268 134L266 135L268 138C269 140 270 141 269 142C267 144 266 143 263 140ZM146 135C148 134 153 130 157 128C161 126 167 121 171 118C179 111 199 98 206 94C218 88 244 82 259 82L268 82L265 78C259 67 244 52 233 43C222 36 217 33 205 30C200 28 194 26 191 24L186 21L170 21C162 22 153 23 150 23C148 24 142 26 138 27C134 28 129 30 126 31C124 32 120 34 118 34C110 37 102 44 98 50C93 61 94 68 102 86C108 100 112 108 118 114C120 117 125 122 128 126C132 131 140 139 142 139C142 139 144 137 146 135ZM331 102C333 99 335 95 336 94C337 92 337 92 332 91C328 90 328 90 329 92C329 94 329 96 328 97C326 99 326 100 328 102C330 104 330 105 329 106C328 107 327 107 325 105C322 102 321 105 325 108C328 112 328 112 331 102ZM471 106C477 102 477 101 473 99C467 97 464 98 459 101C454 105 454 104 457 107C460 110 465 110 471 106ZM546 105C549 103 553 101 553 101C554 101 554 100 553 100C552 99 551 94 551 89C551 84 550 80 550 79C549 79 547 82 543 87C531 101 527 101 510 84C507 81 504 78 503 78C502 78 494 85 491 89L489 92L494 91C501 90 509 92 519 100C526 106 533 109 538 109C539 109 542 107 546 105ZM279 105C277 103 279 102 283 101C285 101 290 100 294 98C300 95 303 94 304 95C306 97 305 98 295 103C285 107 281 108 279 105ZM159 98C158 96 155 92 153 90C151 89 150 87 151 87C152 86 151 82 150 80C148 78 147 71 149 62C149 57 150 56 154 53C159 49 165 47 170 48C175 49 180 54 186 62C191 68 191 69 189 70C188 71 187 72 186 72C185 72 185 73 186 74C186 78 183 80 176 81C170 82 170 82 170 85C170 88 166 93 163 93C162 93 162 93 164 97C166 99 166 100 165 102C163 104 162 103 159 98ZM455 98C457 98 456 97 451 94C442 88 438 86 434 88C431 90 431 91 434 93C447 99 451 100 455 98ZM488 86C500 72 504 70 510 78C512 80 516 84 520 87C529 94 532 94 538 86C542 80 543 79 540 79C539 79 530 74 513 65C508 62 506 62 503 62C497 63 490 68 486 74C483 77 479 82 476 86C472 89 470 92 470 92C472 93 476 95 478 95C480 95 482 93 488 86ZM70 89C71 87 71 85 72 83C72 82 71 81 68 80L64 78L66 83C67 86 68 89 68 90C68 93 70 92 70 89ZM410 90C404 89 389 86 388 86C387 86 388 87 389 87C393 89 404 91 409 91L414 91L410 90ZM164 84C165 80 169 77 175 75C179 75 179 75 179 72C178 70 178 69 180 68C182 66 182 66 179 61C175 56 175 56 176 60C176 64 173 68 169 68C163 68 160 60 164 55C166 53 162 54 158 56C155 57 154 60 156 59C158 59 162 63 163 69C165 75 163 79 158 78C155 77 155 77 156 79C156 80 156 81 157 82C158 86 159 87 162 87C163 87 164 86 164 84ZM336 85C336 82 341 75 346 70C355 62 362 59 382 53C393 49 394 49 415 49L434 49L436 46C440 40 440 39 434 35C420 27 385 18 374 20C356 22 336 32 320 47C313 54 312 55 306 67L299 80L308 80C313 81 321 82 326 83C336 86 337 86 336 85ZM62 72C62 72 63 69 64 65C66 56 66 55 63 54C60 54 50 58 50 59C50 61 56 70 58 71C61 73 62 73 62 72ZM21 51C18 49 17 50 18 53C19 56 19 56 21 55C22 53 22 53 21 51ZM359 52C355 48 355 48 357 46C358 45 359 43 359 39C360 32 363 27 368 24L372 22L376 24C385 28 390 41 384 47C382 48 382 48 381 47C379 46 379 46 377 48C375 51 374 51 372 51C370 50 369 50 369 51C369 53 366 56 364 56C364 56 361 54 359 52ZM47 50C48 46 48 46 45 46C44 46 42 46 41 47C39 48 39 48 43 51C45 53 47 55 47 55C47 55 47 53 47 50ZM375 40C377 39 378 39 379 40C381 41 381 41 381 39C381 38 381 36 380 35L379 32L374 35C372 37 370 38 370 39C369 39 368 40 367 39C365 39 365 39 365 41C365 43 365 44 367 43C368 43 370 43 371 44C372 45 373 44 373 43C373 42 375 41 375 40ZM372 30C374 29 374 29 373 28C371 28 367 30 367 32C367 33 367 33 369 32C370 31 371 30 372 30Z"},"treedragon":{"viewBox":[0,0,309,372],"ink":"#698b94","fill":"#d7f0c8","sticker":"M81 363L78 359L77 339C77 322 77 317 75 309C72 294 71 284 72 277C73 269 74 269 48 270L26 270L21 274L17 278L12 274C9 270 8 269 9 267C9 265 9 263 7 262C6 260 6 260 9 257C12 253 18 236 16 234C15 234 15 230 16 230C16 230 16 224 16 218C17 206 21 189 25 179C29 170 29 166 27 164C26 162 26 162 32 155C36 151 40 145 43 139C49 129 55 120 69 105C82 90 92 77 91 76C91 74 100 65 101 66C101 67 105 64 109 60C113 56 118 51 120 50C123 48 130 40 137 30C149 14 162 5 170 7C183 11 207 51 217 86C219 92 222 103 224 110C230 127 233 138 234 142C236 155 246 184 254 203C256 208 259 216 261 221C263 226 266 235 268 240C270 245 273 253 275 257C282 275 282 275 291 277C295 278 297 279 300 283L304 287L300 292L295 296L288 294C246 282 217 276 214 278C213 279 209 284 205 289C201 295 196 301 194 303C193 305 191 307 191 308C191 310 185 317 177 324L169 332L161 325C151 314 151 309 157 284C160 270 160 270 145 269C132 269 134 267 125 288C122 298 117 309 114 314C112 319 108 328 106 333C100 349 95 358 90 363L85 367L81 363Z","body":"M83 361C82 359 82 357 81 339C81 322 81 317 79 309C76 294 75 284 76 277C77 271 77 271 74 268L70 265L48 266L26 266L21 270L17 274L14 272C12 270 12 269 13 267C13 265 13 263 11 262C10 260 10 260 13 257C16 253 22 236 20 234C19 234 19 230 20 230C20 230 20 224 20 218C21 206 25 189 29 179C33 170 33 166 31 164C30 162 30 162 36 155C40 151 44 145 47 139C53 129 59 120 73 105C86 90 96 77 95 76C95 74 99 70 101 70C101 71 104 69 106 66C109 64 114 59 118 55C126 49 132 41 141 30C161 4 172 4 189 32C202 53 207 66 213 86C215 92 218 103 220 110C226 127 229 138 230 142C232 155 241 184 250 204C253 209 255 215 255 216C257 221 262 236 267 247C270 253 273 262 275 266C278 275 282 279 290 281C294 282 297 283 298 285L300 287L298 290L295 292L288 290C262 283 243 278 231 275L216 273L212 276C210 278 205 284 201 290C197 295 192 301 190 303C189 305 187 307 187 307C188 308 181 317 175 322L169 328L163 323C156 314 155 307 161 284L163 273L160 269C156 266 156 266 145 265L134 265L131 268C129 270 126 277 121 288C118 298 113 309 110 314C108 319 104 328 102 333C96 347 91 358 88 361L85 363L83 361Z","lines":"M84 360C84 359 84 350 83 338C83 320 83 317 81 306C76 286 77 275 82 264C82 262 82 262 75 262C72 263 58 263 45 264L21 264L20 267C20 271 17 273 15 271C14 270 14 269 15 267C15 265 15 263 13 262C12 260 13 257 15 258C17 258 23 235 22 234C21 234 21 231 22 229C22 229 22 226 22 224C22 211 26 193 33 173C36 163 36 164 35 164C35 165 34 164 33 163C32 162 32 161 34 160C40 155 43 151 48 141C55 128 61 120 75 105C88 90 98 77 97 76C97 75 99 72 101 72C101 73 103 71 105 69C107 67 113 62 118 57C127 50 134 42 143 30C149 22 158 14 162 13C171 11 177 15 187 32C200 53 205 66 211 86C213 92 216 103 218 110C224 127 227 138 228 142C230 155 240 184 248 203C250 208 253 216 255 221C257 226 260 235 262 240C264 245 267 253 269 257C271 261 273 268 275 272L278 280L287 282C297 285 299 286 297 289C295 290 295 290 288 288C254 278 232 273 216 271C213 271 212 272 201 287C188 304 188 305 186 303C185 302 188 298 194 289C204 277 208 270 208 270C207 269 190 267 180 266L171 266L171 269C171 270 170 277 168 284C163 304 163 313 167 318C169 321 171 320 178 312C182 306 183 305 185 306C186 307 182 314 174 322L169 326L164 322C162 319 160 315 159 313C158 308 160 297 163 282C167 265 167 265 161 265C152 263 125 262 106 262L87 262L85 269C82 278 82 287 86 307C88 318 89 327 89 335C89 341 90 346 90 346C90 346 91 343 93 339C94 335 99 325 103 316C107 307 112 296 114 289C121 270 122 267 125 270C126 272 116 299 108 314C106 319 102 328 100 333C92 353 86 363 84 360ZM269 272C268 269 266 263 264 259C262 255 259 245 256 238C253 230 249 220 247 216C246 211 242 201 239 194C234 183 226 160 223 150C223 148 221 150 211 167C200 186 182 215 180 217C178 219 176 216 176 211C176 202 188 162 201 125C204 118 206 111 206 109C206 106 208 103 210 104C211 105 202 74 199 66C192 50 176 22 172 20C165 15 157 19 149 30C139 43 133 50 125 57C106 74 103 77 103 80C105 89 106 99 105 101C103 103 101 100 101 93C99 83 99 82 95 88L91 93L93 109C93 120 94 126 96 130C100 139 103 153 104 166C106 187 107 188 110 178C112 171 113 169 115 172C117 174 111 191 108 191C105 191 101 186 100 182C100 179 99 173 99 167C98 157 94 139 90 129C88 125 88 120 87 112C87 106 86 101 86 100C84 97 61 127 51 145C49 150 45 156 43 158C40 161 39 163 40 164C41 165 40 168 37 176C35 181 33 187 33 188C33 190 31 194 31 198C28 207 27 221 28 223C30 225 29 235 26 245C24 250 23 255 23 256L22 259L34 259C40 259 55 258 67 257C99 255 133 256 171 260C188 262 205 263 207 264L212 265L214 260C218 252 219 251 221 253C223 254 223 254 220 259C218 262 217 264 218 265C218 265 225 267 234 269C243 270 254 273 260 275C266 276 271 278 271 278C272 278 271 275 269 272ZM125 237C121 231 120 223 120 206C120 189 120 189 118 187C115 185 117 183 124 183C128 182 133 181 136 180C141 178 152 177 154 179C154 180 155 180 155 180C155 179 157 180 159 181C161 184 161 184 161 193C161 202 159 223 158 226C157 227 140 235 128 239C127 239 126 238 125 237ZM135 231C140 229 141 228 139 228C134 228 129 222 126 214C125 209 125 209 126 217C126 224 128 233 128 233C128 233 131 232 135 231ZM154 221C154 219 154 219 153 220C151 223 151 224 152 224C153 224 154 222 154 221ZM146 221C151 216 154 200 152 198C150 195 137 196 132 201C130 202 130 202 131 208C133 218 134 221 136 222C140 224 145 223 146 221ZM198 181C202 174 208 164 210 160C215 151 221 144 222 144C223 145 219 129 215 118C214 113 212 110 212 111C211 112 210 115 209 118C208 121 206 128 204 134C198 148 182 201 182 205C182 207 188 198 198 181ZM132 195C139 191 148 190 153 192L156 194L156 189C156 183 155 182 149 183C146 184 143 184 143 183C142 183 140 184 137 185C134 186 131 187 129 187C128 187 127 188 127 188C126 190 125 198 126 198C126 198 129 197 132 195ZM114 168C114 167 113 164 113 160C113 153 114 150 117 152C118 153 118 156 118 160C118 167 117 170 114 168ZM134 146C132 146 130 144 128 143C126 140 125 140 125 123C125 113 125 105 125 105C124 103 125 100 127 98C129 95 133 93 142 92L148 92L148 86C148 78 148 77 152 74C155 72 155 72 157 73C159 76 160 86 158 90C157 93 157 93 159 95C163 97 171 104 173 108C179 119 171 139 159 145C155 146 139 147 134 146ZM157 140C162 139 164 136 167 129C173 116 169 103 157 99C153 97 132 98 132 100C132 100 132 102 131 104C130 107 129 125 131 135C131 140 131 140 135 141C139 142 151 141 157 140ZM179 100C175 95 174 89 174 77L174 67L177 65C182 61 182 61 185 64C186 66 186 68 187 82C187 98 187 99 185 101L182 103L179 100ZM134 83C133 81 132 79 132 72C131 64 131 64 134 58C140 47 145 44 151 48C153 49 153 49 152 51C151 51 151 53 150 55C150 57 149 59 148 61C148 63 147 65 146 66C146 68 145 69 144 71C139 75 139 76 141 78C142 80 142 80 140 83C137 86 137 86 134 83Z"},"reddragon":{"viewBox":[0,0,398,418],"ink":"#8d565f","fill":"#ffe1d6","sticker":"M205 409L201 404L200 387C200 372 200 368 202 358C204 345 204 345 197 343C188 341 182 337 175 330L168 323L168 311C169 304 169 291 170 282C170 273 171 263 171 260C172 253 172 252 164 252C149 250 130 235 130 224C130 218 140 202 151 190C163 178 166 177 174 183C180 187 181 178 176 142C175 133 175 133 162 147C156 154 146 163 141 167C136 171 131 175 131 176C130 180 121 187 114 191C111 193 106 196 103 199C101 202 96 205 94 207C92 208 85 214 79 219C72 226 65 231 60 234C55 237 48 241 45 244C36 249 27 251 20 247C17 246 16 246 15 246C15 247 13 245 10 243C7 239 6 238 7 237C8 236 9 234 10 232C12 225 20 213 28 205C33 200 39 192 42 189C54 174 85 147 99 139C101 139 103 136 105 133C117 115 142 98 158 98C161 98 172 108 172 111C172 114 175 114 178 112L181 110L183 112C186 115 189 114 188 110C188 109 187 103 185 96C177 57 188 25 215 8C224 3 238 9 255 26C267 38 268 40 268 54C268 63 269 64 275 58L280 54L283 56C293 62 303 75 314 97C319 105 324 116 326 120C336 135 339 142 342 150C343 155 346 161 347 164C349 168 351 172 352 174C352 177 356 183 358 188C365 198 368 207 369 215C371 223 372 228 376 236C392 271 393 273 393 284C393 289 393 290 389 294L384 298L381 295C372 287 361 272 353 258C348 249 343 242 342 241C341 240 332 245 327 251L323 254L325 262C332 284 321 306 294 327L291 330L293 342C297 368 296 374 279 393L274 398L269 394C266 390 265 389 265 385C264 382 263 379 261 376C259 373 257 370 256 367C252 358 249 361 251 373C255 391 249 401 229 408C212 414 210 414 205 409Z","body":"M207 407C203 403 203 375 206 358L208 347L205 343C203 341 200 340 197 339C188 337 182 333 176 328L172 323L172 311C173 304 173 291 174 282C174 273 175 263 175 260C176 253 172 248 166 248C152 248 134 235 134 224C134 216 153 189 162 184C165 183 169 184 174 187C176 188 176 188 180 185C184 181 184 179 182 162C180 136 180 136 177 133L173 130L161 143C155 150 147 159 143 161C135 168 127 175 127 177C127 178 121 184 114 187C111 189 106 192 103 195C101 198 96 201 94 203C92 204 85 210 79 215C72 222 65 227 60 230C55 233 48 237 45 240C36 245 27 247 20 243C18 242 16 242 15 242C15 243 14 242 12 241C10 239 10 238 11 237C12 236 13 234 14 232C16 225 24 213 32 205C37 200 43 192 46 189C56 175 93 144 99 144C100 144 108 136 110 132C118 118 144 102 158 102C161 102 168 108 168 111C168 111 170 113 171 115L175 118L178 116L181 114L184 116L186 118L189 115C191 113 193 111 192 110C192 109 191 103 189 96C181 58 190 27 215 12C223 7 238 14 253 28C263 38 264 40 264 54C264 60 264 61 267 64L270 67L275 62L280 58L283 60C292 65 299 75 310 97C315 105 320 116 322 120C332 135 335 142 338 150C339 155 342 161 343 164C345 168 347 172 348 174C348 177 352 183 354 188C361 198 364 207 365 215C367 223 368 228 372 236C388 271 389 273 389 284C389 290 386 295 383 294C379 291 364 271 357 258C352 249 346 241 345 239L341 236L336 239C333 241 328 245 325 249L319 254L321 262C327 281 320 300 302 316C299 319 294 323 291 326L287 330L289 342C293 364 291 372 284 382C282 384 279 388 277 390L274 394L272 392C270 391 269 388 269 385C268 382 267 379 265 376C263 373 261 370 260 367C259 365 257 362 255 361L252 358L249 361L246 365L247 373C251 391 247 398 229 404C214 409 210 410 207 407Z","lines":"M208 405C207 404 206 399 206 386C206 370 206 367 208 356C210 349 211 342 210 342C210 341 206 339 201 338C189 335 182 332 177 327L174 323L174 310C175 303 175 291 176 282C176 264 176 262 180 246C182 236 185 217 185 209C185 208 184 208 184 209C181 211 180 208 182 205C185 201 185 202 178 197C169 191 165 190 161 193C155 197 143 216 142 223C140 233 158 243 172 240C176 239 177 239 179 240C180 242 180 242 178 243C176 244 172 245 169 246C154 247 136 236 136 224C136 216 153 191 162 186C166 185 169 186 178 191C183 194 184 195 184 193C184 192 184 188 185 184C186 175 183 143 180 130C180 128 180 127 176 128C173 128 171 130 161 141C151 153 137 165 127 172C124 174 123 175 124 176C126 178 123 180 115 185C111 187 106 191 103 193C100 196 95 200 92 202C90 203 83 209 78 214C71 221 66 225 60 228C55 231 48 235 45 238C38 242 37 242 31 243C25 243 23 243 20 241C18 240 16 240 15 240C15 241 14 241 13 240C12 239 12 238 13 237C14 236 15 234 16 232C18 225 26 213 34 205C39 200 45 193 48 189C59 174 88 151 102 145C105 143 106 142 110 136C114 128 126 116 134 112C139 108 153 104 158 104C162 104 165 108 168 116C171 124 171 124 176 120C180 116 182 115 184 119C185 121 186 121 192 119L195 118L195 113C194 110 193 103 191 96C190 89 189 81 188 73C188 61 188 60 191 48C196 33 198 29 206 22C218 10 221 10 235 17C242 20 246 23 252 29C259 36 260 37 261 42C263 52 262 66 258 78C256 87 255 88 250 93C247 95 242 99 239 101C229 106 230 107 241 107C247 108 254 109 257 109L262 111L262 105C263 101 264 95 265 91C267 88 269 81 270 76C272 70 274 66 276 64L280 60L283 62C291 67 297 75 308 97C313 105 318 116 320 120C330 135 333 142 336 150C337 155 340 161 341 164C343 168 345 172 346 174C346 177 350 183 352 188C359 198 362 207 363 215C365 223 366 228 370 236C386 271 387 273 387 284C387 289 386 292 384 292C383 292 371 277 367 272C363 266 348 238 347 235C347 233 346 232 346 232C345 231 332 240 324 247L317 254L319 262C322 272 322 283 319 289C313 304 302 316 290 323C285 326 283 328 284 328C285 330 289 353 289 361C289 368 287 375 284 378C283 380 281 383 278 386C273 393 272 393 271 385C270 382 269 379 267 376C260 365 258 355 261 342C262 339 262 337 262 336C261 336 245 340 245 341C243 343 244 366 246 373C248 382 247 386 245 392C242 398 241 398 229 402C217 407 210 408 208 405ZM230 396C238 393 239 393 240 388C242 384 242 384 240 375C239 369 239 361 239 354L239 342L228 342C219 342 217 343 217 344C213 357 212 368 212 393L212 401L216 400C219 400 225 398 230 396ZM282 371C284 366 284 356 282 344C281 340 281 335 281 332L280 328L275 331C269 334 268 334 267 339C264 352 265 363 269 370C271 372 273 375 274 377L276 381L279 379C280 377 281 374 282 371ZM236 336C239 336 240 335 240 334C240 330 242 329 244 331C245 331 246 333 245 334C245 335 263 331 264 329C264 329 266 325 267 321C271 313 272 311 274 314C275 315 275 316 273 321C272 324 271 326 271 327C272 327 291 317 296 313C302 309 311 295 314 287C317 279 316 266 310 251C307 242 305 234 305 222C304 215 304 209 303 208L302 205L298 208C291 213 290 214 288 213C286 211 287 210 293 206C304 199 303 201 302 192C300 165 292 143 282 130C279 126 269 119 267 119C266 119 266 120 266 122C266 126 264 128 262 125C261 124 260 122 261 120C261 116 261 116 252 114C238 112 222 114 206 120C201 121 200 122 200 125C200 129 198 131 195 129C195 128 194 127 194 126C195 125 194 125 192 127C191 128 189 128 187 128C185 127 185 128 186 129C187 132 189 146 190 159C191 168 191 180 190 202C189 231 189 233 186 246C183 259 181 274 181 292C181 299 180 307 180 311C178 325 180 327 205 334C218 337 228 338 236 336ZM216 327C209 323 201 314 199 307C197 302 197 300 197 291C197 285 197 280 197 280C196 280 193 284 193 285C193 286 194 287 195 288C196 290 196 290 195 291C193 292 190 290 188 287C186 283 194 275 203 271C212 268 239 271 248 275C257 280 260 285 259 302L258 311L254 316C244 326 224 332 216 327ZM236 321C251 316 255 311 254 296C253 284 253 283 247 280C241 278 219 275 210 276C205 276 204 276 206 278C207 280 206 284 204 282C204 282 203 285 203 289C201 301 204 310 212 317C219 324 223 325 236 321ZM380 273C379 270 377 263 374 258C364 236 360 227 359 222C358 220 358 215 357 213C356 209 356 209 356 212C356 214 355 218 353 221L350 227L353 234C355 242 371 270 376 277C381 282 382 282 380 273ZM232 259C231 258 230 258 227 258C223 259 214 256 210 251C208 249 205 247 205 248C204 248 202 247 200 245C196 240 196 237 199 229C203 218 210 211 222 208C227 206 227 206 229 208C230 210 231 211 230 211C230 212 230 213 231 214C235 218 238 231 238 239C236 258 235 263 232 259ZM230 252C232 251 233 232 231 230C230 228 230 229 230 233C228 240 227 243 222 247L218 251L221 252C224 253 228 253 230 252ZM324 241C326 238 331 234 334 232C346 226 345 228 343 212C341 201 340 199 339 199C335 198 320 198 316 199C309 201 309 201 310 219C311 230 312 239 313 243C315 250 316 250 324 241ZM219 244C222 241 223 240 220 238C216 236 217 228 222 218C225 213 222 213 215 216C212 218 211 218 212 219C215 223 215 233 211 237C209 240 212 245 216 246C216 246 218 245 219 244ZM44 233C46 231 52 227 57 224C63 221 69 216 76 209C83 203 89 197 92 196C94 195 98 192 102 189C105 186 109 183 110 182C112 181 113 180 113 179C112 178 122 169 129 164C139 157 147 150 154 143C165 130 164 131 163 129C162 128 162 128 164 126L166 124L163 118C162 115 161 112 160 111C160 109 159 109 150 111C136 114 124 122 117 132C113 137 113 138 117 137C119 135 120 135 121 137C122 138 122 138 121 140C119 141 107 148 101 151C89 156 60 180 51 192C49 195 44 201 40 206C30 216 29 218 23 228C18 237 18 237 30 237C38 236 39 236 44 233ZM350 210C350 204 348 198 347 200C346 201 348 216 349 216C350 216 350 213 350 210ZM262 196C262 195 261 195 261 196C259 197 256 193 256 187C256 179 264 160 271 155C273 153 278 153 280 156C281 158 281 159 277 170C275 174 273 180 272 184C269 194 265 200 262 196ZM348 190L344 184L345 188C345 191 345 194 345 194C345 194 347 194 348 195C350 196 352 197 352 197C352 196 350 193 348 190ZM199 193C195 186 204 162 216 151C219 148 222 149 223 153C223 154 224 155 225 156C229 161 218 186 212 186C211 186 210 187 210 187C210 190 205 196 203 196C202 196 200 195 199 193ZM317 193C322 192 325 192 331 193L339 193L339 187C338 181 336 175 332 166C330 162 328 157 326 153C321 141 312 129 302 120C292 112 287 108 283 108C282 108 278 106 275 104L268 99L268 103C267 110 268 113 273 116C286 124 299 145 302 162C303 166 305 172 306 176C306 180 307 184 307 186C307 192 308 196 310 195C311 195 314 194 317 193ZM322 133C319 127 315 121 314 118C312 116 307 107 303 98C294 80 290 74 284 69C279 64 279 65 273 86C272 89 271 93 270 94C270 95 278 101 285 103C290 104 293 106 302 114C312 122 316 127 322 136C325 140 327 144 328 144C328 143 326 139 322 133ZM206 114C214 111 224 106 229 102C232 99 236 97 238 96C244 93 250 87 251 83C252 80 253 76 254 72C258 61 257 42 253 36C248 29 230 18 222 18C219 18 217 18 212 22C205 28 202 33 198 44C192 65 192 73 198 98C199 104 200 111 200 112C200 115 200 116 206 114Z"}};

function kidSvg(key, wobble) {
  const k = KID_ART[key];
  return `${svgOpen(`kid ${key}`, k.viewBox)}<g class="${wobble}">
    <path class="ns" fill="#ffffff" style="stroke:rgba(0,0,0,0.2);stroke-width:3" d="${k.sticker}"/>
    <path class="ns" fill="${k.fill}" d="${k.body}"/>
    <path class="ns" fill="${k.ink}" fill-rule="evenodd" d="${k.lines}"/>
  </g></svg>`;
}

// 4. Blizzard Bones, the skeleton dragon that shoots ice: round skull with slanted glowing
//    eyes and zigzag teeth, four bony wings (two at the head, two at the
//    body), a ribcage, bony legs, and a blast of ice shards.
function blizzardBonesSvg() {
  const c = { bone: "#eef3f7", boneShade: "#c5d3de", ink: "#34495e", ice: "#4fc3f7", iceLight: "#b3e5fc", membrane: "#9fd8f7" };
  const bone = (d, w = 7) =>
    `<path class="ln" style="stroke:${c.ink};stroke-width:${w + 3}" d="${d}"/>` +
    `<path class="ln" style="stroke:${c.bone};stroke-width:${w}" d="${d}"/>`;
  // A bony wing: a strut from the shoulder to the tip, and a tattered icy
  // membrane hanging beneath it.
  const wing = (cls, strut, membrane, fingers) => `<g class="${cls}">
      <path fill="${c.membrane}" opacity="0.7" style="stroke:${c.ink};stroke-width:1.4" d="${membrane}"/>
      ${bone(fingers, 3)}${bone(strut, 6)}</g>`;
  const ribs = [0, 1, 2, 3, 4, 5].map((i) => {
    const y = 166 + i * 17;
    const half = 50 - i * 2.5;
    return bone(`M110 ${y} C${110 - half * 0.6} ${y - 6} ${110 - half} ${y - 2} ${110 - half} ${y + 8}`, 5) +
      bone(`M110 ${y} C${110 + half * 0.6} ${y - 6} ${110 + half} ${y - 2} ${110 + half} ${y + 8}`, 5);
  }).join("");
  const shards = [-150, -110, -70, -30, 10, 50, 90, 130, 170].map((a, i) =>
    `<g transform="translate(110 118) rotate(${a})"><path class="shard" style="animation-delay:calc(var(--event-at) + ${(i % 3) * 0.06}s)" fill="${i % 2 ? c.ice : c.iceLight}" style="stroke:#0277bd;stroke-width:1.6" d="M16 0 L32 -8 L62 0 L32 8 Z"/></g>`).join("");
  const flakes = [[-30, 40, 0], [250, 120, -0.5], [-20, 210, -0.25], [240, 250, -0.7], [200, -10, -0.4]]
    .map(([x, y, d]) => sparkle(x, y, 0.55, "#e1f5fe", d)).join("");
  const leg = (x, dir, offset) => `<g class="s-leg" style="${delayed(offset)}">
      ${bone(`M${x} 276 L${x + dir * 4} 304 L${x} 330`, 6)}
      ${bone(`M${x} 330 L${x - 12} 338 M${x} 330 L${x} 341 M${x} 330 L${x + 12} 338`, 3)}</g>`;
  return `${svgOpen("blizzardbones", [-70, -40, 360, 400])}
    ${flakes}
    ${wing("s-wing-ll", "M84 196 C60 188 34 186 6 194", "M84 196 C60 188 34 186 6 194 C14 204 12 212 6 220 C20 216 30 220 34 228 C44 220 56 220 64 228 C70 216 78 210 86 212 Z", "M84 197 L6 220 M84 198 L34 228 M84 199 L64 228")}
    ${wing("s-wing-lr", "M136 196 C164 180 196 160 228 132", "M136 196 C164 180 196 160 228 132 C226 150 220 160 212 166 C222 172 222 184 216 192 C204 188 194 192 190 202 C178 198 166 204 162 214 C152 206 142 206 136 212 Z", "M136 197 L216 192 M136 198 L190 202 M136 199 L162 214")}
    ${wing("s-wing-ul", "M62 92 C26 88 -12 98 -54 118", "M62 92 C26 88 -12 98 -54 118 C-40 126 -38 134 -44 142 C-28 136 -18 140 -14 150 C-2 140 12 140 20 148 C26 136 40 128 58 128 Z", "M62 93 L-44 142 M62 94 L-14 150 M62 95 L20 148")}
    ${wing("s-wing-ur", "M156 82 C188 66 218 46 250 20", "M156 82 C188 66 218 46 250 20 C250 38 244 48 236 54 C248 60 248 72 242 80 C230 76 220 80 216 90 C204 86 192 92 188 102 C178 96 166 98 160 106 Z", "M156 83 L242 80 M156 84 L216 90 M156 85 L188 102")}
    ${bone("M110 142 L110 156", 8)}
    ${bone("M110 152 L110 272", 7)}
    ${ribs}
    ${bone("M80 272 C94 262 126 262 140 272 C132 284 88 284 80 272", 6)}
    ${leg(92, -1, 0)}${leg(128, 1, 0.5)}
    <g class="skull">
      <circle fill="${c.bone}" style="stroke:${c.ink};stroke-width:2.5" cx="110" cy="92" r="52"/>
      <path class="ln" style="stroke:${c.boneShade};stroke-width:2" d="M74 60 L84 68 L80 76 M146 56 L138 66"/>
      <ellipse fill="${c.ink}" cx="88" cy="70" rx="14" ry="8.5" transform="rotate(32 88 70)"/>
      <ellipse fill="${c.ink}" cx="132" cy="70" rx="14" ry="8.5" transform="rotate(-32 132 70)"/>
      <ellipse class="glint ns" fill="${c.ice}" cx="90" cy="71" rx="6" ry="3.6" transform="rotate(32 90 71)"/>
      <ellipse class="glint ns" fill="${c.ice}" cx="130" cy="71" rx="6" ry="3.6" transform="rotate(-32 130 71)"/>
      <circle class="ns" fill="#ffffff" cx="92" cy="70" r="1.4"/><circle class="ns" fill="#ffffff" cx="128" cy="70" r="1.4"/>
      <path fill="${c.ink}" d="M110 96 C104 96 102 104 106 108 L110 112 L114 108 C118 104 116 96 110 96 Z"/>
      <path class="ns" fill="${c.ink}" d="M80 112 L140 112 L140 132 L80 132 Z" opacity="0.92"/>
      <path fill="${c.bone}" style="stroke:${c.ink};stroke-width:1.4" d="M80 111 L140 111 L134 124 L128 113 L122 125 L116 113 L110 126 L104 113 L98 125 L92 113 L86 124 Z"/>
      <g class="s-jaw"><path fill="${c.bone}" style="stroke:${c.ink};stroke-width:1.4" d="M82 135 L138 135 L133 122 L127 134 L121 121 L115 134 L110 120 L105 134 L99 121 L93 134 L87 122 Z"/></g>
      <path fill="${c.iceLight}" opacity="0.9" d="M88 143 L91 152 L94 143 Z M124 144 L127 154 L130 144 Z"/>
    </g>
    ${shards}
    <g transform="translate(110 118)"><circle class="frostburst" fill="${c.iceLight}" fill-opacity="0.55" style="stroke:${c.ice};stroke-width:3" r="34"/></g>
  </svg>`;
}

const SKULL_CSS = `
.s-wing-ul { transform-box: fill-box; transform-origin: 100% 20%; animation: sflap-l var(--cycle) ease-in-out infinite; }
.s-wing-ll { transform-box: fill-box; transform-origin: 100% 20%; animation: sflap-l var(--cycle) ease-in-out infinite reverse; }
.s-wing-ur { transform-box: fill-box; transform-origin: 0% 80%; animation: sflap-r var(--cycle) ease-in-out infinite; }
.s-wing-lr { transform-box: fill-box; transform-origin: 0% 80%; animation: sflap-r var(--cycle) ease-in-out infinite reverse; }
.s-leg { transform-box: fill-box; transform-origin: 50% 0; animation: swing-tiny var(--cycle) ease-in-out infinite; }
.s-jaw { animation: chatter2 0.18s ease-in-out infinite alternate; }
.glint { animation: glint 1.2s ease-in-out infinite; }
.shard { opacity: 0; animation: shard 1.1s ease-out 1 both; }
.frostburst { transform-box: fill-box; transform-origin: center; opacity: 0; animation: frostburst 0.9s ease-out var(--event-at) 1 both; }
@keyframes sflap-l { 0%, 100% { transform: rotate(10deg); } 50% { transform: rotate(-16deg); } }
@keyframes sflap-r { 0%, 100% { transform: rotate(-10deg); } 50% { transform: rotate(16deg); } }
@keyframes chatter2 { from { transform: translateY(0); } to { transform: translateY(3px); } }
@keyframes glint { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
@keyframes shard { 0% { opacity: 0; transform: translateX(0) scale(0.4); } 12% { opacity: 1; } 75% { opacity: 1; } 100% { opacity: 0; transform: translateX(150px) scale(1.3); } }
@keyframes frostburst { 0% { opacity: 0.9; transform: scale(0.2); } 100% { opacity: 0; transform: scale(2.6); } }
`;

KID_ART.blizzardbones = {"viewBox":[0,0,430,538],"ink":"#c2489f","fill":"#e3f2fd","sticker":"M209 528L204 523L204 516C205 507 208 496 212 488L216 481L213 478C211 477 210 474 209 472C209 470 207 467 203 463L198 457L203 451L209 445L209 439C209 429 208 429 197 434L188 438L183 433L178 428L182 423C185 420 189 418 191 417C192 416 196 414 198 411C200 409 203 407 204 407C206 407 207 405 206 398C204 390 203 388 199 389C198 389 196 388 194 388C192 386 192 386 189 388C186 391 182 389 175 383L171 378L171 372C173 359 168 355 148 348C132 343 128 341 121 336C115 332 114 331 113 333C113 334 111 334 109 334C103 334 94 325 96 322C97 321 96 320 93 316L89 313L94 308C99 302 100 302 105 306L109 308L112 306C121 299 128 298 156 300C175 302 195 308 200 313C201 315 201 315 203 313C206 311 206 301 203 299C202 297 202 297 204 295C205 294 206 290 207 286C207 283 209 277 210 273C213 265 213 265 211 262C208 259 208 258 212 255C215 251 214 250 206 247C203 246 194 242 187 238C180 235 174 232 174 232C171 232 156 221 144 210C129 197 100 178 89 175C86 175 79 172 74 171C66 168 62 168 48 167C20 165 18 165 10 156L6 152L11 147C14 144 18 140 20 139C28 136 60 123 84 114C97 109 98 108 98 107C98 106 98 103 98 100C96 89 102 74 110 66C116 60 116 60 122 66L127 70L131 64C141 51 170 25 174 25C175 25 176 24 177 24C184 18 221 7 240 6C249 6 267 7 274 9C276 10 281 11 284 12C323 20 341 32 355 58C357 62 360 66 361 67C363 69 394 58 404 52C410 48 410 48 415 54L420 59L418 63C410 81 404 90 385 109L370 123L370 142C370 185 360 207 330 229C323 234 323 235 334 236C359 239 360 239 365 244L370 249L366 253L361 257L351 256C335 254 300 253 298 255C295 260 299 262 312 261L324 261L329 266L334 271L330 275C326 280 325 280 319 280C310 280 308 282 311 288C313 290 314 294 315 296C317 301 318 302 329 303L339 304L346 300C349 297 356 292 361 289C365 285 370 281 373 280C375 278 378 275 381 273C383 271 385 269 386 269C387 269 390 269 393 267C400 264 400 264 405 269L409 274L404 278C400 283 399 284 400 285C406 291 408 300 407 308L406 314L411 319L416 323L412 328C409 330 407 332 405 332C402 332 396 345 396 351C396 353 389 366 386 370C384 373 383 374 384 375C385 375 383 377 380 380C373 387 374 388 387 387C403 386 403 386 409 391L413 396L409 400L404 404L391 406C379 407 378 407 374 411C372 413 370 415 369 415C366 415 365 418 366 421C368 424 365 423 401 427L420 428L424 432C429 436 429 439 424 443L420 447L408 446C401 445 388 445 378 445L361 444L356 451C351 460 343 467 336 470C330 473 329 475 331 478C332 480 330 489 328 495C327 496 326 500 326 502C326 518 305 532 287 528C277 526 257 506 260 501C263 493 242 507 226 524C215 535 217 534 209 528Z","body":"M212 526L208 523L208 516C209 507 212 496 216 488L220 481L217 478C215 477 214 474 213 472C213 470 211 467 207 463L202 457L207 451L213 445L213 439C213 433 213 432 209 429L206 426L197 430L188 434L185 431L182 428L184 425C186 423 189 422 190 421C192 420 196 418 198 415C200 413 203 411 204 411C204 411 206 410 208 408L211 404L210 398C208 390 204 384 199 385C198 385 196 384 194 384C192 382 192 382 189 384C184 390 174 381 175 372C177 358 170 352 148 344C132 339 128 337 121 332C115 328 114 327 113 329C113 330 111 330 109 330C104 330 98 325 100 322C101 321 100 320 97 316L93 313L96 310C99 306 100 306 105 310L109 312L112 310C121 303 128 302 156 304C175 306 195 312 200 317C201 319 202 319 205 315C210 311 211 303 207 299C206 297 206 297 208 295C209 294 210 290 211 286C211 283 213 277 214 273C217 265 217 265 215 262C212 259 212 258 216 255L218 252L215 249C213 247 209 244 206 243C203 242 194 238 187 234C180 231 174 228 174 228C171 228 156 217 144 206C129 193 100 174 89 171C86 171 79 168 74 167C66 164 62 164 48 163C22 162 17 161 12 154C8 150 13 146 34 137C54 129 95 113 96 113C99 113 103 107 102 101C100 89 109 65 116 65C117 65 120 67 122 70L127 74L131 69C149 48 169 29 174 29C175 29 176 28 177 28C184 22 221 11 240 10C249 10 267 11 274 13C276 14 281 15 284 16C323 24 338 34 351 58C353 62 356 67 358 69L362 72L374 68C390 63 398 60 404 56C410 52 410 52 413 56C416 59 416 59 414 63C406 82 400 90 381 108L366 122L366 142C366 184 357 204 330 225C320 232 320 232 324 236C327 239 328 240 335 240C355 242 361 243 363 246L366 249L364 251C361 253 361 253 351 252C346 251 332 251 321 250L300 250L297 253C293 257 293 258 297 263L300 266L312 265L324 265L327 268L330 271L328 273C326 276 325 276 319 276C313 276 312 276 309 280L305 283L307 288C309 290 310 294 311 296C313 303 317 306 329 307L339 308L346 304C349 301 356 296 361 293C365 289 370 285 373 284C375 282 378 279 381 277C383 275 385 273 386 273C387 273 390 273 393 271C400 268 400 268 403 271L405 274L400 278C396 283 395 284 396 285C402 291 404 300 403 308L402 314L407 319L412 323L410 326C409 327 407 328 406 328C401 328 392 344 392 351C392 353 385 366 382 370C380 373 379 374 380 375C381 375 379 377 376 380L371 386L374 389L378 392L387 391C401 390 404 390 407 393L409 396L407 398C405 400 402 400 391 402C379 403 378 403 374 407C372 409 370 411 369 411C366 411 361 417 362 420C364 426 368 428 376 428C420 432 424 433 424 438C424 442 421 443 408 442C402 441 389 441 379 440L362 440L359 443C357 444 354 448 352 452C346 460 343 463 336 466C329 470 325 474 327 477C328 480 327 489 324 495C323 496 322 500 322 502C322 517 305 527 287 524C278 522 261 506 264 501C264 500 263 498 261 496L258 493L246 502C240 507 230 515 225 520C215 530 216 530 212 526Z","lines":"M213 525C210 522 210 522 210 516C211 506 214 496 218 488L222 481L219 478C216 476 216 474 215 468C214 461 214 461 210 461C209 461 207 460 205 459C204 457 204 457 206 454C208 453 210 452 211 452C214 452 215 449 215 433L215 421L212 421C211 422 205 424 199 427L188 432L186 430C184 428 184 428 185 426C186 425 190 423 193 422C197 420 199 419 199 418C199 415 202 413 207 413C214 413 214 412 213 404C212 400 211 393 210 390C210 381 209 381 203 382C198 383 197 383 194 382C189 378 191 373 197 374C200 375 207 374 209 373C209 373 209 370 208 367C208 362 207 361 205 360C202 358 202 355 205 354C207 353 207 352 207 344C207 340 208 333 208 329C209 325 210 317 211 311C211 302 211 301 209 299C208 297 208 297 210 295C211 294 212 290 213 286C213 283 215 277 216 273L219 265L217 262C214 258 215 256 220 254C223 253 228 248 226 247C226 246 224 246 223 246C218 246 206 241 189 233C181 229 174 226 174 226C171 226 155 214 144 204C137 198 107 177 100 174C98 172 93 170 89 169C86 169 79 166 74 165C66 162 62 162 48 161C26 160 20 159 16 156C14 154 12 153 12 152C12 151 18 146 20 145C22 145 27 142 34 140C54 131 91 117 100 114C103 113 105 111 105 111C105 110 105 106 104 102C103 95 103 94 105 87C109 70 115 64 119 69C121 71 121 71 119 74C114 83 110 107 114 104C116 103 123 92 125 85C127 81 130 76 131 73C133 70 135 68 135 67C138 60 170 31 174 31C175 31 176 30 177 30C184 24 221 13 240 12C249 12 267 13 274 15C276 16 281 17 284 18C316 25 330 32 341 46C346 52 356 71 356 74C356 76 359 75 373 71C390 65 398 62 404 58C410 54 410 54 412 57C414 59 414 59 408 72C403 84 390 99 372 114L364 121L364 141C364 164 363 173 358 188C352 203 343 214 326 225C319 230 302 239 300 239C299 239 299 239 300 240C300 241 305 241 312 241C318 241 327 241 332 242C336 242 344 243 350 244C362 245 366 247 362 250C361 251 359 251 351 250C339 249 288 247 288 249C288 249 289 251 290 254C291 256 292 258 292 259C292 262 297 269 298 268C299 268 305 268 311 267C323 267 324 267 326 269C330 272 328 274 316 274C311 275 305 275 303 276L300 276L304 284C306 289 308 294 308 295C309 296 310 299 312 302L314 308L327 309L339 310L346 306C349 303 357 298 362 294C367 289 374 285 377 283C379 281 382 279 383 278C383 276 385 275 386 275C387 275 391 274 393 273C399 271 400 271 402 272C403 274 402 275 398 277C392 281 391 282 394 284C395 286 400 295 401 299C402 302 401 313 399 318C399 320 399 320 403 321C412 322 412 326 403 326L397 326L395 335C393 340 391 347 391 349C389 356 385 363 381 369C379 372 377 374 378 375C380 375 377 378 375 378C374 378 372 379 371 380C369 381 364 383 359 384C355 386 351 387 351 387C351 387 351 389 352 392C354 397 353 397 368 395C396 392 403 392 406 394C408 397 405 398 388 400C379 401 371 402 371 403C371 403 371 404 372 404C374 407 372 409 367 409C360 409 358 410 358 412C359 414 359 418 360 422L360 430L373 430C398 432 420 434 422 436C424 438 424 438 422 439C420 441 419 441 409 440C403 440 388 439 377 438L357 438L356 440C355 443 346 458 343 460C341 462 333 466 326 469C321 470 320 472 322 474C323 474 324 475 325 477C326 480 325 489 322 495C321 496 320 500 320 502C320 513 308 523 295 523C285 523 281 521 274 515C264 505 264 503 269 490C271 487 272 484 272 483C272 483 268 485 264 487C253 494 235 508 225 518C220 523 216 527 216 527C216 527 214 526 213 525ZM305 513C310 511 313 507 313 500C313 498 314 495 314 493C315 492 317 489 317 486L319 480L316 476C314 474 313 473 313 472C313 472 307 472 300 472L288 472L282 482C276 493 272 502 274 505C274 506 277 509 279 511C284 515 284 515 293 515C298 515 302 514 305 513ZM232 501C243 492 257 482 266 476L273 472L262 472C251 472 241 474 235 477C230 480 220 502 220 509C220 511 220 511 222 510C223 509 228 505 232 501ZM230 469C234 465 234 465 236 466C238 467 240 467 244 466C247 465 263 465 281 465C311 465 312 465 312 463C313 460 316 459 318 462C320 463 320 463 325 462C337 459 340 456 346 445L350 438L338 438C318 440 289 443 282 445C281 445 277 446 273 447C266 448 238 455 228 458L223 459L223 465C224 474 225 475 230 469ZM241 447C281 436 319 430 344 430C353 430 354 430 352 420C351 410 352 411 336 413C304 416 297 418 270 428C245 437 237 439 231 439C224 439 224 440 224 447C224 450 224 451 226 451C227 450 234 448 241 447ZM250 428C255 426 260 425 262 424C272 419 299 411 310 409C315 408 287 409 277 410C267 412 235 417 227 419L224 419L225 425C225 428 226 431 226 431C228 433 239 431 250 428ZM229 408C234 406 235 406 236 407C237 409 238 409 241 408C253 405 289 401 332 398C347 398 348 397 346 394C345 392 344 392 342 393C339 394 339 394 337 392C335 389 336 387 340 386C342 385 342 382 340 380C338 379 304 383 284 387C253 393 236 394 225 389L220 387L220 394C221 400 223 410 223 410C223 410 226 409 229 408ZM270 382C277 381 287 379 292 378C297 378 302 377 302 378C302 378 303 378 303 377C304 377 306 376 308 376C311 376 315 376 318 375C320 375 325 374 328 374C332 374 335 374 335 373C336 373 335 370 333 366C331 360 331 360 327 360C319 360 272 365 258 368C245 370 221 376 219 378C218 378 220 380 225 381C235 385 247 385 270 382ZM182 383C178 381 177 378 177 371C178 364 177 360 171 355C165 349 159 346 152 344C141 340 128 335 122 331C116 326 114 325 114 327C113 329 106 328 103 326C100 325 100 323 103 320C105 319 105 318 103 317C102 317 101 316 100 316C99 316 98 315 97 314C95 312 95 312 97 311C99 308 101 309 105 312L109 314L112 312C118 307 124 305 134 305C147 305 169 307 176 309C184 311 198 317 200 320C202 322 202 322 200 324C198 325 198 325 194 323C182 316 171 313 149 312C130 311 124 312 119 315C114 317 115 318 121 323C128 328 136 332 151 337C162 340 165 342 170 346C181 356 183 359 184 369C184 376 184 377 186 377C187 377 188 378 189 379C191 381 191 381 189 382C187 384 186 384 182 383ZM371 371C374 368 381 358 381 357C381 356 378 356 371 356C360 357 338 359 337 359C337 359 339 363 340 366L343 373L356 373C368 373 369 373 371 371ZM227 367C232 365 238 364 242 363C246 362 250 361 251 361C253 360 260 359 271 357C273 357 276 357 278 357C279 356 291 355 303 355C316 354 327 353 327 352C328 352 322 340 321 340C320 340 319 341 318 342C316 343 316 343 314 342C313 342 311 341 311 341C310 341 309 340 308 339C307 338 307 337 310 334C316 329 316 328 314 322C310 315 311 315 299 315C274 315 233 322 231 326C230 328 243 330 257 329C263 328 265 328 266 329C271 335 239 338 228 333C222 331 220 328 222 327C222 326 223 325 223 323C223 319 230 316 254 312C261 310 264 310 275 309C277 308 285 308 293 308L307 308L304 302C303 299 302 296 302 296C302 296 296 297 290 298C272 301 258 301 243 299C236 299 228 298 225 297L220 297L220 307C220 313 219 325 218 333C217 342 216 349 216 349C216 350 220 349 224 349C262 340 302 335 305 337C308 340 304 342 295 342C290 343 280 344 272 346C255 349 218 357 217 358C217 358 218 370 218 370C219 370 222 369 227 367ZM365 351C367 350 372 350 376 350L384 350L387 338C392 324 392 324 388 324C386 324 381 323 377 323C373 322 363 320 355 319L341 318L336 322C333 324 329 326 327 328L324 331L326 334C327 336 328 337 328 338C328 339 329 342 331 346L334 352L348 351C356 351 364 351 365 351ZM326 320C330 317 329 316 323 316L317 316L319 319C321 324 321 324 326 320ZM394 313C396 305 395 300 392 293C390 290 388 287 388 286C386 285 385 285 370 296C349 312 350 311 352 312C357 313 388 318 390 318C393 318 393 318 394 313ZM281 292C290 292 298 291 298 290C299 289 294 277 292 277C292 277 286 278 280 279C259 283 241 284 234 283C230 282 227 281 226 281C224 280 224 281 223 285L221 290L231 291C259 294 259 295 281 292ZM272 272C279 271 285 270 287 270C288 270 289 270 289 269C289 268 282 252 281 250C278 247 248 251 235 256C232 258 228 264 227 270C227 274 227 274 231 274C233 275 235 275 236 275C240 276 262 275 272 272ZM262 238C291 235 297 234 310 227C318 224 332 215 338 210C348 201 355 184 357 160C358 149 358 127 357 127C357 127 355 128 353 130C347 135 335 142 330 145C327 146 324 148 323 149C321 151 319 151 317 149C315 147 315 147 318 145C319 143 324 140 328 138C333 136 337 133 338 132C339 132 340 131 340 131C341 131 345 128 349 125L358 119L358 114C358 107 356 91 354 87L353 84L349 86C347 86 344 88 343 89C341 90 341 90 338 87C335 85 335 85 337 83C338 82 341 80 344 79C347 78 350 77 350 77C352 76 339 53 334 46C324 35 303 27 265 20C255 18 230 19 216 22C204 25 183 32 179 35C178 36 175 37 174 38C169 40 160 47 152 55C141 67 138 71 129 91C128 95 124 100 122 102C117 108 117 108 124 105C139 99 162 96 166 99C169 101 167 103 158 104C154 104 146 106 140 108C134 110 128 111 126 112C124 112 121 114 119 115L115 116L115 125C118 154 126 177 139 189C143 194 153 202 171 213C182 220 183 220 189 220C195 221 198 223 195 226C193 228 193 228 200 231C217 240 234 242 262 238ZM271 229C269 228 268 225 267 222C262 210 260 205 258 203L256 201L249 210C244 215 240 220 239 222C235 229 233 229 229 224C227 222 224 217 223 214C222 211 220 208 220 208C220 208 218 210 217 213C215 216 213 220 212 221C210 222 210 222 208 220C207 220 206 218 206 217C206 215 217 195 219 193C223 189 227 193 228 203C229 207 230 211 231 213L232 216L242 206L251 197L247 196C243 195 242 195 241 196C238 198 232 192 233 189C234 187 234 185 234 183C235 179 237 177 242 171C245 168 247 166 247 165C247 164 240 150 239 150C239 150 231 161 229 166C226 172 225 173 221 170C219 168 219 166 218 158C217 154 217 149 217 149C217 147 214 156 212 165C208 178 206 181 202 177C200 176 200 175 203 166C209 142 213 133 217 135C220 137 225 145 226 149C226 153 227 153 231 147C240 136 243 137 250 153C252 158 253 161 254 161C254 161 255 160 257 158C266 150 279 138 280 138C280 138 282 139 283 140C285 142 285 143 283 148C283 152 282 156 282 158L282 161L285 157C286 155 289 152 291 150C292 148 295 144 296 142C300 133 304 135 306 147C307 151 310 159 312 165L315 176L313 178L311 180L309 178C308 177 307 176 307 174C306 173 305 168 303 162L300 151L295 155C293 158 291 160 291 160C291 161 289 165 287 168C286 172 284 176 284 177C284 180 281 182 279 180C277 179 277 180 274 183C273 185 270 189 267 191L263 195L268 205C271 211 273 216 273 217C274 220 281 211 285 203C289 195 294 187 297 187C300 187 302 191 302 196C302 198 302 202 303 203C304 207 306 203 306 198C306 192 309 189 312 192C314 194 315 195 314 200C314 204 314 206 311 209C309 211 306 214 305 216C301 222 295 218 295 209C295 203 294 202 292 207C291 210 288 215 285 218C282 222 279 226 278 228C275 232 274 233 271 229ZM120 174C113 160 110 147 107 126C107 118 108 118 93 124C73 131 50 140 35 147L28 150L34 152C38 154 41 154 50 153C60 153 62 153 86 161C100 165 106 168 116 176C119 178 122 180 122 180C123 180 121 177 120 174ZM271 159C272 158 273 157 273 156C273 156 271 156 270 158C267 160 268 161 271 159ZM190 125C188 124 187 122 187 120L187 117L184 119C181 120 181 120 179 118C175 115 174 110 174 103C175 95 177 90 184 80C193 66 199 62 204 68C205 69 207 70 209 70C210 70 211 71 212 72C214 74 214 74 213 78C212 80 211 84 211 88C210 98 207 103 201 109C197 113 196 115 196 118C196 123 193 126 190 125ZM263 116C262 114 262 113 264 104C264 100 265 96 266 94C267 89 282 73 289 69C293 67 296 67 301 70C306 73 306 74 287 95C281 102 274 109 273 109C271 110 269 112 268 114C266 117 265 118 263 116ZM378 101C384 95 391 88 393 85C398 78 403 68 403 67C403 67 399 68 396 69C392 71 383 74 374 77L359 82L361 89C362 92 363 99 364 104C364 115 364 115 378 101Z"};

const FAMILY_CSS = `${DRAFT_CSS}
.kid-glide { transform-box: fill-box; transform-origin: 50% 50%; animation: swing-tiny calc(var(--cycle) * 2) ease-in-out infinite; }
.kid-sway { transform-box: fill-box; transform-origin: 50% 90%; animation: swing-small calc(var(--cycle) * 2) ease-in-out infinite; }
.kid-waddle { transform-box: fill-box; transform-origin: 50% 100%; animation: swing-small var(--cycle) ease-in-out infinite; }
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
    theme: ["dragons", ...(d.alsoIn || [])], name: d.name, motion: d.motion || "fly",
    bob: d.bob || ({ float: "float", hop: "hop" }[d.motion] || "fly"),
    flip: d.flip, scale: d.scale || 1, maxWidth: d.maxWidth, vb: d.vb || [0, -40, 320, 240], weight: 1,
    cycle: d.cycle || 0.42, tilt: d.tilt ?? 22, waves: d.waves,
    line: d.line, glow: d.glow, css: { family: FAMILY_CSS, skull: `${FAMILY_CSS}${SKULL_CSS}` }[d.css] || DRAGON_CSS,
    event: d.event || { max: 0.9, share: 0.3 }, svg: () => (d.art ? d.art(d) : dragonSvg(d)),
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
    if (theme === "dragons" && cfg.dragons.length) cast = [...cfg.dragons];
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
