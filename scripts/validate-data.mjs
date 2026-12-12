import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

function read(name) {
  const path = join(root, "data", name);
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    errors.push(`${name} is not valid JSON: ${error.message}`);
    return null;
  }
}

function req(file, obj, key, type) {
  if (obj == null || !(key in obj)) {
    errors.push(`${file}: missing ${key}`);
    return;
  }
  if (type === "string" && typeof obj[key] !== "string") errors.push(`${file}: ${key} must be a string`);
  if (type === "number" && typeof obj[key] !== "number") errors.push(`${file}: ${key} must be a number`);
  if (type === "array" && !Array.isArray(obj[key])) errors.push(`${file}: ${key} must be an array`);
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const GEO = new Set(["Open to all", "US only", "International (restricted list)", "Restricted / check"]);
const ELIG = new Set(["open", "restricted", "check"]);
const SOURCE = new Set(["government", "company"]);
const CURRENCY = new Set(["USD", "EUR", "SGD"]);

const meta = read("meta.json");
const competitions = read("competitions.json");
const directories = read("directories.json");
const platforms = read("government-platforms.json");
const highlights = read("highlights.json");
const xmon = read("x-monitoring.json");

for (const [name, file] of [
  ["meta.json", meta],
  ["competitions.json", competitions],
  ["directories.json", directories],
  ["government-platforms.json", platforms],
  ["highlights.json", highlights],
  ["x-monitoring.json", xmon],
]) {
  if (!file) continue;
  req(name, file, "lastUpdated", "string");
  if (file.lastUpdated && !DATE.test(file.lastUpdated)) errors.push(`${name}: lastUpdated must be YYYY-MM-DD`);
  if (meta?.lastUpdated && file.lastUpdated && file.lastUpdated !== meta.lastUpdated) {
    errors.push(`${name}: lastUpdated ${file.lastUpdated} does not match meta.json ${meta.lastUpdated}`);
  }
}

if (meta) {
  for (const key of ["title", "description", "siteUrl", "checkedOn", "prizeNote", "deadlineNote", "trackerNote", "weeklyCheck"]) {
    req("meta.json", meta, key, "string");
  }
  req("meta.json", meta, "notes", "array");
  if (!Array.isArray(meta.notes) || meta.notes.length === 0) errors.push("meta.json: notes must be a non-empty array");
}

if (competitions) {
  req("competitions.json", competitions, "competitions", "array");
  const names = new Set();
  for (const [index, item] of (competitions.competitions || []).entries()) {
    const where = `competitions[${index}] (${item?.name || "unnamed"})`;
    for (const key of ["name", "url", "organizer", "prize", "deadline", "deadlineDate", "format", "eligibility", "geography", "who", "source", "currency"]) {
      req(where, item, key, "string");
    }
    req(where, item, "prizeAmount", "number");
    req(where, item, "fields", "array");
    if (item?.name) {
      if (names.has(item.name)) errors.push(`${where}: duplicate name`);
      names.add(item.name);
    }
    if (item?.url && !item.url.startsWith("https://")) errors.push(`${where}: url must start with https://`);
    if (item?.deadlineDate && !DATE.test(item.deadlineDate)) errors.push(`${where}: deadlineDate must be YYYY-MM-DD`);
    if (item?.eligibility && !ELIG.has(item.eligibility)) errors.push(`${where}: bad eligibility`);
    if (item?.geography && !GEO.has(item.geography)) errors.push(`${where}: bad geography`);
    if (item?.source && !SOURCE.has(item.source)) errors.push(`${where}: bad source`);
    if (item?.currency && !CURRENCY.has(item.currency)) errors.push(`${where}: bad currency`);
    if (item?.prizeAmount != null && !(item.prizeAmount > 0)) errors.push(`${where}: prizeAmount must be positive`);
    if (Array.isArray(item?.fields) && item.fields.length === 0) errors.push(`${where}: fields must not be empty`);
    if (item?.eligibility === "open" && item?.geography && item.geography !== "Open to all") {
      errors.push(`${where}: open eligibility should use geography "Open to all" unless an explicit exception is documented`);
    }
  }
}

if (directories) {
  req("directories.json", directories, "intro", "string");
  req("directories.json", directories, "alertsIntro", "string");
  req("directories.json", directories, "directories", "array");
  req("directories.json", directories, "alsoChecked", "array");
  req("directories.json", directories, "aggregators", "array");
  (directories.directories || []).forEach((item, index) => {
    const where = `directories[${index}]`;
    for (const key of ["name", "url", "covers", "typicalPrize", "teamFit", "alerts"]) req(where, item, key, "string");
    req(where, item, "rank", "number");
    if (item?.rank !== index + 1) errors.push(`${where}: rank should be ${index + 1}`);
    if (item?.url && !item.url.startsWith("https://")) errors.push(`${where}: url must start with https://`);
  });
  for (const [key, fields] of [
    ["alsoChecked", ["name", "url", "verdict"]],
    ["aggregators", ["name", "url", "covers", "subscribe"]],
  ]) {
    (directories[key] || []).forEach((item, index) => {
      for (const field of fields) req(`${key}[${index}]`, item, field, "string");
      if (item?.url && !item.url.startsWith("https://")) errors.push(`${key}[${index}]: url must start with https://`);
    });
  }
}

if (platforms) {
  req("government-platforms.json", platforms, "groups", "array");
  const expected = ["us-federal", "third-party-hosts", "other-governments"];
  const ids = (platforms.groups || []).map((group) => group.id);
  if (ids.join(",") !== expected.join(",")) errors.push(`government groups must be ${expected.join(", ")}`);
  for (const group of platforms.groups || []) {
    req(group.id || "group", group, "title", "string");
    req(group.id || "group", group, "intro", "string");
    req(group.id || "group", group, "platforms", "array");
    (group.platforms || []).forEach((item, index) => {
      const where = `${group.id}[${index}]`;
      for (const key of ["name", "lists", "typicalPrize", "whoCanWin", "alerts", "status"]) req(where, item, key, "string");
      if (!(item?.url == null || (typeof item.url === "string" && item.url.startsWith("https://")))) {
        errors.push(`${where}: url must be an https URL or null`);
      }
    });
  }
}

if (highlights) {
  for (const key of ["topPicksIntro", "topPicksNote", "governmentPicksIntro", "governmentPicksNote"]) {
    req("highlights.json", highlights, key, "string");
  }
  for (const key of ["topPicks", "governmentPicks"]) {
    req("highlights.json", highlights, key, "array");
    (highlights[key] || []).forEach((item, index) => {
      for (const field of ["name", "url", "summary"]) req(`${key}[${index}]`, item, field, "string");
      if (item?.url && !item.url.startsWith("https://")) errors.push(`${key}[${index}]: url must start with https://`);
    });
  }
}

if (xmon) {
  for (const key of ["intro", "queryNotes", "howToGrow"]) req("x-monitoring.json", xmon, key, "string");
  for (const key of ["accounts", "queries", "ignore"]) req("x-monitoring.json", xmon, key, "array");
  const handles = new Set();
  (xmon.accounts || []).forEach((item, index) => {
    const where = `accounts[${index}]`;
    req(where, item, "handle", "string");
    req(where, item, "followers", "number");
    req(where, item, "why", "string");
    if (item?.handle && !/^@[A-Za-z0-9_]{1,15}$/.test(item.handle)) errors.push(`${where}: bad handle ${item.handle}`);
    if (item?.handle) {
      if (handles.has(item.handle.toLowerCase())) errors.push(`${where}: duplicate handle`);
      handles.add(item.handle.toLowerCase());
    }
  });
  (xmon.queries || []).forEach((item, index) => {
    if (typeof item !== "string" || item.length < 10) errors.push(`queries[${index}] must be a search string`);
  });
  (xmon.ignore || []).forEach((item, index) => {
    for (const field of ["handle", "reason"]) req(`ignore[${index}]`, item, field, "string");
  });
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const platformCount = (platforms?.groups || []).reduce((sum, group) => sum + group.platforms.length, 0);
console.log(
  `ok: ${competitions.competitions.length} competitions, ${directories.directories.length} directories, ${platformCount} government platforms, ${xmon.accounts.length} monitored X accounts, ${xmon.queries.length} X queries`
);
