/**
 * Zero-dependency 5-field cron expression parser, bilingual explainer (EN/ID),
 * and next-run schedule simulator.
 */

const MACROS = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

const MONTH_ALIASES = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6,
  JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12,
};

const DOW_ALIASES = {
  SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6,
};

const LABELS = {
  en: {
    months: ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  },
  id: {
    months: ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
    days: ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"],
  },
};

function normalizeToken(token, aliases) {
  let out = token.toUpperCase();
  for (const [k, v] of Object.entries(aliases)) {
    out = out.replace(new RegExp(`\\b${k}\\b`, "g"), String(v));
  }
  return out;
}

function parseField(raw, min, max, aliases = {}, isDow = false) {
  const token = normalizeToken(raw.trim(), aliases);
  if (!token) {
    throw new Error(`Empty cron field`);
  }

  const values = new Set();
  const isWildcard = token === "*";

  for (const segment of token.split(",")) {
    const stepParts = segment.split("/");
    if (stepParts.length > 2) {
      throw new Error(`Invalid step syntax: "${segment}"`);
    }
    const [rangePart, stepStr] = stepParts;
    const step = stepStr !== undefined ? Number(stepStr) : 1;
    if (!Number.isInteger(step) || step <= 0) {
      throw new Error(`Invalid step value "${stepStr}" in "${segment}"`);
    }

    let start;
    let end;
    if (rangePart === "*") {
      start = min;
      end = max;
    } else if (rangePart.includes("-")) {
      const [s, e] = rangePart.split("-");
      start = Number(s);
      end = Number(e);
      if (isDow && end === 7) end = 7;
      if (!Number.isInteger(start) || !Number.isInteger(end) || start > end) {
        throw new Error(`Invalid range "${rangePart}"`);
      }
    } else {
      start = Number(rangePart);
      end = stepStr !== undefined ? max : start;
      if (!Number.isInteger(start)) {
        throw new Error(`Invalid value "${rangePart}"`);
      }
    }

    const effectiveMax = isDow ? 7 : max;
    if (start < min || end > effectiveMax) {
      throw new Error(`Value out of range [${min}-${max}] in "${segment}"`);
    }

    for (let v = start; v <= end; v += step) {
      values.add(isDow && v === 7 ? 0 : v);
    }
  }

  return {
    raw: raw.trim(),
    isWildcard,
    values: [...values].sort((a, b) => a - b),
  };
}

export function parseCron(expression) {
  if (typeof expression !== "string" || !expression.trim()) {
    throw new Error("Cron expression must be a non-empty string");
  }
  const trimmed = expression.trim();
  const expanded = MACROS[trimmed.toLowerCase()] ?? trimmed;
  const parts = expanded.split(/\s+/);
  if (parts.length !== 5) {
    throw new Error(`Expected 5 cron fields (minute hour dom month dow), got ${parts.length}`);
  }

  return {
    expression: trimmed,
    expanded,
    minute: parseField(parts[0], 0, 59),
    hour: parseField(parts[1], 0, 23),
    dom: parseField(parts[2], 1, 31),
    month: parseField(parts[3], 1, 12, MONTH_ALIASES),
    dow: parseField(parts[4], 0, 6, DOW_ALIASES, true),
  };
}

export function validateCron(expression) {
  try {
    parseCron(expression);
    return { valid: true, error: null };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatList(items, lang) {
  if (items.length === 1) return items[0];
  const conj = lang === "id" ? " dan " : " and ";
  return `${items.slice(0, -1).join(", ")}${conj}${items[items.length - 1]}`;
}

function describeStepOrList(field, unitEn, unitId, lang) {
  const stepMatch = field.raw.match(/^\*\/(\d+)$/);
  if (stepMatch) {
    const n = Number(stepMatch[1]);
    return lang === "id" ? `Setiap ${n} ${unitId}` : `Every ${n} ${unitEn}${n > 1 ? "s" : ""}`;
  }
  return null;
}

export function explainCron(expression, { lang = "en" } = {}) {
  const l = lang === "id" ? "id" : "en";
  const parsed = parseCron(expression);
  const { minute, hour, dom, month, dow } = parsed;
  const parts = [];

  // Time part
  if (minute.isWildcard && hour.isWildcard) {
    parts.push(l === "id" ? "Setiap menit" : "Every minute");
  } else if (minute.values.length === 1 && hour.values.length === 1) {
    const hhmm = `${pad2(hour.values[0])}:${pad2(minute.values[0])}`;
    parts.push(l === "id" ? `Pada pukul ${hhmm}` : `At ${hhmm}`);
  } else {
    const minStep = describeStepOrList(minute, "minute", "menit", l);
    if (minStep) {
      parts.push(minStep);
    } else if (minute.isWildcard) {
      parts.push(l === "id" ? "Setiap menit" : "Every minute");
    } else {
      const mins = formatList(minute.values.map(pad2), l);
      parts.push(l === "id" ? `Pada menit ke-${mins}` : `At minute ${mins}`);
    }

    if (!hour.isWildcard) {
      const hrStep = describeStepOrList(hour, "hour", "jam", l);
      if (hrStep) {
        parts.push(hrStep.toLowerCase());
      } else if (/^\d+-\d+$/.test(hour.raw)) {
        const [s, e] = hour.raw.split("-").map(Number);
        parts.push(l === "id" ? `antara pukul ${pad2(s)}:00 hingga ${pad2(e)}:59` : `between ${pad2(s)}:00 and ${pad2(e)}:59`);
      } else {
        const hrs = formatList(hour.values.map((h) => `${pad2(h)}:00`), l);
        parts.push(l === "id" ? `pada jam ${hrs}` : `past hour ${hrs}`);
      }
    }
  }

  // Day of month
  if (!dom.isWildcard) {
    const domStr = formatList(dom.values.map(String), l);
    parts.push(l === "id" ? `pada tanggal ${domStr}` : `on day ${domStr} of the month`);
  }

  // Day of week
  if (!dow.isWildcard) {
    if (dow.values.join(",") === "1,2,3,4,5") {
      parts.push(l === "id" ? "setiap hari kerja (Senin–Jumat)" : "Monday through Friday");
    } else if (dow.values.join(",") === "0,6") {
      parts.push(l === "id" ? "setiap akhir pekan (Sabtu & Minggu)" : "on weekends (Saturday and Sunday)");
    } else {
      const names = dow.values.map((d) => LABELS[l].days[d]);
      parts.push(l === "id" ? `setiap hari ${formatList(names, l)}` : `on ${formatList(names, l)}`);
    }
  }

  // Month
  if (!month.isWildcard) {
    const mNames = month.values.map((m) => LABELS[l].months[m]);
    parts.push(l === "id" ? `di bulan ${formatList(mNames, l)}` : `in ${formatList(mNames, l)}`);
  }

  return parts.join(", ");
}

/**
 * Compute the next `count` execution Date objects after `fromDate` (in UTC or local time).
 */
export function getNextRuns(expression, count = 5, fromDate = new Date(), { utc = false } = {}) {
  const parsed = parseCron(expression);
  const minSet = new Set(parsed.minute.values);
  const hrSet = new Set(parsed.hour.values);
  const domSet = new Set(parsed.dom.values);
  const monSet = new Set(parsed.month.values);
  const dowSet = new Set(parsed.dow.values);

  const results = [];
  const cursor = new Date(fromDate.getTime());
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);

  const maxLimit = new Date(fromDate.getTime());
  maxLimit.setFullYear(maxLimit.getFullYear() + 5);

  while (results.length < count && cursor <= maxLimit) {
    const month = (utc ? cursor.getUTCMonth() : cursor.getMonth()) + 1;
    if (!monSet.has(month)) {
      if (utc) {
        cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
        cursor.setUTCHours(0, 0, 0, 0);
      } else {
        cursor.setMonth(cursor.getMonth() + 1, 1);
        cursor.setHours(0, 0, 0, 0);
      }
      continue;
    }

    const dom = utc ? cursor.getUTCDate() : cursor.getDate();
    const dow = utc ? cursor.getUTCDay() : cursor.getDay();
    const dayMatches =
      !parsed.dom.isWildcard && !parsed.dow.isWildcard
        ? domSet.has(dom) || dowSet.has(dow)
        : domSet.has(dom) && dowSet.has(dow);

    if (!dayMatches) {
      if (utc) {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        cursor.setUTCHours(0, 0, 0, 0);
      } else {
        cursor.setDate(cursor.getDate() + 1);
        cursor.setHours(0, 0, 0, 0);
      }
      continue;
    }

    const hour = utc ? cursor.getUTCHours() : cursor.getHours();
    if (!hrSet.has(hour)) {
      if (utc) {
        cursor.setUTCHours(cursor.getUTCHours() + 1, 0, 0, 0);
      } else {
        cursor.setHours(cursor.getHours() + 1, 0, 0, 0);
      }
      continue;
    }

    const minute = utc ? cursor.getUTCMinutes() : cursor.getMinutes();
    if (!minSet.has(minute)) {
      cursor.setMinutes(cursor.getMinutes() + 1);
      continue;
    }

    results.push(new Date(cursor.getTime()));
    cursor.setMinutes(cursor.getMinutes() + 1);
  }

  return results;
}
