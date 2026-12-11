// ---------- Supabase ----------
// Вставь сюда свои значения: Supabase -> Project Settings -> API
const SUPABASE_URL = "https://lzjweczehzxkuixgnnyd.supabase.co";       // например "https://abcdxyz.supabase.co"
const SUPABASE_ANON_KEY = "sb_publishable_ZrIhZ3UC2XQMkyT8A0ENfg_bCfj7u3I";  // длинный ключ "anon public" (его можно держать в коде, это нормально)

const sb =
  SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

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

// Таблица по умолчанию. Поменять предметы или кредиты можно прямо здесь.
const COURSES = [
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
];

const DEFAULT_TABLE = { id: "default", name: "По умолчанию", courses: COURSES };

const STORAGE_KEY = "gpa-calculator-v2";
const OLD_STORAGE_KEY = "gpa-calculator-v1";
const MAX_ROWS = 30;

const $ = (id) => document.getElementById(id);
const listEl = $("list");

let state = load();

// ---------- Хранилище ----------
function cloneTable(t) {
  return { id: t.id, name: t.name, courses: t.courses.map((c) => ({ ...c })) };
}

function load() {
  let table = DEFAULT_TABLE;
  let grades = {};
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.table && Array.isArray(saved.table.courses)) {
      if (saved.table.id !== "default") table = saved.table;
      grades = saved.grades || {};
    } else {
      // старый формат: оценки лежали в одном объекте
      const old = JSON.parse(localStorage.getItem(OLD_STORAGE_KEY));
      if (old && old.grades) grades = { default: old.grades };
    }
  } catch (e) { /* localStorage недоступен — работаем без сохранения */ }
  return { table: cloneTable(table), grades };
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}

function currentGrades() {
  if (!state.grades[state.table.id]) state.grades[state.table.id] = {};
  return state.grades[state.table.id];
}

function creditsWord(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "кредит";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "кредита";
  return "кредитов";
}

function subjectsWord(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "предмет";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "предмета";
  return "предметов";
}

// ---------- Калькулятор ----------
function render() {
  $("table-name").textContent = state.table.name;
  listEl.innerHTML = "";
  const grades = currentGrades();

  state.table.courses.forEach((course) => {
    const li = document.createElement("li");
    const grade = grades[course.id];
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
      GRADES.map((g) => `<option value="${g.label}">${g.label}</option>`).join("");
    select.value = grade || "";
    select.addEventListener("change", () => {
      const g = currentGrades();
      if (select.value) g[course.id] = select.value;
      else delete g[course.id];
      save();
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
  const grades = currentGrades();

  state.table.courses.forEach((c) => {
    total += c.credits;
    const g = GRADES.find((x) => x.label === grades[c.id]);
    if (g) {
      counted += c.credits;
      points += g.value * c.credits;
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
  state.grades[state.table.id] = {};
  save();
  render();
});

function selectTable(table) {
  state.table = cloneTable(table);
  save();
  render();
}

// ---------- Диалоги ----------
document.querySelectorAll("dialog").forEach((d) => {
  d.addEventListener("click", (e) => {
    // клик по затемнению или по кнопке с data-close закрывает окно
    if (e.target === d || e.target.closest("[data-close]")) d.close();
  });
});

// ---------- Каталог ----------
const catalogDialog = $("catalog-dialog");
const catalogList = $("catalog-list");
const catalogStatus = $("catalog-status");
let catalogData = [];

async function openCatalog() {
  catalogDialog.showModal();
  $("catalog-search").value = "";
  catalogList.innerHTML = "";
  catalogStatus.textContent = "Загрузка…";

  const { data, error } = await sb
    .from("course_tables")
    .select("id, name, created_at, course_items(name, credits, position)")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    catalogStatus.textContent = "Не получилось загрузить каталог. Проверь интернет и попробуй ещё раз.";
    return;
  }

  catalogData = data.map((t) => ({
    id: t.id,
    name: t.name,
    courses: t.course_items
      .sort((a, b) => a.position - b.position)
      .map((it, i) => ({ id: "c" + i, name: it.name, credits: it.credits })),
  }));
  renderCatalog();
}

function renderCatalog() {
  const q = $("catalog-search").value.trim().toLowerCase();
  const items = catalogData.filter((t) => t.name.toLowerCase().includes(q));
  catalogList.innerHTML = "";

  if (!catalogData.length) {
    catalogStatus.textContent = "Пока никто не добавил таблицы. Создай первую!";
    return;
  }
  catalogStatus.textContent = items.length ? "" : "Ничего не найдено.";

  items.forEach((t) => {
    const totalCredits = t.courses.reduce((s, c) => s + c.credits, 0);

    const li = document.createElement("li");
    li.className = "cat-item";

    const details = document.createElement("details");
    const summary = document.createElement("summary");

    const title = document.createElement("span");
    title.className = "cat-title";
    title.textContent = t.name;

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

    const use = document.createElement("button");
    use.type = "button";
    use.textContent = "Использовать";
    use.addEventListener("click", () => {
      selectTable(t);
      catalogDialog.close();
    });

    li.append(details, use);
    catalogList.appendChild(li);
  });
}

$("catalog-search").addEventListener("input", renderCatalog);
$("open-catalog").addEventListener("click", openCatalog);

// ---------- Создание таблицы ----------
const createDialog = $("create-dialog");
const rowsEl = $("create-rows");
const errorEl = $("create-error");

function addRow(name = "", credits = "") {
  if (rowsEl.children.length >= MAX_ROWS) return;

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

function openCreate() {
  $("create-name").value = "";
  rowsEl.innerHTML = "";
  errorEl.textContent = "";
  addRow(); addRow(); addRow();
  createDialog.showModal();
}

$("open-create").addEventListener("click", openCreate);
$("add-row").addEventListener("click", () => {
  const input = addRow();
  if (input) input.focus();
});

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

  const { data, error } = await sb.rpc("create_course_table", { p_name: name, p_items: items });

  btn.disabled = false;
  btn.textContent = "Сохранить таблицу";

  if (error) {
    errorEl.textContent = "Не получилось сохранить. Попробуй ещё раз.";
    return;
  }

  selectTable({
    id: data,
    name,
    courses: items.map((it, i) => ({ id: "c" + i, name: it.name, credits: it.credits })),
  });
  createDialog.close();
});

if (sb) $("toolbar-actions").hidden = false;

render();
