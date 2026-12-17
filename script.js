"use strict";

// ---------- Настройки ----------
// Publishable key можно держать в коде: права ограничены в самой базе.
const SUPABASE_URL = "https://lzjweczehzxkuixgnnyd.supabase.co";
const SUPABASE_KEY = "sb_publishable_ZrIhZ3UC2XQMkyT8A0ENfg_bCfj7u3I";

// Шкалы на выбор. Новый id нужно добавить и в базу: ограничение course_tables_scale_check.
const SCALES = {
  "us4-67": {
    name: "4.0, A− = 3.67",
    max: 4,
    grades: [["A", 4], ["A-", 3.67], ["B+", 3.33], ["B", 3], ["B-", 2.67], ["C+", 2.33], ["C", 2], ["C-", 1.67], ["D+", 1.33], ["D", 1], ["F", 0]],
  },
  "us4-7": {
    name: "4.0, A− = 3.7",
    max: 4,
    grades: [["A", 4], ["A-", 3.7], ["B+", 3.3], ["B", 3], ["B-", 2.7], ["C+", 2.3], ["C", 2], ["C-", 1.7], ["D+", 1.3], ["D", 1], ["F", 0]],
  },
  "us4-plain": {
    nameKey: "plainScale",
    max: 4,
    grades: [["A", 4], ["B", 3], ["C", 2], ["D", 1], ["F", 0]],
  },
  "us43": {
    name: "4.3, A+ = 4.3",
    max: 4.3,
    grades: [["A+", 4.3], ["A", 4], ["A-", 3.7], ["B+", 3.3], ["B", 3], ["B-", 2.7], ["C+", 2.3], ["C", 2], ["C-", 1.7], ["D+", 1.3], ["D", 1], ["D-", 0.7], ["F", 0]],
  },
};
const DEFAULT_SCALE = "us4-67";

// Раньше таблица DMDT была зашита в код под id "default". Старые ссылки и оценки ведут сюда.
const DMDT_ID = "ff2b0263-4aca-4de1-84a2-3dec0130b52a";

const GRADES_KEY = "gpa-calculator-v2"; // оценки по каждой таблице
const OLD_KEY = "gpa-calculator-v1";
const OWNED_KEY = "gpa-owned-v1";       // коды редактирования своих таблиц
const CATALOG_KEY = "gpa-catalog-v1";   // последняя загруженная версия каталога
const ADMIN_KEY = "gpa-admin-v1";       // код админа, если он введён на этом устройстве
const GOAL_KEY = "gpa-goal-v1";         // желаемый GPA
const REPORTED_KEY = "gpa-reported-v1"; // на что уже пожаловались
const MAX_ROWS = 30;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// ---------- Мелочи ----------
const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const scaleName = (scale) => scale.name || t(scale.nameKey);
const gradeText = (label) => label.replace("-", "−"); // настоящий минус вместо дефиса

function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Код вида K7MP-4XQ2. Без похожих символов: 0 и O, 1, I и L
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function newCode() {
  let code = "";
  while (code.length < 8) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    if (byte < CODE_CHARS.length * 8) code += CODE_CHARS[byte % CODE_CHARS.length];
  }
  return code;
}
const showCode = (code) => (code.length === 8 ? code.replace(/(.{4})/, "$1-") : code);
// Регистр, пробелы и дефисы не важны. Старые длинные коды оставляем как есть.
function cleanCode(text) {
  const raw = text.trim();
  if (/^[0-9a-f]{32}$/i.test(raw) || UUID.test(raw)) return raw.toLowerCase();
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

let toastTimer;
function toast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("shown");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("shown"), 2600);
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    return false;
  }
}

// ---------- Хранилище браузера ----------
function readJSON(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* приватный режим */ }
}
function loadGrades() {
  const v2 = readJSON(GRADES_KEY);
  if (v2 && v2.grades) return v2.grades;
  const v1 = readJSON(OLD_KEY); // старый формат: оценки лежали в одном объекте
  if (v1 && v1.grades) return { default: v1.grades };
  return {};
}

const grades = loadGrades();             // { tableId: { courseId: "A" } }
const owned = readJSON(OWNED_KEY) || {}; // { tableId: "код" }
let adminCode = readJSON(ADMIN_KEY);
const codeFor = (id) => adminCode || owned[id];
const reported = readJSON(REPORTED_KEY) || [];
if (grades.default) {
  if (!grades[DMDT_ID]) grades[DMDT_ID] = grades.default;
  delete grades.default;
  writeJSON(GRADES_KEY, { grades });
}
const saveGrades = () => writeJSON(GRADES_KEY, { grades });
const saveOwned = () => writeJSON(OWNED_KEY, owned);

// ---------- База ----------
async function api(path, body) {
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method: body ? "POST" : "GET",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined,
    });
  } catch (e) {
    throw new Error("offline");
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { /* не JSON */ }
  if (!res.ok) {
    console.error("Supabase:", res.status, data || text);
    // P0001 — наши собственные коды ошибок, тексты к ним лежат в i18n.js
    throw new Error(data && data.code === "P0001" ? data.message : "unknown");
  }
  return data;
}

const TABLE_FIELDS = "select=id,name,scale,hidden,course_items(key,name,credits,position)";

function toTable(row) {
  return {
    id: row.id,
    name: row.name,
    hidden: row.hidden,
    scale: SCALES[row.scale] ? row.scale : DEFAULT_SCALE,
    courses: row.course_items
      .sort((a, b) => a.position - b.position)
      .map((it) => ({ id: it.key, name: it.name, credits: it.credits })),
  };
}

let remoteTables = readJSON(CATALOG_KEY) || []; // без сети показываем прошлую версию
let catalogState = "loading"; // loading | ready | error
let catalogError = "";

async function fetchCatalog() {
  catalogState = "loading";
  renderCatalog();
  try {
    const rows = await api(`course_tables?${TABLE_FIELDS}&order=created_at.desc&limit=500`);
    remoteTables = rows.map(toTable);
    writeJSON(CATALOG_KEY, remoteTables);
    catalogState = "ready";
    // Открытая таблица могла показаться из старой копии: подменяем свежей
    const fresh = currentTable && remoteTables.find((x) => x.id === currentTable.id);
    if (fresh && JSON.stringify(fresh) !== JSON.stringify(currentTable)) openTable(fresh);
  } catch (e) {
    catalogState = "error";
    catalogError = e.message;
  }
  renderCatalog();
}

async function fetchTable(id) {
  const rows = await api(`course_tables?${TABLE_FIELDS}&id=eq.${id}`);
  if (!rows.length) return null;
  const table = toTable(rows[0]);
  const i = remoteTables.findIndex((x) => x.id === id);
  if (i >= 0) remoteTables[i] = table;
  else remoteTables.unshift(table);
  return table;
}

// ---------- Расчёт ----------
function calculate(table) {
  const values = new Map(SCALES[table.scale].grades);
  const chosen = grades[table.id] || {};
  let points = 0, credits = 0, graded = 0;
  for (const c of table.courses) {
    const value = values.get(chosen[c.id]);
    if (value === undefined) continue;
    points += value * c.credits;
    credits += c.credits;
    graded += 1;
  }
  return { gpa: credits ? points / credits : null, credits, graded };
}

// ---------- Экраны: #t=<id> открывает таблицу ----------
let currentTable = null;

function show(view) {
  for (const id of ["view-catalog", "view-calc", "view-message"]) $(id).hidden = id !== view;
  $("back").hidden = view === "view-catalog";
}

function showMessage(title, text, retry) {
  document.title = t("title");
  $("message-title").textContent = title;
  $("message-text").textContent = text;
  $("message-retry").hidden = !retry;
  show("view-message");
}

async function route() {
  const match = location.hash.match(/^#t=(.+)$/);
  const id = match && match[1];
  if (id === "default") {
    location.replace(`#t=${DMDT_ID}`);
    return;
  }
  currentTable = null;
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  window.scrollTo(0, 0);

  if (!id) {
    document.title = t("title");
    show("view-catalog");
    renderCatalog();
    return;
  }
  const known = remoteTables.find((x) => x.id === id);
  if (known) return openTable(known);

  const missing = () => showMessage(t("missingTitle"), t("missingText"), false);
  if (!UUID.test(id)) return missing();

  showMessage(t("opening"), "", false);
  const stillHere = () => location.hash === `#t=${id}`;
  try {
    const table = await fetchTable(id);
    if (!stillHere()) return;
    if (table) openTable(table);
    else missing();
  } catch (e) {
    if (stillHere()) showMessage(t("failedTitle"), errorText(e.message), true);
  }
}

function openTable(table) {
  currentTable = table;
  document.title = `${table.name} | ${t("title")}`;
  show("view-calc");
  renderCalc();
}

window.addEventListener("hashchange", route);
$("message-retry").addEventListener("click", route);

// ---------- Калькулятор ----------
function renderCalc() {
  const table = currentTable;
  const scale = SCALES[table.scale];
  const labels = scale.grades.map(([label]) => label);
  const chosen = grades[table.id] || {};

  $("table-name").textContent = table.name;
  $("edit-table").hidden = !codeFor(table.id);
  $("show-key").hidden = !owned[table.id];
  $("unhide").hidden = !(adminCode && table.hidden);
  $("report").hidden = !!codeFor(table.id) || reported.includes(table.id);

  $("list").replaceChildren(...table.courses.map((course) => {
    const li = el("li", "row");
    const select = el("select", "grade");
    select.setAttribute("aria-label", t("gradeFor", course.name));
    select.append(new Option("—", ""), ...labels.map((l) => new Option(gradeText(l), l)));
    select.value = labels.includes(chosen[course.id]) ? chosen[course.id] : "";
    select.classList.toggle("set", !!select.value);
    select.addEventListener("change", () => {
      select.classList.toggle("set", !!select.value);
      const own = grades[table.id] || (grades[table.id] = {});
      if (select.value) own[course.id] = select.value;
      else delete own[course.id];
      saveGrades();
      renderResult();
    });
    li.append(el("span", "name", course.name), el("span", "credits", course.credits), select);
    return li;
  }));

  $("scale-name").textContent = t("scaleTitle", scaleName(scale));
  $("scale-values").replaceChildren(...scale.grades.map(([label, value]) => {
    const pair = el("div");
    pair.append(el("dt", "", gradeText(label)), el("dd", "", value.toFixed(2)));
    return pair;
  }));
  renderResult();
}

function renderResult() {
  const { gpa, credits, graded } = calculate(currentTable);
  const total = currentTable.courses.reduce((s, c) => s + c.credits, 0);
  $("gpa").textContent = gpa === null ? "—" : gpa.toFixed(2);
  $("gpa-max").textContent = t("outOf", SCALES[currentTable.scale].max.toFixed(1));
  $("progress").textContent = graded
    ? t("progress", credits, total)
    : t("noGrades");
  $("reset").hidden = !graded;
  renderGoal();
}

// ---------- Цель ----------
const savedGoal = readJSON(GOAL_KEY);
$("goal").value = typeof savedGoal === "string" ? savedGoal : "3.5";
$("goal").addEventListener("input", () => {
  writeJSON(GOAL_KEY, $("goal").value);
  renderGoal();
});

$("to-goal").addEventListener("click", () => {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelector(".goal").scrollIntoView({ behavior: calm ? "auto" : "smooth" });
  $("goal").focus({ preventScroll: true });
});

function renderGoal() {
  const { courses, scale: scaleId, id } = currentTable;
  const scale = SCALES[scaleId];
  const answer = $("goal-answer");
  const plans = $("goal-plans");
  plans.replaceChildren();

  const text = $("goal").value.trim().replace(",", ".");
  const target = /^\d(\.\d{0,2})?$/.test(text) ? Number(text) : NaN;
  if (!(target >= 0.1 && target <= scale.max)) {
    answer.textContent = t("goalInvalid", scale.max.toFixed(1));
    return;
  }

  const result = planGoal(courses, grades[id] || {}, scale.grades, target);
  // Вниз, чтобы 3.497 не показалось как достигнутые 3.50
  const short = (n) => (Math.floor(n * 100 + 1e-6) / 100).toFixed(2);
  if (result.status === "done") {
    answer.textContent = t(result.reached ? "goalReached" : "goalMissed", short(result.gpa));
  } else if (result.status === "impossible") {
    answer.textContent = t("goalImpossible", short(result.best));
  } else if (result.status === "guaranteed") {
    answer.textContent = t("goalGuaranteed");
  } else {
    const need = (Math.ceil(result.need * 100 - 1e-6) / 100).toFixed(2);
    answer.textContent = t("goalNeed", result.left.length, result.leftCredits, need, result.between.map(gradeText));
    plans.append(plansTable(result, short), el("p", "hint", `${result.variants.length > 1 ? `${t("plansHint")} ` : ""}${t("goalHint")}`));
  }
}

function plansTable({ left, variants }, short) {
  const table = el("table", "plans");
  const cell = (tag, scope, text) => {
    const node = el(tag, "", text);
    if (scope) node.scope = scope;
    return node;
  };
  const line = (title, texts, tag) => {
    const tr = el("tr");
    tr.append(cell("th", tag ? "col" : "row", title), ...texts.map((x) => cell(tag || "td", tag && "col", x)));
    return tr;
  };
  const head = el("thead"), body = el("tbody"), foot = el("tfoot");
  head.append(line(t("subject"), variants.map((v) => t("plans")[v.id]), "th"));
  body.append(...left.map((c) => line(c.name, variants.map((v) => gradeText(v.grades.get(c.id))))));
  foot.append(line(t("plansTotal"), variants.map((v) => short(v.gpa))));
  table.append(head, body, foot);
  return table;
}

$("reset").addEventListener("click", () => {
  if (!confirm(t("resetConfirm"))) return;
  delete grades[currentTable.id];
  saveGrades();
  renderCalc();
});

$("share").addEventListener("click", async () => {
  const url = `${location.origin}${location.pathname}#t=${currentTable.id}`;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.share) {
    try {
      await navigator.share({ title: `GPA: ${currentTable.name}`, url });
      return;
    } catch (e) {
      if (e.name === "AbortError") return; // человек сам закрыл меню
    }
  }
  if (await copy(url)) toast(t("linkCopied"));
  else prompt(t("copyLink"), url);
});

$("report").addEventListener("click", async () => {
  const id = currentTable.id;
  if (!confirm(t("reportConfirm"))) return;
  $("report").disabled = true;
  try {
    await api("rpc/report_course_table", { p_id: id });
    reported.push(id);
    writeJSON(REPORTED_KEY, reported);
    if (currentTable && currentTable.id === id) $("report").hidden = true;
    toast(t("reported"));
  } catch (e) {
    toast(errorText(e.message));
  } finally {
    $("report").disabled = false;
  }
});

// ---------- Каталог ----------
function catalogSection(title, tables) {
  const section = el("section", "catalog-section");
  const list = el("ul", "rows");
  for (const table of tables) {
    const credits = table.courses.reduce((s, c) => s + c.credits, 0);
    const { gpa } = calculate(table);
    const link = el("a", "table-link");
    link.href = `#t=${table.id}`;
    const info = el("span", "table-info");
    info.append(
      el("span", "name", table.name),
      el("span", "meta", table.hidden ? t("hiddenMeta") : t("tableMeta", table.courses.length, credits))
    );
    link.append(info);
    if (gpa !== null) {
      const mark = el("span", "table-gpa", gpa.toFixed(2));
      mark.setAttribute("aria-label", t("gpaLabel", gpa.toFixed(2)));
      link.append(mark);
    }
    const li = el("li");
    li.append(link);
    list.append(li);
  }
  section.append(el("h2", "", title), list);
  return section;
}

function renderCatalog() {
  $("admin-note").hidden = !adminCode;
  const raw = $("catalog-search").value.trim();
  const isMine = (x) => owned[x.id] || calculate(x).gpa !== null;
  const visible = remoteTables.filter((x) => !x.hidden || isMine(x) || adminCode);
  const found = visible.filter((x) => x.name.toLowerCase().includes(raw.toLowerCase()));
  const mine = found.filter(isMine);
  const others = found.filter((x) => !isMine(x));

  const sections = [];
  if (mine.length) sections.push(catalogSection(t("yourTables"), mine));
  if (others.length) sections.push(catalogSection(t(mine.length ? "otherTables" : "groupTables"), others));
  $("catalog-sections").replaceChildren(...sections);

  const status = $("catalog-status");
  const action = (text, className, onClick) => {
    const button = el("button", className, text);
    button.type = "button";
    button.addEventListener("click", onClick);
    return button;
  };
  status.replaceChildren();
  if (catalogState === "loading") {
    if (!visible.length) status.append(el("p", "", t("loading")));
  } else if (catalogState === "error") {
    status.append(el("p", "", `${t("loadFailed")} ${errorText(catalogError)}`), action(t("loadAgain"), "secondary", fetchCatalog));
  } else if (!visible.length) {
    status.append(el("p", "", t("emptyCatalog")));
  } else if (!found.length) {
    status.append(el("p", "", t("notFound", raw)), action(t("createThis"), "", () => openEditor(null, raw)));
  }
}

$("catalog-search").addEventListener("input", renderCatalog);

// ---------- Диалоги ----------
document.querySelectorAll("[data-close]").forEach((b) => {
  b.addEventListener("click", () => b.closest("dialog").close());
});

// ---------- Создание и изменение таблицы ----------
const rowsEl = $("create-rows");
let editing = null; // таблица, которую правим, или null при создании
let saving = false;

function renderScaleOptions() {
  $("scale-options").replaceChildren(...Object.entries(SCALES).map(([id, scale]) => {
    const label = el("label", "scale-option");
    const input = el("input");
    input.type = "radio";
    input.name = "scale";
    input.value = id;
    const text = el("span");
    const sample = scale.grades.slice(0, 4).map(([l, v]) => `${gradeText(l)} ${v}`).join(", ");
    text.append(el("span", "name", scaleName(scale)), el("span", "meta", sample));
    label.append(input, text);
    return label;
  }));
}

function updateRowButtons() {
  $("add-row").hidden = rowsEl.children.length >= MAX_ROWS;
  rowsEl.querySelectorAll("button").forEach((b) => { b.disabled = rowsEl.children.length === 1; });
}

function addRow(course) {
  if (rowsEl.children.length >= MAX_ROWS) return;
  const row = el("div", "create-row");
  // Ключ не меняется при правках, поэтому оценки группы остаются на своих предметах
  row.dataset.key = course ? course.id : randomId();

  const name = el("input");
  name.type = "text";
  name.maxLength = 60;
  name.placeholder = t("subject");
  name.setAttribute("aria-label", t("subjectName"));
  name.value = course ? course.name : "";

  const credits = el("input", "credits-input");
  credits.type = "text";
  credits.inputMode = "numeric";
  credits.maxLength = 2;
  credits.placeholder = "3";
  credits.setAttribute("aria-label", t("credits"));
  credits.value = course ? course.credits : "";
  credits.addEventListener("input", () => { credits.value = credits.value.replace(/\D/g, ""); });

  const del = el("button", "icon", "×");
  del.type = "button";
  del.setAttribute("aria-label", t("removeSubject"));
  del.addEventListener("click", () => { row.remove(); updateRowButtons(); });

  // Enter ведёт дальше по строкам, а не отправляет форму
  row.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
    e.preventDefault();
    if (e.target === name) return credits.focus();
    if (!row.nextElementSibling) addRow();
    if (row.nextElementSibling) row.nextElementSibling.querySelector("input").focus();
  });

  row.append(name, credits, del);
  rowsEl.append(row);
  updateRowButtons();
}

function openEditor(table, name = "") {
  editing = table;
  $("create-error").textContent = "";
  rowsEl.replaceChildren();
  $("create-title").textContent = t(table ? "editTable" : "newTable");
  $("create-name").value = table ? table.name : name.slice(0, 60);
  document.querySelector(`input[name="scale"][value="${table ? table.scale : DEFAULT_SCALE}"]`).checked = true;
  $("delete-table").hidden = !table;
  if (table) table.courses.forEach(addRow);
  else for (let i = 0; i < 4; i++) addRow();
  $("create-hint").textContent = t(table ? "editHint" : "newHint");
  $("create-dialog").showModal();
}

$("open-create").addEventListener("click", () => openEditor(null));
$("edit-table").addEventListener("click", () => openEditor(currentTable));
$("add-row").addEventListener("click", () => {
  addRow();
  rowsEl.lastElementChild.querySelector("input").focus();
});

function readEditor() {
  const fail = (message, input) => {
    $("create-error").textContent = message;
    input.focus();
    return null;
  };
  const name = $("create-name").value.trim();
  if (!name) return fail(t("needName"), $("create-name"));

  const items = [];
  for (const row of rowsEl.children) {
    const [n, c] = row.querySelectorAll("input");
    const subject = n.value.trim();
    const credits = Number(c.value);
    if (!subject && !c.value) continue; // пустую строку пропускаем
    if (!subject) return fail(t("needSubject"), n);
    if (!Number.isInteger(credits) || credits < 1) return fail(t("needCredits", subject), c);
    items.push({ key: row.dataset.key, name: subject, credits });
  }
  if (!items.length) return fail(t("needItems"), rowsEl.querySelector("input"));
  return { p_name: name, p_items: items, p_scale: document.querySelector('input[name="scale"]:checked').value };
}

$("create-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (saving) return;
  $("create-error").textContent = "";
  const payload = readEditor();
  if (!payload) return;

  const button = $("create-save");
  saving = button.disabled = true;
  button.textContent = t("saving");
  try {
    const isNew = !editing;
    let id;
    if (isNew) {
      const key = newCode();
      id = await api("rpc/create_course_table", { ...payload, p_key: key });
      owned[id] = key;
      saveOwned();
    } else {
      id = editing.id;
      await withCode("rpc/update_course_table", id, payload);
    }

    // Уже сохранено: показываем то, что отправили, без лишнего запроса
    const table = {
      id,
      name: payload.p_name,
      hidden: editing ? editing.hidden : false,
      scale: payload.p_scale,
      courses: payload.p_items.map((it) => ({ id: it.key, name: it.name, credits: it.credits })),
    };
    remoteTables = [table, ...remoteTables.filter((x) => x.id !== id)];
    $("create-dialog").close();

    if (isNew) {
      $("catalog-search").value = "";
      history.pushState(null, "", `#t=${id}`);
      window.scrollTo(0, 0);
      openTable(table);
      openKeyDialog(t("saved"));
    } else {
      openTable(table);
      toast(t("saved"));
    }
  } catch (err) {
    $("create-error").textContent = errorText(err.message);
  } finally {
    saving = button.disabled = false;
    button.textContent = t("save");
  }
});

// Запрос с кодом. false от базы значит, что код не подошёл: забываем его
async function withCode(path, id, body) {
  const ok = await api(path, { ...body, p_id: id, p_key: codeFor(id) });
  if (ok) return;
  if (adminCode) setAdmin(null);
  else {
    delete owned[id];
    saveOwned();
  }
  throw new Error("no_access");
}

$("delete-table").addEventListener("click", async () => {
  const { id, name } = editing;
  if (saving || !confirm(t("deleteConfirm", name))) return;
  saving = $("delete-table").disabled = true;
  try {
    await withCode("rpc/delete_course_table", id);
    remoteTables = remoteTables.filter((x) => x.id !== id);
    writeJSON(CATALOG_KEY, remoteTables);
    delete owned[id];
    delete grades[id];
    saveOwned();
    saveGrades();
    $("create-dialog").close();
    location.hash = "";
    toast(t("deleted"));
  } catch (e) {
    $("create-error").textContent = errorText(e.message);
  } finally {
    saving = $("delete-table").disabled = false;
  }
});

// ---------- Админ ----------
function setAdmin(code) {
  adminCode = code;
  try {
    if (code) writeJSON(ADMIN_KEY, code);
    else localStorage.removeItem(ADMIN_KEY);
  } catch (e) { /* приватный режим */ }
  renderCatalog();
}
$("admin-exit").addEventListener("click", () => setAdmin(null));
$("unhide").addEventListener("click", async () => {
  const table = currentTable;
  try {
    await withCode("rpc/unhide_course_table", table.id);
    table.hidden = false;
    $("unhide").hidden = true;
    toast(t("unhidden"));
  } catch (e) {
    toast(errorText(e.message));
  }
});

// ---------- Код редактирования ----------
function openKeyDialog(title) {
  $("key-title").textContent = title;
  $("key-value").value = showCode(owned[currentTable.id]);
  $("key-dialog").showModal();
}
$("show-key").addEventListener("click", () => openKeyDialog(t("editCode")));
$("key-copy").addEventListener("click", async () => {
  if (await copy($("key-value").value)) $("key-copy").textContent = t("copied");
  else $("key-value").select();
});
$("key-dialog").addEventListener("close", () => { $("key-copy").textContent = t("copyCode"); });

$("open-restore").addEventListener("click", () => {
  $("restore-key").value = "";
  $("restore-error").textContent = "";
  $("restore-dialog").showModal();
});

$("restore-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const key = cleanCode($("restore-key").value);
  const error = $("restore-error");
  error.textContent = key ? "" : t("needCode");
  if (!key) return;

  $("restore-save").disabled = true;
  try {
    const { admin, table_id: id } = await api("rpc/check_code", { p_code: key });
    if (admin) {
      setAdmin(key);
      $("restore-dialog").close();
      toast(t("adminEntered"));
      return;
    }
    if (!id) {
      error.textContent = t("wrongCode");
      return;
    }
    owned[id] = key;
    saveOwned();
    $("restore-dialog").close();
    location.hash = `t=${id}`;
  } catch (err) {
    error.textContent = errorText(err.message);
  } finally {
    $("restore-save").disabled = false;
  }
});

// ---------- Язык ----------
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((n) => { n.textContent = t(n.dataset.i18n); });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((n) => { n.placeholder = t(n.dataset.i18nPlaceholder); });
  document.querySelectorAll("[data-i18n-label]").forEach((n) => n.setAttribute("aria-label", t(n.dataset.i18nLabel)));
  document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === lang));
  $("lang-offer-text").textContent = t("offer");
  $("lang-keep").textContent = t("keep");
  $("lang-change").textContent = t("change");
  $("lang-change").lang = lang === "ru" ? "en" : "ru";
  renderScaleOptions();
}

function chooseLang(next) {
  try { localStorage.setItem(LANG_KEY, next); } catch (e) { /* приватный режим */ }
  $("lang-offer").hidden = true;
  if (next === lang) return;
  lang = next;
  applyLang();
  if (currentTable) openTable(currentTable);
  else route();
}

document.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => chooseLang(b.dataset.lang)));
$("lang-keep").addEventListener("click", () => chooseLang(lang));
$("lang-change").addEventListener("click", () => chooseLang(lang === "ru" ? "en" : "ru"));

// ---------- Старт ----------
applyLang();
$("lang-offer").hidden = !!savedLang();
route();
fetchCatalog();
