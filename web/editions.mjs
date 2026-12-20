import {timelines,path,selectGroups} from "./growth.mjs";
export {timelines};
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
const dollars = new Intl.NumberFormat("en-CA", {style:"currency", currency:"CAD"});
const money = value => value == null ? "Unavailable" : dollars.format(value);
const signed = value => value == null ? "Unavailable" : (value>0?"+":"") + money(value);
function change(row) {
  if (row.delta == null) return "Unavailable";
  if (row.percent == null) return signed(row.delta);
  const value = row.percent.toLocaleString("en-CA",{maximumFractionDigits:2,signDisplay:"exceptZero"});
  return signed(row.delta)+" ("+value+"%)";
}
function chip(name, value) {
  const card = el("div");
  card.append(el("span",name),el("strong",value));
  return card;
}
function showPath(box, group) {
  const {award, parts, last, missingTime, inconsistent} = group;
  box.append(
    el("h3",award.vendor),
    el("p",award.department+" · "+award.contract+" · "+(award.description || "No description")),
  );
  const metrics = el("div");
  metrics.className="path-totals";
  metrics.append(chip("Original award",money(award.original_value)),
    chip("Latest comparable total",money(last)), chip("Change from award",change(group)));
  box.append(metrics);
  if (missingTime) box.append(el("p","Missing or inconsistent reporting periods prevent identifying a latest total."));
  if (inconsistent) box.append(el("p","Original amounts differ. Check for a reused ID before comparing these records. Growth is withheld."));
  if (parts.at(-1).ambiguous) box.append(el("p","Several filings share the last quarter without a clear order. No final value is inferred."));
  if (award.original_value>0 && award.original_value<1)
    box.append(el("p","The original amount is under a dollar. A very small base can produce an extreme percentage. Check the filing."));
  const mode = $("chain-show").value;
  const value = item => mode==="delta" ? item.delta : mode==="amount" ? item.row.amendment_value : item.row.reported_contract_value;
  const values = parts.flatMap(part => part.rows.map(value)).filter(Number.isFinite);
  if(mode==="total" && Number.isFinite(award.original_value)) values.push(award.original_value);
  const low=Math.min(0,...values), high=Math.max(0,...values);
  const position=n=>100*(n-low)/(high-low || 1);
  function bar(parent, n, isAward) {
    const track = el("div");
    track.className="path-bar";
    track.setAttribute("aria-hidden","true");
    const fill=el("span");
    fill.style.width=Math.abs(position(n)-position(0))+"%";
    fill.style.left=position(Math.min(0,n))+"%";
    fill.className=isAward?"original":n<0?"decrease":"increase";
    const zero=el("i");
    zero.style.left=position(0)+"%";
    track.append(fill,zero);
    if(mode==="total" && Number.isFinite(award.original_value)){
      const marker=el("i");
      marker.className="award-mark";
      marker.style.left=position(award.original_value)+"%";
      track.append(marker);
    }
    parent.append(track);
  }
  box.append(el("p",mode==="total"?"Each bar shows one reported total in CAD. The dashed line marks the original award.":
    mode==="delta"?"Each bar shows a reported total minus the award in CAD. Reductions extend left of zero.":
    "Each bar shows only the amendment amount in CAD. Reductions extend left of zero."));
  const start = el("div");
  start.className="filing award";
  start.append(el("strong","Award · "+money(award.original_value)),
    el("span","Contract date "+award.date+" · "+(award.reporting_quarter || "Quarter unavailable")));
  if(mode==="total" && Number.isFinite(award.original_value)) bar(start,award.original_value,true);
  start.append(link(award.reference,award.source_url));
  if(award.reported_contract_value!==award.original_value) start.append(el("span","Reported total on award filing "+money(award.reported_contract_value)));
  box.append(start);
  for (const part of parts) {
    const section=el("div");
    section.className="path-period";
    section.append(el("h4",part.quarter+" · "+part.rows.length+(part.rows.length===1?" amendment":" amendments")));
    if(part.ambiguous) section.append(el("p","Order unknown. Filings appear by reference within this quarter."));
    else if(part.rows.length>1) section.append(el("p","Possible order based on the reported totals and changes. Approval dates are unknown."));
    else if(!part.reconciled && !missingTime && !inconsistent)
      section.append(el("p","This amount could not be reconciled to the previous total. Check for missing filings or a reused number."));
    for (const item of part.rows) {
      const {row}=item, n=value(item);
      const line = el("div");
      line.className="filing";
      const focus=mode==="total"?"Reported total "+money(n):mode==="delta"?"Since award "+change(item):"Amendment "+signed(n);
      line.append(el("strong",focus));
      if(Number.isFinite(n)) bar(line,n,false);
      const facts = [];
      if(mode!=="total")facts.push("Total "+money(row.reported_contract_value));
      if(mode!=="delta")facts.push("Since award "+change(item));
      if(mode!=="amount")facts.push("Amendment "+signed(row.amendment_value));
      line.append(el("span",facts.join(" · ")),link(row.reference,row.source_url));
      section.append(line);
    }
    box.append(section);
  }
}

export function showGroups(data) {
  groups = timelines(data.records).map(path);
  $("chain-date").textContent = "Selected capture " + data.captured_at.slice(0,10) + " · " +
    groups.length.toLocaleString("en-CA") + " possible contract histories. The filters here are independent of the disclosure search.";
  function draw(want) {
    const items = selectGroups(groups.filter(g=>
      matches([g.id,g.award.vendor,g.award.department,g.award.reference,
        ...g.parts.flatMap(p=>p.rows.map(x=>x.row.reference))].join(" "),$("chain-query").value)
    ),$("chain-sort").value);
    controls("chain",items,g=>g.award.vendor + " · " + g.award.contract + " · " +
      g.count + (g.count===1?" amendment":" amendments"),
      showPath,want);
    if (!items.length) $("chain-view").append(el("p","No contracts match. Clear the search or choose another group."));
  }
  $("chain-query").oninput = () => draw();
  $("chain-sort").onchange = () => draw();
  $("chain-show").onchange = () => $("chain-pick").onchange();
  $("chain-clear").onclick = () => {
    $("chain-query").value="";
    $("chain-sort").value="all";
    draw();
  };
  draw();
}
export function jumpToPath(row) {
  const match=groups.find(g=>g.id===row.group_key);
  if(!match) return null;
  const button=el("button","View contract growth timeline");
  button.type="button";
  button.onclick=()=>{
    button.closest("dialog")?.close();
    document.querySelector('#views a[href="#contract-path"]').click();
    $("chain-query").value=match.award.reference;
    $("chain-sort").value="all";
    $("chain-query").oninput();
    $("chain-pick").value=match.id;
    $("chain-pick").onchange();
    $("chain-pick").focus({preventScroll:true});
    $("contract-path").scrollIntoView();
  };
  return button;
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
