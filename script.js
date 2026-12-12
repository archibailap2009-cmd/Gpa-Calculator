// ---------- Supabase ----------
// Вставь свои значения: Supabase -> Settings -> API Keys (Publishable key) и Data API (Project URL)
const SUPABASE_URL = "https://lzjweczehzxkuixgnnyd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_ZrIhZ3UC2XQMkyT8A0ENfg_bCfj7u3I";

const sb =
  SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

// Шкала оценок (4.0). Если у вас другая — поменяйте значения здесь.
const GRADES = [
  { label: "A",  value: 4.0 },
  { label: "A-", value: 3.67 },
  { label: "B+", value: 3.33 },
  { label: "B",  value: 3.0 },
  { label: "B-", value: 2.67 },
  { label: "C+", value: 2.33 },
  { label: "C",  value: 2.0 },
  { label: "C-", value: 1.67 },
  { label: "D+", value: 1.33 },
  { label: "D",  value: 1.0 },
  { label: "F",  value: 0 },
];

// Встроенная таблица: всегда первая в каталоге. Предметы и кредиты меняются прямо здесь.
const DEFAULT_TABLE = {
  id: "default",
  name: "DMDT-1-25, 1 семестр",
  builtin: true,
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

const $ = (id) => document.getElementById(id);
const listEl = $("list");

// ---------- Хранилище ----------
function readJSON(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}

function loadGrades() {
  const v2 = readJSON(GRADES_KEY);
  if (v2 && v2.grades) return v2.grades;
  const v1 = readJSON(OLD_KEY); // старый формат: оценки лежали в одном объекте
  if (v1 && v1.grades) return { default: v1.grades };
  return {};
}

let grades = loadGrades();            // { tableId: { courseId: "A" } }
let owned = readJSON(OWNED_KEY) || {}; // { tableId: "код" }
let remoteTables = [];                 // таблицы из Supabase
let currentTable = null;
let editing = null;                    // таблица, которую сейчас правим (или null при создании)

const saveGrades = () => writeJSON(GRADES_KEY, { grades });
const saveOwned = () => writeJSON(OWNED_KEY, owned);

function currentGrades() {
  if (!grades[currentTable.id]) grades[currentTable.id] = {};
  return grades[currentTable.id];
}

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
const creditsWord = (n) => plural(n, "кредит", "кредита", "кредитов");
const subjectsWord = (n) => plural(n, "предмет", "предмета", "предметов");

// ---------- Экраны ----------
function showCatalog() {
  $("view-calc").hidden = true;
  $("view-catalog").hidden = false;
  currentTable = null;
  renderCatalog();
  window.scrollTo(0, 0);
}

function showCalc(table) {
  currentTable = table;
  $("view-catalog").hidden = true;
  $("view-calc").hidden = false;
  $("edit-table").hidden = !(sb && owned[table.id]);
  render();
  window.scrollTo(0, 0);
}

$("back").addEventListener("click", showCatalog);

// ---------- Калькулятор ----------
function render() {
  $("table-name").textContent = currentTable.name;
  listEl.innerHTML = "";
  const g = currentGrades();

  currentTable.courses.forEach((course) => {
    const li = document.createElement("li");
    const grade = g[course.id];
    li.className = "row" + (grade ? " graded" : "");

    const name = document.createElement("span");
    name.className = "name";
    name.textContent = course.name;

    const credits = document.createElement("span");
    credits.className = "credits";
    credits.textContent = `${course.credits} ${creditsWord(course.credits)}`;

    const pick = document.createElement("div");
    pick.className = "pick";

    const select = document.createElement("select");
    select.setAttribute("aria-label", `Оценка: ${course.name}`);
    select.innerHTML =
      `<option value="">Оценка</option>` +
      GRADES.map((x) => `<option value="${x.label}">${x.label}</option>`).join("");
    select.value = grade || "";
    select.addEventListener("change", () => {
      const cur = currentGrades();
      if (select.value) cur[course.id] = select.value;
      else delete cur[course.id];
      saveGrades();
      li.classList.toggle("graded", !!select.value);
      update();
    });
    pick.appendChild(select);

    li.append(name, credits, pick);
    listEl.appendChild(li);
  });

  update();
}

function update() {
  let points = 0, counted = 0, total = 0;
  const g = currentGrades();

  currentTable.courses.forEach((c) => {
    total += c.credits;
    const gr = GRADES.find((x) => x.label === g[c.id]);
    if (gr) {
      counted += c.credits;
      points += gr.value * c.credits;
    }
  });

  const gpa = counted ? points / counted : null;

  $("gpa").textContent = gpa === null ? "—" : gpa.toFixed(2);
  $("counted").textContent = counted;
  $("total").textContent = total;
  $("points").textContent = points.toFixed(2);
  $("bar-fill").style.width = gpa === null ? "0%" : `${(gpa / 4) * 100}%`;
}

$("reset").addEventListener("click", () => {
  grades[currentTable.id] = {};
  saveGrades();
  render();
});

// ---------- Диалоги ----------
document.querySelectorAll("dialog").forEach((d) => {
  d.addEventListener("click", (e) => {
    // клик по затемнению или по кнопке с data-close закрывает окно
    if (e.target === d || e.target.closest("[data-close]")) d.close();
  });
});

// ---------- Каталог ----------
const catalogList = $("catalog-list");
const catalogStatus = $("catalog-status");

async function fetchCatalog() {
  if (!sb) return;
  catalogStatus.textContent = "Загружаю таблицы других групп…";

  const { data, error } = await sb
    .from("course_tables")
    .select("id, name, created_at, course_items(name, credits, position)")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    console.error(error);
    catalogStatus.textContent = `Не получилось загрузить таблицы: ${error.message}`;
    return;
  }

  remoteTables = data.map((t) => ({
    id: t.id,
    name: t.name,
    courses: t.course_items
      .sort((a, b) => a.position - b.position)
      .map((it, i) => ({ id: "c" + i, name: it.name, credits: it.credits })),
  }));
  catalogStatus.textContent = "";
  if (currentTable && !currentTable.builtin) {
    const fresh = remoteTables.find((t) => t.id === currentTable.id);
    if (fresh) currentTable = fresh;
  }
  renderCatalog();
}

function renderCatalog() {
  const q = $("catalog-search").value.trim().toLowerCase();
  const all = [DEFAULT_TABLE, ...remoteTables];
  const items = all.filter((t) => t.name.toLowerCase().includes(q));
  catalogList.innerHTML = "";

  if (!items.length && !catalogStatus.textContent) {
    catalogStatus.textContent = "Ничего не найдено.";
  } else if (catalogStatus.textContent === "Ничего не найдено.") {
    catalogStatus.textContent = "";
  }

  items.forEach((t) => {
    const totalCredits = t.courses.reduce((s, c) => s + c.credits, 0);

    const li = document.createElement("li");
    li.className = "cat-item";

    const details = document.createElement("details");
    const summary = document.createElement("summary");

    const title = document.createElement("span");
    title.className = "cat-title";
    title.textContent = t.name;
    if (owned[t.id]) {
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = "твоя";
      title.append(" ", badge);
    }

    const meta = document.createElement("span");
    meta.className = "cat-meta";
    meta.textContent = `${t.courses.length} ${subjectsWord(t.courses.length)} · ${totalCredits} ${creditsWord(totalCredits)}`;

    summary.append(title, meta);

    const ul = document.createElement("ul");
    ul.className = "cat-courses";
    t.courses.forEach((c) => {
      const row = document.createElement("li");
      const n = document.createElement("span");
      n.textContent = c.name;
      const cr = document.createElement("span");
      cr.textContent = c.credits;
      row.append(n, cr);
      ul.appendChild(row);
    });
    details.append(summary, ul);

    const actions = document.createElement("div");
    actions.className = "cat-actions";

    const open = document.createElement("button");
    open.type = "button";
    open.textContent = "Открыть";
    open.addEventListener("click", () => showCalc(t));
    actions.appendChild(open);

    if (sb && owned[t.id]) {
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "secondary";
      edit.textContent = "Изменить";
      edit.addEventListener("click", () => openEditor(t));
      actions.appendChild(edit);
    }

    li.append(details, actions);
    catalogList.appendChild(li);
  });
}

$("catalog-search").addEventListener("input", renderCatalog);

// ---------- Создание и изменение таблицы ----------
const createDialog = $("create-dialog");
const rowsEl = $("create-rows");
const errorEl = $("create-error");

function addRow(name = "", credits = "") {
  if (rowsEl.children.length >= MAX_ROWS) return null;

  const row = document.createElement("div");
  row.className = "create-row";

  const n = document.createElement("input");
  n.type = "text";
  n.maxLength = 60;
  n.placeholder = "Название предмета";
  n.setAttribute("aria-label", "Название предмета");
  n.value = name;

  const c = document.createElement("input");
  c.type = "text";
  c.inputMode = "numeric";
  c.maxLength = 2; // не больше двух цифр
  c.placeholder = "3";
  c.setAttribute("aria-label", "Количество кредитов");
  c.value = credits;
  c.addEventListener("input", () => { c.value = c.value.replace(/\D/g, "").slice(0, 2); });

  const del = document.createElement("button");
  del.type = "button";
  del.className = "icon";
  del.setAttribute("aria-label", "Убрать предмет");
  del.textContent = "×";
  del.addEventListener("click", () => {
    if (rowsEl.children.length > 1) row.remove();
  });

  row.append(n, c, del);
  rowsEl.appendChild(row);
  return n;
}

// table = null — создаём новую, иначе правим существующую
function openEditor(table) {
  editing = table;
  errorEl.textContent = "";
  rowsEl.innerHTML = "";

  if (table) {
    $("create-title").textContent = "Изменить таблицу";
    $("create-name").value = table.name;
    table.courses.forEach((c) => addRow(c.name, String(c.credits)));
    $("create-hint").textContent = "Изменения увидят все, кто откроет эту таблицу. Оценки в калькуляторе привязаны к порядку предметов.";
  } else {
    $("create-title").textContent = "Новая таблица";
    $("create-name").value = "";
    addRow(); addRow(); addRow();
    $("create-hint").textContent = "Кредиты — целое число от 1 до 99. Таблицу увидят все, а менять её сможешь только ты — по коду, который покажем после сохранения.";
  }
  createDialog.showModal();
}

$("open-create").addEventListener("click", () => openEditor(null));
$("edit-table").addEventListener("click", () => openEditor(currentTable));
$("add-row").addEventListener("click", () => {
  const input = addRow();
  if (input) input.focus();
});

function newKey() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

$("create-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  errorEl.textContent = "";

  const name = $("create-name").value.trim();
  if (!name) { errorEl.textContent = "Напиши название таблицы."; return; }

  const items = [];
  for (const row of rowsEl.children) {
    const [n, c] = row.querySelectorAll("input");
    const subject = n.value.trim();
    const credits = c.value.trim();
    if (!subject && !credits) continue; // пустую строку пропускаем
    if (!subject) { errorEl.textContent = "У одного из предметов нет названия."; return; }
    if (!/^\d{1,2}$/.test(credits) || Number(credits) < 1) {
      errorEl.textContent = `«${subject}»: кредиты — целое число от 1 до 99.`;
      return;
    }
    items.push({ name: subject, credits: Number(credits) });
  }
  if (!items.length) { errorEl.textContent = "Добавь хотя бы один предмет."; return; }

  const btn = $("create-save");
  btn.disabled = true;
  btn.textContent = "Сохраняю…";

  let error;
  let createdKey = null;

  if (editing) {
    ({ error } = await sb.rpc("update_course_table", {
      p_id: editing.id,
      p_key: owned[editing.id],
      p_name: name,
      p_items: items,
    }));
  } else {
    createdKey = newKey();
    let data;
    ({ data, error } = await sb.rpc("create_course_table", {
      p_name: name,
      p_items: items,
      p_key: createdKey,
    }));
    if (!error) {
      owned[data] = createdKey;
      saveOwned();
    }
  }

  btn.disabled = false;
  btn.textContent = "Сохранить таблицу";

  if (error) {
    console.error(error);
    errorEl.textContent = `Не получилось сохранить: ${error.message}`;
    return;
  }

  createDialog.close();
  await fetchCatalog();

  if (createdKey) {
    $("key-value").value = createdKey;
    $("key-copy").textContent = "Скопировать";
    $("key-dialog").showModal();
  }
  if (currentTable) showCalc(currentTable); // обновить открытую таблицу
});

$("key-copy").addEventListener("click", async () => {
  const input = $("key-value");
  try {
    await navigator.clipboard.writeText(input.value);
  } catch (e) {
    input.select();
    document.execCommand("copy");
  }
  $("key-copy").textContent = "Скопировано";
});

// ---------- Вернуть доступ по коду ----------
$("open-restore").addEventListener("click", () => {
  $("restore-key").value = "";
  $("restore-error").textContent = "";
  $("restore-dialog").showModal();
});

$("restore-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const key = $("restore-key").value.trim();
  const err = $("restore-error");
  err.textContent = "";
  if (!key) { err.textContent = "Вставь код."; return; }

  const btn = $("restore-save");
  btn.disabled = true;
  const { data, error } = await sb.rpc("find_course_table_by_key", { p_key: key });
  btn.disabled = false;

  if (error) { err.textContent = `Ошибка: ${error.message}`; return; }
  if (!data) { err.textContent = "Такого кода нет. Проверь, что скопировал его целиком."; return; }

  owned[data] = key;
  saveOwned();
  $("restore-dialog").close();
  renderCatalog();
});

// ---------- Старт ----------
if (sb) {
  $("toolbar-actions").hidden = false;
  fetchCatalog();
}
showCatalog();
