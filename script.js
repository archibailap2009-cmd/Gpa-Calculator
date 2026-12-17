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
    name: "4.0 без плюсов и минусов",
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

// Встроенная таблица: открывается, даже если база недоступна.
const DEFAULT_TABLE = {
  id: "default",
  name: "DMDT-1-25, 1 семестр",
  scale: DEFAULT_SCALE,
  courses: [
    { id: "eng",   name: "English Composition", credits: 6 },
    { id: "avd",   name: "АВД",                 credits: 6 },
    { id: "arv",   name: "АРВ",                 credits: 3 },
    { id: "up",    name: "УП",                  credits: 3 },
    { id: "bm",    name: "БМ",                  credits: 3 },
    { id: "km",    name: "КМ",                  credits: 3 },
    { id: "innov", name: "Инновации",           credits: 3 },
    { id: "sel",   name: "СЭЛ",                 credits: 3 },
    { id: "micro", name: "Микроэкономика",      credits: 3 },
    { id: "dm",    name: "ДМ",                  credits: 4 },
  ],
};

const GRADES_KEY = "gpa-calculator-v2"; // оценки по каждой таблице
const OLD_KEY = "gpa-calculator-v1";
const OWNED_KEY = "gpa-owned-v1";       // коды редактирования своих таблиц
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

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
const subjectsText = (n) => `${n} ${plural(n, "предмет", "предмета", "предметов")}`;
const creditsText = (n) => `${n} ${plural(n, "кредит", "кредита", "кредитов")}`;
const gradeText = (label) => label.replace("-", "−"); // настоящий минус вместо дефиса

function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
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
    throw new Error("Нет связи с базой. Проверь интернет и попробуй ещё раз.");
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { /* не JSON */ }
  if (!res.ok) {
    console.error("Supabase:", res.status, data || text);
    // P0001 — наши собственные понятные сообщения из функций базы
    throw new Error(data && data.code === "P0001" ? data.message : "База ответила ошибкой. Попробуй ещё раз через минуту.");
  }
  return data;
}

const TABLE_FIELDS = "select=id,name,scale,course_items(key,name,credits,position)";

function toTable(t) {
  return {
    id: t.id,
    name: t.name,
    scale: SCALES[t.scale] ? t.scale : DEFAULT_SCALE,
    courses: t.course_items
      .sort((a, b) => a.position - b.position)
      .map((it) => ({ id: it.key, name: it.name, credits: it.credits })),
  };
}

let remoteTables = [];
let catalogState = "loading"; // loading | ready | error
let catalogError = "";

async function fetchCatalog() {
  catalogState = "loading";
  renderCatalog();
  try {
    const rows = await api(`course_tables?${TABLE_FIELDS}&order=created_at.desc&limit=500`);
    remoteTables = rows.map(toTable);
    catalogState = "ready";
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
  const i = remoteTables.findIndex((t) => t.id === id);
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
}

function showMessage(title, text, retry) {
  document.title = "GPA калькулятор";
  $("message-title").textContent = title;
  $("message-text").textContent = text;
  $("message-retry").hidden = !retry;
  show("view-message");
}

async function route() {
  const match = location.hash.match(/^#t=(.+)$/);
  const id = match && match[1];
  currentTable = null;
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  window.scrollTo(0, 0);

  if (!id) {
    document.title = "GPA калькулятор";
    show("view-catalog");
    renderCatalog();
    return;
  }
  if (id === DEFAULT_TABLE.id) return openTable(DEFAULT_TABLE);

  const known = remoteTables.find((t) => t.id === id);
  if (known) return openTable(known);

  const missing = () => showMessage("Такой таблицы нет", "Проверь, что ссылка скопирована целиком, или найди группу в списке.", false);
  if (!UUID.test(id)) return missing();

  showMessage("Открываю таблицу…", "", false);
  const stillHere = () => location.hash === `#t=${id}`;
  try {
    const table = await fetchTable(id);
    if (!stillHere()) return;
    if (table) openTable(table);
    else missing();
  } catch (e) {
    if (stillHere()) showMessage("Таблица не загрузилась", e.message, true);
  }
}

function openTable(table) {
  currentTable = table;
  document.title = `${table.name} | GPA калькулятор`;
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
  $("edit-table").hidden = $("show-key").hidden = !owned[table.id];

  $("list").replaceChildren(...table.courses.map((course) => {
    const li = el("li", "row");
    const select = el("select", "grade");
    select.setAttribute("aria-label", `Оценка: ${course.name}`);
    select.append(new Option("—", ""), ...labels.map((l) => new Option(gradeText(l), l)));
    select.value = labels.includes(chosen[course.id]) ? chosen[course.id] : "";
    select.addEventListener("change", () => {
      const own = grades[table.id] || (grades[table.id] = {});
      if (select.value) own[course.id] = select.value;
      else delete own[course.id];
      saveGrades();
      renderResult();
    });
    li.append(el("span", "name", course.name), el("span", "credits", course.credits), select);
    return li;
  }));

  $("scale-name").textContent = `Шкала ${scale.name}`;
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
  $("gpa-max").textContent = `из ${SCALES[currentTable.scale].max.toFixed(1)}`;
  $("progress").textContent = graded
    ? `Учтено ${credits} из ${creditsText(total)}. Предметы без оценки не считаются.`
    : "Поставь первую оценку, и здесь появится GPA.";
  $("reset").hidden = !graded;
}

$("reset").addEventListener("click", () => {
  if (!confirm("Стереть все оценки в этой таблице?")) return;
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
  if (await copy(url)) toast("Ссылка скопирована. Твоих оценок в ней нет.");
  else prompt("Скопируй ссылку:", url);
});

// ---------- Каталог ----------
function catalogSection(title, tables) {
  const section = el("section", "catalog-section");
  const list = el("ul", "sheet rows");
  for (const t of tables) {
    const credits = t.courses.reduce((s, c) => s + c.credits, 0);
    const { gpa } = calculate(t);
    const link = el("a", "table-link");
    link.href = `#t=${t.id}`;
    const info = el("span", "table-info");
    info.append(
      el("span", "name", t.name),
      el("span", "meta", `${subjectsText(t.courses.length)}, ${creditsText(credits)}`)
    );
    link.append(info);
    if (gpa !== null) {
      const mark = el("span", "table-gpa", gpa.toFixed(2));
      mark.setAttribute("aria-label", `Твой GPA ${gpa.toFixed(2)}`);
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
  const raw = $("catalog-search").value.trim();
  const q = raw.toLowerCase();
  const found = [DEFAULT_TABLE, ...remoteTables].filter((t) => t.name.toLowerCase().includes(q));
  const isMine = (t) => owned[t.id] || calculate(t).gpa !== null;
  const mine = found.filter(isMine);
  const others = found.filter((t) => !isMine(t));

  const sections = [];
  if (mine.length) sections.push(catalogSection("Твои таблицы", mine));
  if (others.length) sections.push(catalogSection(mine.length ? "Остальные" : "Таблицы групп", others));
  $("catalog-sections").replaceChildren(...sections);

  const status = $("catalog-status");
  status.replaceChildren();
  if (catalogState === "loading") {
    status.append(el("p", "", "Загружаю таблицы групп…"));
  } else if (catalogState === "error") {
    const retry = el("button", "secondary", "Загрузить ещё раз");
    retry.type = "button";
    retry.addEventListener("click", fetchCatalog);
    status.append(el("p", "", `Таблицы других групп не загрузились. ${catalogError}`), retry);
  } else if (!found.length) {
    const create = el("button", "", "Создать такую таблицу");
    create.type = "button";
    create.addEventListener("click", () => openEditor(null, raw));
    status.append(el("p", "", `«${raw}» пока никто не добавил.`), create);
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

$("scale-options").append(...Object.entries(SCALES).map(([id, scale]) => {
  const label = el("label", "scale-option");
  const input = el("input");
  input.type = "radio";
  input.name = "scale";
  input.value = id;
  const text = el("span");
  const sample = scale.grades.slice(0, 4).map(([l, v]) => `${gradeText(l)} ${v}`).join(", ");
  text.append(el("span", "name", scale.name), el("span", "meta", sample));
  label.append(input, text);
  return label;
}));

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
  name.placeholder = "Предмет";
  name.setAttribute("aria-label", "Название предмета");
  name.value = course ? course.name : "";

  const credits = el("input", "credits-input");
  credits.type = "text";
  credits.inputMode = "numeric";
  credits.maxLength = 2;
  credits.placeholder = "3";
  credits.setAttribute("aria-label", "Кредиты");
  credits.value = course ? course.credits : "";
  credits.addEventListener("input", () => { credits.value = credits.value.replace(/\D/g, ""); });

  const del = el("button", "icon", "×");
  del.type = "button";
  del.setAttribute("aria-label", "Убрать предмет");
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
  $("create-title").textContent = table ? "Изменить таблицу" : "Новая таблица";
  $("create-name").value = table ? table.name : name.slice(0, 60);
  document.querySelector(`input[name="scale"][value="${table ? table.scale : DEFAULT_SCALE}"]`).checked = true;
  if (table) table.courses.forEach(addRow);
  else for (let i = 0; i < 4; i++) addRow();
  $("create-hint").textContent = table
    ? "Изменения увидят все, кто пользуется таблицей. Их оценки сохранятся."
    : "Таблицу увидят все, а менять сможешь только ты. Оценки каждый ставит у себя, их никто не видит.";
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
  if (!name) return fail("Напиши название таблицы.", $("create-name"));

  const items = [];
  for (const row of rowsEl.children) {
    const [n, c] = row.querySelectorAll("input");
    const subject = n.value.trim();
    const credits = Number(c.value);
    if (!subject && !c.value) continue; // пустую строку пропускаем
    if (!subject) return fail("У предмета нет названия.", n);
    if (!Number.isInteger(credits) || credits < 1) return fail(`Укажи кредиты для «${subject}»: от 1 до 99.`, c);
    items.push({ key: row.dataset.key, name: subject, credits });
  }
  if (!items.length) return fail("Добавь хотя бы один предмет.", rowsEl.querySelector("input"));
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
  button.textContent = "Сохраняю…";
  try {
    const isNew = !editing;
    let id;
    if (isNew) {
      const key = randomId();
      id = await api("rpc/create_course_table", { ...payload, p_key: key });
      owned[id] = key;
      saveOwned();
    } else {
      id = editing.id;
      await api("rpc/update_course_table", { ...payload, p_id: id, p_key: owned[id] });
    }

    // Уже сохранено: показываем то, что отправили, без лишнего запроса
    const table = {
      id,
      name: payload.p_name,
      scale: payload.p_scale,
      courses: payload.p_items.map((it) => ({ id: it.key, name: it.name, credits: it.credits })),
    };
    remoteTables = [table, ...remoteTables.filter((t) => t.id !== id)];
    $("create-dialog").close();

    if (isNew) {
      $("catalog-search").value = "";
      history.pushState(null, "", `#t=${id}`);
      window.scrollTo(0, 0);
      openTable(table);
      openKeyDialog("Таблица сохранена");
    } else {
      openTable(table);
      toast("Таблица сохранена");
    }
  } catch (err) {
    $("create-error").textContent = err.message;
  } finally {
    saving = button.disabled = false;
    button.textContent = "Сохранить таблицу";
  }
});

// ---------- Код редактирования ----------
function openKeyDialog(title) {
  $("key-title").textContent = title;
  $("key-value").value = owned[currentTable.id];
  $("key-dialog").showModal();
}
$("show-key").addEventListener("click", () => openKeyDialog("Код редактирования"));
$("key-copy").addEventListener("click", async () => {
  if (await copy($("key-value").value)) $("key-copy").textContent = "Скопировано";
  else $("key-value").select();
});
$("key-dialog").addEventListener("close", () => { $("key-copy").textContent = "Скопировать код"; });

$("open-restore").addEventListener("click", () => {
  $("restore-key").value = "";
  $("restore-error").textContent = "";
  $("restore-dialog").showModal();
});

$("restore-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const key = $("restore-key").value.trim();
  const error = $("restore-error");
  error.textContent = key ? "" : "Вставь код.";
  if (!key) return;

  $("restore-save").disabled = true;
  try {
    const id = await api("rpc/find_course_table_by_key", { p_key: key });
    if (!id) {
      error.textContent = "Такого кода нет. Проверь, что скопировал его целиком.";
      return;
    }
    owned[id] = key;
    saveOwned();
    $("restore-dialog").close();
    location.hash = `t=${id}`;
  } catch (err) {
    error.textContent = err.message;
  } finally {
    $("restore-save").disabled = false;
  }
});

// ---------- Старт ----------
route();
fetchCatalog();
