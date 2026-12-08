const $ = (id) => document.getElementById(id);
const el = (tag, s) => {
  const n = document.createElement(tag);
  if (s != null) n.textContent = s;
  return n;
};
const link = (s, url) => {
  const a = el("a", s);
  a.href = url;
  return a;
};
const cash = (n) =>
  n == null
    ? "Not reported"
    : new Intl.NumberFormat("en-CA", {
        style: "currency",
        currency: "CAD",
        currencyDisplay: "code",
      }).format(n);
const label = (k) =>
  ({
    reported_contract_value: "Reported total",
    original_value: "Original amount",
    amendment_value: "Amendment amount",
    contract: "Procurement ID",
    kind: "Instrument",
    date: "Contract date",
  })[k] || k.replaceAll("_", " ");
const display = (k, x) =>
  x == null || x === ""
    ? "Not supplied"
    : k.endsWith("_value")
      ? cash(x)
      : String(x);
const matches = (s, q) =>
  q
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((w) => s.toLowerCase().includes(w));
let revisions = [],
  groups = [];
export function timelines(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!r.group_key) continue;
    if (!by.has(r.group_key)) by.set(r.group_key, []);
    by.get(r.group_key).push(r);
  }
  return [...by.values()]
    .filter(
      (g) =>
        g.filter((r) => r.kind === "Award").length === 1 &&
        g.some((r) => r.kind === "Amendment") &&
        g.every(
          (r) =>
            r.vendor_key &&
            r.vendor_key === g[0].vendor_key &&
            ["Award", "Amendment"].includes(r.kind),
        ),
    )
    .map((g) =>
      g.sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.reference.localeCompare(b.reference),
      ),
    )
    .sort((a, b) => b.length - a.length);
}
function controls(key, items, title, render, want) {
  const menu = $(key + "-pick");
  menu.replaceChildren(...items.map((r) => new Option(title(r), r.id)));
  if (items.some((r) => r.id === want)) menu.value = want;
  $(key + "-count").textContent = items.length.toLocaleString() + " matches";
  menu.disabled = !items.length;
  menu.onchange = () => {
    const box = $(key + "-view");
    box.replaceChildren();
    const row = items[menu.selectedIndex];
    if (row) render(box, row);
  };
  menu.onchange();
}
function revisionsView() {
  const p = new URLSearchParams(location.hash.slice(1)).get("revision");
  const items = revisions.filter(
    (r) =>
      matches(
        JSON.stringify([r.id, r.department, r.vendor, r.changes]),
        $("revision-query").value,
      ) &&
      (!$("money-only").checked ||
        Object.keys(r.changes).some((k) => k.endsWith("_value"))),
  );
  controls(
    "revision",
    items,
    (r) => r.after.date.slice(0, 10) + " · " + r.vendor + " · " + r.reference,
    (box, r) => {
      box.append(
        el("h3", r.vendor),
        el("p", r.department + " · " + r.reference),
      );
      const grid = el("div");
      grid.className = "paired";
      for (const [i, s] of [r.before, r.after].entries()) {
        const col = el("div");
        col.append(
          el(
            "strong",
            (i ? "Later capture · " : "Earlier capture · ") +
              s.date.slice(0, 10),
          ),
        );
        for (const [k, v] of Object.entries(r.changes))
          col.append(el("h4", label(k)), el("p", display(k, v[i])));
        col.append(link("Download this capture (.json.gz)", "./" + s.file));
        grid.append(col);
      }
      box.append(
        grid,
        link("Federal disclosure search", r.url),
        " · ",
        link(
          "Link to this comparison",
          "#revision=" + encodeURIComponent(r.id),
        ),
      );
    },
    p,
  );
}
export function showGroups(data) {
  groups = timelines(data.records).map((rows) => ({
    id: rows[0].group_key,
    rows,
  }));
  $("chain-date").textContent =
    "Selected capture " + data.captured_at.slice(0, 10);
  function draw() {
    const items = groups.filter((g) =>
      matches(
        [
          g.id,
          g.rows[0].vendor,
          g.rows[0].department,
          ...g.rows.map((r) => r.reference),
        ].join(" "),
        $("chain-query").value,
      ),
    );
    controls(
      "chain",
      items,
      (g) =>
        g.rows[0].vendor +
        " · " +
        g.rows[0].contract +
        " · " +
        g.rows.length +
        " filings",
      (box, g) => {
        const top = Math.max(
          1,
          ...g.rows.map((r) => Math.abs(r.reported_contract_value || 0)),
        );
        box.append(
          el("h3", g.rows[0].vendor),
          el("p", g.rows[0].department + " · " + g.rows[0].contract),
        );
        for (const r of g.rows) {
          const line = el("div");
          line.className = "filing";
          const v = r.reported_contract_value;
          line.append(
            link(r.date + " · " + r.kind + " · " + r.reference, r.source_url),
            el("strong", cash(v)),
          );
          const bar = el("div");
          bar.style.width = (100 * Math.abs(v || 0)) / top + "%";
          line.append(bar);
          line.append(
            el(
              "small",
              "Filed for " +
                (r.reporting_quarter || "an unspecified quarter") +
                (r.kind === "Amendment"
                  ? " · amendment " + cash(r.amendment_value)
                  : " · original " + cash(r.original_value)),
            ),
          );
          box.append(line);
        }
      },
    );
  }
  $("chain-query").oninput = draw;
  draw();
}
export async function initRevisions(load) {
  try {
    revisions = (await load("./data/revisions.json")).map((r) => ({
      ...r,
      id: r.id + "@" + r.after.date,
    }));
    $("revision-query").oninput = revisionsView;
    $("money-only").onchange = revisionsView;
    const follow = () => {
      if (location.hash.startsWith("#revision=")) {
        $("revision-query").value = "";
        $("money-only").checked = false;
        revisionsView();
        $("revisions").scrollIntoView();
      }
    };
    window.addEventListener("hashchange", follow);
    revisionsView();
    follow();
  } catch {
    $("revision-count").textContent = "Saved comparisons could not be loaded.";
  }
}
