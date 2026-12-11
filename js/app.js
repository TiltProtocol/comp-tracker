const FIELD_ORDER = [
  "AI / ML",
  "Software",
  "Physics / Quantum",
  "Math / Algorithms",
  "Engineering / Hardware",
  "Science / Health",
  "Web3 / AI infra",
];

const state = {
  query: "",
  field: "All",
  source: "all",
  geo: "all",
  sort: "deadline",
};

let competitions = [];
let meta = null;

function dataUrl(file) {
  return new URL(`../data/${file}`, import.meta.url);
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

function extLink(href, text, className) {
  const link = el("a", {
    href,
    class: className || null,
    target: "_blank",
    rel: "noopener noreferrer",
  });
  link.append(document.createTextNode(text));
  link.append(el("span", { class: "arrow", "aria-hidden": "true" }, "↗"));
  link.append(el("span", { class: "sr" }, " (opens in a new tab)"));
  return link;
}

function formatUpdated(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatMoney(amount, currency) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function daysUntil(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400000);
}

function daysText(days) {
  if (days < 0) return "Past";
  if (days === 0) return "Today";
  if (days === 1) return "1 day";
  return `${days} days`;
}

function sourceLabel(source) {
  return source === "government" ? "Government" : "Company";
}

function cell(label, ...children) {
  return el("td", { "data-label": label }, children);
}

function setPressed(selector, attr, value) {
  document.querySelectorAll(selector).forEach((button) => {
    button.setAttribute("aria-pressed", String(button.getAttribute(attr) === value));
  });
}

function filtersActive() {
  return state.query !== "" || state.field !== "All" || state.source !== "all" || state.geo !== "all";
}

function filtered() {
  const query = state.query.trim().toLowerCase();
  const list = competitions.filter((item) => {
    if (state.field !== "All" && !item.fields.includes(state.field)) return false;
    if (state.source !== "all" && item.source !== state.source) return false;
    if (state.geo !== "all" && item.geography !== state.geo) return false;
    if (!query) return true;
    const haystack = [item.name, item.organizer, item.who, item.prize, item.format, item.fields.join(" ")]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
  list.sort((a, b) => {
    if (state.sort === "prize") {
      if (b.prizeAmount !== a.prizeAmount) return b.prizeAmount - a.prizeAmount;
      return a.deadlineDate < b.deadlineDate ? -1 : a.deadlineDate > b.deadlineDate ? 1 : a.name.localeCompare(b.name);
    }
    if (a.deadlineDate !== b.deadlineDate) return a.deadlineDate < b.deadlineDate ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return list;
}

function renderStats() {
  const government = competitions.filter((item) => item.source === "government").length;
  const company = competitions.length - government;
  const totals = {};
  for (const item of competitions) {
    totals[item.currency] = (totals[item.currency] || 0) + item.prizeAmount;
  }
  const other = Object.entries(totals)
    .filter(([currency]) => currency !== "USD")
    .map(([currency, amount]) => formatMoney(amount, currency))
    .join(" and ");
  const prizeCaption = other ? `USD face value, plus ${other}` : "USD face value";

  const cards = [
    [String(competitions.length), "Open competitions"],
    [formatMoney(totals.USD || 0, "USD"), prizeCaption],
    [String(government), "Government"],
    [String(company), "Company"],
  ];
  const root = document.getElementById("stats");
  root.replaceChildren(
    ...cards.map(([value, label]) => el("div", { class: "stat" }, [el("b", { text: value }), el("span", { text: label })]))
  );
}

function renderPicks(listId, noteId, items, note, lead) {
  const list = document.getElementById(listId);
  list.replaceChildren(
    ...items.map((item, index) =>
      el("li", { class: "pick" }, [
        el("span", { class: "pick-num", "aria-hidden": "true" }, String(index + 1)),
        el("div", {}, [el("h3", {}, extLink(item.url, item.name)), el("p", { text: item.summary })]),
      ])
    )
  );
  const noteEl = document.getElementById(noteId);
  noteEl.hidden = false;
  noteEl.replaceChildren(el("strong", { text: lead }), document.createTextNode(note));
}

function renderTable() {
  const rows = filtered();
  const body = document.getElementById("comp-body");
  body.replaceChildren(
    ...rows.map((item) => {
      const days = daysUntil(item.deadlineDate);
      const dayClass = days < 0 ? "days past" : days <= 14 ? "days soon" : "days";
      const geoClass = item.geography === "Open to all" ? "geo" : "geo caution";
      return el("tr", {}, [
        cell(
          "Competition",
          extLink(item.url, item.name, "comp-name"),
          el("span", { class: "meta-line" }, `${item.organizer} · ${item.format}`)
        ),
        cell("Prize", item.prize),
        cell("Deadline", item.deadline),
        cell("Days", el("span", { class: dayClass, text: daysText(days) })),
        cell("Field", item.fields.join(" · ")),
        cell(
          "Who can enter",
          el("span", { class: geoClass, text: item.geography }),
          el("p", { class: "who", text: item.who })
        ),
        cell("Source", el("span", { class: `badge badge-${item.source}`, text: sourceLabel(item.source) })),
      ]);
    })
  );

  const sortText = state.sort === "prize" ? "prize, largest face value first" : "soonest deadline";
  document.getElementById("result-count").textContent =
    `${rows.length} of ${competitions.length} shown, sorted by ${sortText}.`;
  document.getElementById("comp-empty").hidden = rows.length !== 0;
  document.getElementById("comp-table").hidden = rows.length === 0;
  document.getElementById("clear-filters").hidden = !filtersActive();
}

function renderDirectories(directories) {
  document.getElementById("dir-intro").textContent = directories.intro;
  document.getElementById("dir-body").replaceChildren(
    ...directories.directories.map((item) =>
      el("tr", {}, [
        cell("#", String(item.rank)),
        cell("Directory", extLink(item.url, item.name)),
        cell("Covers", item.covers),
        cell("Typical prize", item.typicalPrize),
        cell("Who it fits", item.teamFit),
        cell("Alerts and feeds", item.alerts),
      ])
    )
  );
  document.getElementById("alerts-intro").textContent = directories.alertsIntro;
  document.getElementById("agg-body").replaceChildren(
    ...directories.aggregators.map((item) =>
      el("tr", {}, [
        cell("Aggregator", extLink(item.url, item.name)),
        cell("Covers", item.covers),
        cell("How to subscribe", item.subscribe),
      ])
    )
  );
  document.getElementById("also-body").replaceChildren(
    ...directories.alsoChecked.map((item) =>
      el("tr", {}, [cell("Directory", extLink(item.url, item.name)), cell("Verdict", item.verdict)])
    )
  );
}

function platformName(item) {
  return item.url ? extLink(item.url, item.name) : document.createTextNode(item.name);
}

function renderPlatforms(platforms) {
  const total = platforms.groups.reduce((sum, group) => sum + group.platforms.length, 0);
  document.getElementById("platforms-lede").textContent =
    `${total} platforms checked on ${formatUpdated(platforms.lastUpdated)}, grouped by who runs them.`;

  const root = document.getElementById("platform-groups");
  root.replaceChildren(
    ...platforms.groups.map((group) => {
      const section = el("div", { class: "platform-group", id: group.id });
      const head = el("div", { class: "group-head" }, [
        el("h3", { text: group.title }),
        el("span", { class: "count-pill", text: `${group.platforms.length} platforms` }),
      ]);
      const intro = el("p", { class: "lede", text: group.intro });
      const bits = [head, intro];
      if (group.callout) {
        bits.push(el("div", { class: "callout" }, [el("strong", { text: group.calloutTitle }), document.createTextNode(group.callout)]));
      }
      const table = el("table", { class: "data" }, [
        el("caption", { class: "sr" }, `${group.title} challenge platforms`),
        el("thead", {}, [
          el("tr", {}, ["Platform", "What it lists", "Typical prize", "Who can win", "Alerts and feeds", "Status"].map((label) => el("th", { scope: "col", text: label }))),
        ]),
        el(
          "tbody",
          {},
          group.platforms.map((item) =>
            el("tr", {}, [
              cell("Platform", platformName(item)),
              cell("What it lists", item.lists),
              cell("Typical prize", item.typicalPrize),
              cell("Who can win", item.whoCanWin),
              cell("Alerts and feeds", item.alerts),
              cell("Status", item.status),
            ])
          )
        ),
      ]);
      bits.push(el("div", { class: "table-wrap" }, table));
      section.append(...bits);
      return section;
    })
  );
}

function fillFieldSelect() {
  const present = new Set(competitions.flatMap((item) => item.fields));
  const options = ["All", ...FIELD_ORDER.filter((field) => present.has(field))];
  const select = document.getElementById("field");
  select.replaceChildren(...options.map((field) => el("option", { value: field, text: field === "All" ? "All fields" : field })));
}

function wireFilters() {
  document.getElementById("search").addEventListener("input", (event) => {
    state.query = event.target.value;
    renderTable();
  });
  document.getElementById("field").addEventListener("change", (event) => {
    state.field = event.target.value;
    renderTable();
  });
  document.querySelectorAll("[data-sort]").forEach((button) => {
    button.addEventListener("click", () => {
      state.sort = button.getAttribute("data-sort");
      setPressed("[data-sort]", "data-sort", state.sort);
      renderTable();
    });
  });
  document.querySelectorAll("[data-source]").forEach((button) => {
    button.addEventListener("click", () => {
      state.source = button.getAttribute("data-source");
      setPressed("[data-source]", "data-source", state.source);
      renderTable();
    });
  });
  document.querySelectorAll("[data-geo]").forEach((button) => {
    button.addEventListener("click", () => {
      state.geo = button.getAttribute("data-geo");
      setPressed("[data-geo]", "data-geo", state.geo);
      renderTable();
    });
  });
  document.getElementById("clear-filters").addEventListener("click", () => {
    state.query = "";
    state.field = "All";
    state.source = "all";
    state.geo = "all";
    document.getElementById("search").value = "";
    document.getElementById("field").value = "All";
    setPressed("[data-source]", "data-source", "all");
    setPressed("[data-geo]", "data-geo", "all");
    renderTable();
  });
}

function renderStamp(iso, checkedOn) {
  document.getElementById("nav-updated").textContent = formatUpdated(iso);
  document.getElementById("nav-updated").setAttribute("datetime", iso);
  document.getElementById("hero-checked").textContent = `Last updated ${checkedOn}. Deadlines after that date only.`;
  document.getElementById("footer-line").textContent = `Last updated ${checkedOn}. Prize totals use each organizer's stated face value.`;
}

async function load(file) {
  const response = await fetch(dataUrl(file));
  if (!response.ok) throw new Error(`Could not load ${file} (${response.status})`);
  return response.json();
}

async function main() {
  try {
    const [metaFile, competitionFile, directories, platforms, highlights] = await Promise.all([
      load("meta.json"),
      load("competitions.json"),
      load("directories.json"),
      load("government-platforms.json"),
      load("highlights.json"),
    ]);
    meta = metaFile;
    competitions = competitionFile.competitions;
    renderStamp(meta.lastUpdated, meta.checkedOn);
    document.getElementById("tracker-note").textContent = `${meta.prizeNote} ${meta.deadlineNote}`;
    renderStats();
    document.getElementById("picks-intro").textContent = highlights.topPicksIntro;
    document.getElementById("gov-picks-intro").textContent = highlights.governmentPicksIntro;
    renderPicks("picks-list", "picks-note", highlights.topPicks, highlights.topPicksNote, "Check before you commit");
    renderPicks(
      "gov-picks-list",
      "gov-picks-note",
      highlights.governmentPicks,
      highlights.governmentPicksNote,
      "Mixed eligibility"
    );
    fillFieldSelect();
    wireFilters();
    renderTable();
    renderDirectories(directories);
    renderPlatforms(platforms);
    document.getElementById("weekly-check").textContent = meta.weeklyCheck;
    const notes = document.getElementById("notes-body");
    notes.className = "notes";
    notes.replaceChildren(...meta.notes.map((paragraph) => el("p", { text: paragraph })));
  } catch (error) {
    const box = document.getElementById("app-error");
    box.hidden = false;
    box.textContent = "The tracker data could not be loaded. Refresh the page from the site root so the data files resolve.";
    console.error(error);
  }
}

main();
