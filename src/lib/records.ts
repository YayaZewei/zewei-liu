export type LocaleText = {
  zh: string;
  en: string;
};

export type HistoryItem = {
  date: string;
  value: string;
  place: string;
  notes: string;
  photo: string;
};

export type SportEvent = {
  id: string;
  group: LocaleText;
  zh: string;
  en: string;
  better: "lower" | "higher";
  photo: string;
  best: HistoryItem;
  history: HistoryItem[];
};

export type BodyMetric = {
  id: string;
  zh: string;
  en: string;
  unit: string;
  value: string;
  date: string;
  history: { date: string; value: string }[];
};

export type RecordsFile = {
  sports: {
    public: boolean;
    events: SportEvent[];
  };
  body: {
    public: boolean;
    metrics: BodyMetric[];
  };
};

export type ShownResult = {
  source: "best" | "latest" | "empty";
  fields: HistoryItem;
};

const PHOTO_PATH = /^\/photos\/[a-z0-9][a-z0-9._-]*$/i;

export function stripJsonComments(input: string): string {
  let out = "";
  let i = 0;
  let inString = false;

  while (i < input.length) {
    const c = input[i];
    const next = input[i + 1];

    if (inString) {
      out += c;
      if (c === "\\") {
        if (next !== undefined) out += next;
        i += 2;
        continue;
      }
      if (c === '"') inString = false;
      i += 1;
      continue;
    }

    if (c === '"') {
      inString = true;
      out += c;
      i += 1;
      continue;
    }

    if (c === "/" && next === "*") {
      const end = input.indexOf("*/", i + 2);
      i = end === -1 ? input.length : end + 2;
      continue;
    }

    if (c === "/" && next === "/") {
      const end = input.indexOf("\n", i + 2);
      i = end === -1 ? input.length : end;
      continue;
    }

    out += c;
    i += 1;
  }

  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function expectString(value: unknown, path: string): string {
  if (typeof value !== "string") throw new Error(`${path} must be a string`);
  return value.trim();
}

function optionalString(value: unknown, path: string): string {
  if (value === undefined) return "";
  return expectString(value, path);
}

function expectBoolean(value: unknown, path: string, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") throw new Error(`${path} must be true or false`);
  return value;
}

export function safePhoto(path: string | undefined): string {
  const value = path?.trim() ?? "";
  if (!value) return "";
  if (!PHOTO_PATH.test(value) || value.includes("..")) {
    throw new Error(`photo must be a site path like /photos/sf-marathon.jpg, got ${value}`);
  }
  return value;
}

function parseHistoryItem(value: unknown, path: string): HistoryItem {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  return {
    date: optionalString(value.date, `${path}.date`),
    value: optionalString(value.value, `${path}.value`),
    place: optionalString(value.place, `${path}.place`),
    notes: optionalString(value.notes, `${path}.notes`),
    photo: safePhoto(optionalString(value.photo, `${path}.photo`)),
  };
}

function parseEvent(value: unknown, path: string): SportEvent {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  if (!isRecord(value.group)) throw new Error(`${path}.group must be an object`);
  const better = value.better;
  if (better !== "lower" && better !== "higher") {
    throw new Error(`${path}.better must be "lower" or "higher"`);
  }
  if (!Array.isArray(value.history)) throw new Error(`${path}.history must be an array`);
  return {
    id: expectString(value.id, `${path}.id`),
    group: {
      zh: expectString(value.group.zh, `${path}.group.zh`),
      en: expectString(value.group.en, `${path}.group.en`),
    },
    zh: expectString(value.zh, `${path}.zh`),
    en: expectString(value.en, `${path}.en`),
    better,
    photo: safePhoto(optionalString(value.photo, `${path}.photo`)),
    best: parseHistoryItem(value.best, `${path}.best`),
    history: value.history.map((item, index) => parseHistoryItem(item, `${path}.history[${index}]`)),
  };
}

function parseMetric(value: unknown, path: string): BodyMetric {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  if (!Array.isArray(value.history)) throw new Error(`${path}.history must be an array`);
  return {
    id: expectString(value.id, `${path}.id`),
    zh: expectString(value.zh, `${path}.zh`),
    en: expectString(value.en, `${path}.en`),
    unit: optionalString(value.unit, `${path}.unit`),
    value: optionalString(value.value, `${path}.value`),
    date: optionalString(value.date, `${path}.date`),
    history: value.history.map((item, index) => {
      const entry = parseHistoryItem(item, `${path}.history[${index}]`);
      return { date: entry.date, value: entry.value };
    }),
  };
}

export function parseRecords(text: string): RecordsFile {
  let data: unknown;
  try {
    data = JSON.parse(stripJsonComments(text));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`src/data/records.jsonc is not valid JSON: ${message}`);
  }
  if (!isRecord(data)) throw new Error("records file must be an object");
  if (!isRecord(data.sports)) throw new Error("sports must be an object");
  if (!isRecord(data.body)) throw new Error("body must be an object");
  if (!Array.isArray(data.sports.events)) throw new Error("sports.events must be an array");
  if (!Array.isArray(data.body.metrics)) throw new Error("body.metrics must be an array");

  const sportsEvents = data.sports.events.map((item, index) => parseEvent(item, `sports.events[${index}]`));
  const ids = new Set<string>();
  for (const event of sportsEvents) {
    if (ids.has(event.id)) throw new Error(`duplicate sports id ${event.id}`);
    ids.add(event.id);
  }
  const metrics = data.body.metrics.map((item, index) => parseMetric(item, `body.metrics[${index}]`));
  const metricIds = new Set<string>();
  for (const metric of metrics) {
    if (metricIds.has(metric.id)) throw new Error(`duplicate body id ${metric.id}`);
    metricIds.add(metric.id);
  }

  return {
    sports: {
      public: expectBoolean(data.sports.public, "sports.public", true),
      events: sportsEvents,
    },
    body: {
      public: expectBoolean(data.body.public, "body.public", true),
      metrics,
    },
  };
}

export function comparableScore(value: string): number | null {
  const text = value.trim();
  if (!text) return null;
  const hms = /^(\d+):([0-5]\d):([0-5]\d)$/.exec(text);
  if (hms) return Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]);
  const ms = /^(\d+):([0-5]\d)$/.exec(text);
  if (ms) return Number(ms[1]) * 60 + Number(ms[2]);
  const numeric = /^(-?\d+(?:\.\d+)?)(?:\s*[a-zA-Z%°/]+)?$/.exec(text);
  if (numeric) return Number(numeric[1]);
  return null;
}

function compareDate(a: { date: string }, b: { date: string }): number {
  if (a.date && b.date && a.date !== b.date) return a.date < b.date ? -1 : 1;
  if (a.date && !b.date) return -1;
  if (!a.date && b.date) return 1;
  return 0;
}

export function shownResult(event: SportEvent): ShownResult {
  const declared = event.best;
  const cardPhoto = event.photo || declared.photo;
  if (declared.value) {
    return {
      source: "best",
      fields: { ...declared, photo: declared.photo || cardPhoto },
    };
  }

  const scored = event.history.flatMap((item, index) => {
    const score = comparableScore(item.value);
    return score === null ? [] : [{ item, index, score }];
  });
  if (scored.length > 0) {
    const winner = scored.reduce((best, row) => {
      if (row.score === best.score) {
        if (row.item.date !== best.item.date) return row.item.date > best.item.date ? row : best;
        return row.index > best.index ? row : best;
      }
      if (event.better === "higher") return row.score > best.score ? row : best;
      return row.score < best.score ? row : best;
    });
    return {
      source: "best",
      fields: { ...winner.item, photo: winner.item.photo || cardPhoto },
    };
  }

  const written = event.history.filter((item) => item.value);
  if (written.length > 0) {
    const ordered = [...written].sort(compareDate);
    const latest = ordered[ordered.length - 1];
    return {
      source: "latest",
      fields: { ...latest, photo: latest.photo || cardPhoto },
    };
  }

  return {
    source: "empty",
    fields: {
      value: "",
      date: "",
      place: "",
      notes: "",
      photo: cardPhoto,
    },
  };
}

export function eventGroups(events: SportEvent[]): { zh: string; en: string; events: SportEvent[] }[] {
  const groups: { zh: string; en: string; events: SportEvent[] }[] = [];
  for (const event of events) {
    const last = groups[groups.length - 1];
    if (!last || last.zh !== event.group.zh || last.en !== event.group.en) {
      groups.push({ zh: event.group.zh, en: event.group.en, events: [event] });
    } else {
      last.events.push(event);
    }
  }
  return groups;
}

export function trendValues(metric: BodyMetric): number[] | null {
  const rows = [
    ...metric.history.map((item) => ({ date: item.date, value: item.value })),
    ...(metric.value ? [{ date: metric.date, value: metric.value }] : []),
  ].sort(compareDate);
  const numbers = rows.flatMap((row) => {
    const score = comparableScore(row.value);
    return score === null ? [] : [score];
  });
  return numbers.length >= 2 ? numbers : null;
}

export function sparklinePoints(values: number[], width = 120, height = 36): string {
  const pad = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values
    .map((value, index) => {
      const x = pad + (index * (width - pad * 2)) / Math.max(values.length - 1, 1);
      const y = height - pad - ((value - min) / span) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}
