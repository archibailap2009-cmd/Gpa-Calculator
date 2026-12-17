"use strict";

// ---------- Словари ----------
function pluralRu(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

const TEXTS = {
  ru: {
    offer: "Сайт открыт на русском. Переключить на английский?",
    keep: "Оставить русский",
    change: "Switch to English",
    language: "Язык",
    title: "GPA калькулятор",
    lead: "Открой таблицу своей группы и поставь оценки. Предметы и кредиты в ней уже заполнены.",
    search: "Найти группу",
    createTable: "Создать таблицу",
    otherDevice: "Создавал таблицу на другом устройстве?",
    enterCode: "Ввести код редактирования",
    allTables: "Все таблицы",
    yourTables: "Твои таблицы",
    otherTables: "Остальные",
    groupTables: "Таблицы групп",
    tableMeta: (s, c) => `${s} ${pluralRu(s, "предмет", "предмета", "предметов")}, ${c} ${pluralRu(c, "кредит", "кредита", "кредитов")}`,
    hiddenMeta: "Скрыта из каталога из-за жалоб, по ссылке открывается",
    gpaLabel: (g) => `Твой GPA ${g}`,
    loading: "Загружаю таблицы групп…",
    loadFailed: "Список таблиц не обновился.",
    loadAgain: "Загрузить ещё раз",
    emptyCatalog: "Таблиц пока нет. Создай первую для своей группы.",
    notFound: (q) => `«${q}» пока никто не добавил.`,
    createThis: "Создать такую таблицу",
    opening: "Открываю таблицу…",
    missingTitle: "Такой таблицы нет",
    missingText: "Проверь, что ссылка скопирована целиком, или найди группу в списке.",
    failedTitle: "Таблица не загрузилась",
    retry: "Попробовать ещё раз",
    share: "Поделиться",
    edit: "Изменить",
    editCode: "Код редактирования",
    linkCopied: "Ссылка скопирована. Твоих оценок в ней нет.",
    copyLink: "Скопируй ссылку:",
    subjects: "Предметы",
    subject: "Предмет",
    credits: "Кредиты",
    grade: "Оценка",
    gradeFor: (s) => `Оценка: ${s}`,
    yourGpa: "Твой GPA",
    outOf: (m) => `из ${m}`,
    progress: (c, t) => `Учтено ${c} из ${t} ${pluralRu(t, "кредита", "кредитов", "кредитов")}. Предметы без оценки не считаются.`,
    noGrades: "Поставь первую оценку, и здесь появится GPA.",
    reset: "Стереть оценки",
    resetConfirm: "Стереть все оценки в этой таблице?",
    scaleTitle: (s) => `Шкала ${s}`,
    plainScale: "4.0 без плюсов и минусов",
    report: "Пожаловаться на таблицу",
    reportConfirm: "Пожаловаться на эту таблицу? Жалуйся на спам и оскорбления. После нескольких жалоб она пропадёт из каталога.",
    reported: "Жалоба отправлена",
    newTable: "Новая таблица",
    editTable: "Изменить таблицу",
    name: "Название",
    nameExample: "DMDT-1-25, 1 семестр",
    scaleLegend: "Шкала оценок",
    subjectsLegend: "Предметы и кредиты",
    subjectName: "Название предмета",
    removeSubject: "Убрать предмет",
    addSubject: "Добавить предмет",
    newHint: "Таблицу увидят все, а менять сможешь только ты. Оценки каждый ставит у себя, их никто не видит.",
    editHint: "Изменения увидят все, кто пользуется таблицей. Их оценки сохранятся.",
    cancel: "Отмена",
    save: "Сохранить таблицу",
    saving: "Сохраняю…",
    saved: "Таблица сохранена",
    needName: "Напиши название таблицы.",
    needSubject: "У предмета нет названия.",
    needCredits: (s) => `Укажи кредиты для «${s}»: от 1 до 99.`,
    needItems: "Добавь хотя бы один предмет.",
    keyText: "Сохрани код редактирования. С ним можно менять таблицу с другого устройства или после очистки браузера. Восстановить потерянный код нельзя. Группе его не отправляй: для неё есть ссылка.",
    copyCode: "Скопировать код",
    copied: "Скопировано",
    done: "Готово",
    restoreTitle: "Вернуть доступ к таблице",
    restore: "Вернуть доступ",
    needCode: "Вставь код.",
    wrongCode: "Такого кода нет. Проверь, что скопировал его целиком.",
    errors: {
      offline: "Нет связи с базой. Проверь интернет и попробуй ещё раз.",
      unknown: "База ответила ошибкой. Попробуй ещё раз через минуту.",
      rate_limit: "Слишком много действий подряд. Попробуй через час.",
      links_forbidden: "Убери ссылки из названий.",
      no_access: "Код редактирования не подходит к этой таблице.",
      bad_items: "Нужно от 1 до 30 предметов.",
      not_found: "Этой таблицы уже нет.",
    },
  },

  en: {
    offer: "This site is in English. Switch to Russian?",
    keep: "Keep English",
    change: "Перейти на русский",
    language: "Language",
    title: "GPA calculator",
    lead: "Open your group’s table and pick your grades. Subjects and credits are already filled in.",
    search: "Find your group",
    createTable: "Create table",
    otherDevice: "Created a table on another device?",
    enterCode: "Enter edit code",
    allTables: "All tables",
    yourTables: "Your tables",
    otherTables: "Other tables",
    groupTables: "Group tables",
    tableMeta: (s, c) => `${s} ${s === 1 ? "subject" : "subjects"}, ${c} ${c === 1 ? "credit" : "credits"}`,
    hiddenMeta: "Hidden from the list after reports, still opens by link",
    gpaLabel: (g) => `Your GPA ${g}`,
    loading: "Loading group tables…",
    loadFailed: "The list of tables didn’t update.",
    loadAgain: "Load again",
    emptyCatalog: "No tables yet. Create the first one for your group.",
    notFound: (q) => `Nobody has added “${q}” yet.`,
    createThis: "Create this table",
    opening: "Opening the table…",
    missingTitle: "This table doesn’t exist",
    missingText: "Check that you copied the whole link, or find your group in the list.",
    failedTitle: "The table didn’t load",
    retry: "Try again",
    share: "Share",
    edit: "Edit",
    editCode: "Edit code",
    linkCopied: "Link copied. It doesn’t include your grades.",
    copyLink: "Copy the link:",
    subjects: "Subjects",
    subject: "Subject",
    credits: "Credits",
    grade: "Grade",
    gradeFor: (s) => `Grade: ${s}`,
    yourGpa: "Your GPA",
    outOf: (m) => `out of ${m}`,
    progress: (c, t) => `Based on ${c} of ${t} ${t === 1 ? "credit" : "credits"}. Subjects without a grade don’t count.`,
    noGrades: "Pick your first grade to see your GPA.",
    reset: "Clear grades",
    resetConfirm: "Clear all grades in this table?",
    scaleTitle: (s) => `Scale: ${s}`,
    plainScale: "4.0 without pluses and minuses",
    report: "Report this table",
    reportConfirm: "Report this table? Use this for spam and abuse. After several reports it disappears from the list.",
    reported: "Report sent",
    newTable: "New table",
    editTable: "Edit table",
    name: "Name",
    nameExample: "CS-101, fall semester",
    scaleLegend: "Grading scale",
    subjectsLegend: "Subjects and credits",
    subjectName: "Subject name",
    removeSubject: "Remove subject",
    addSubject: "Add subject",
    newHint: "Everyone can see the table, but only you can edit it. Grades stay on each person’s device.",
    editHint: "Everyone who uses this table will see the changes. Their grades will stay.",
    cancel: "Cancel",
    save: "Save table",
    saving: "Saving…",
    saved: "Table saved",
    needName: "Enter a table name.",
    needSubject: "This subject has no name.",
    needCredits: (s) => `Enter credits for “${s}”, from 1 to 99.`,
    needItems: "Add at least one subject.",
    keyText: "Save your edit code. It lets you edit the table from another device or after clearing your browser. A lost code can’t be recovered. Don’t send it to your group: share the link instead.",
    copyCode: "Copy code",
    copied: "Copied",
    done: "Done",
    restoreTitle: "Restore access to a table",
    restore: "Restore access",
    needCode: "Paste the code.",
    wrongCode: "No table has this code. Check that you copied all of it.",
    errors: {
      offline: "Can’t reach the database. Check your connection and try again.",
      unknown: "The database returned an error. Try again in a minute.",
      rate_limit: "Too many actions in a row. Try again in an hour.",
      links_forbidden: "Remove links from the names.",
      no_access: "The edit code doesn’t match this table.",
      bad_items: "A table needs 1 to 30 subjects.",
      not_found: "This table no longer exists.",
    },
  },
};

// ---------- Выбор языка ----------
const LANG_KEY = "gpa-lang";
// Если язык устройства отсюда, русский привычнее английского
const RUSSIAN_NEARBY = ["ky", "kk", "uz", "tg", "be", "tt", "ba"];

function savedLang() {
  try {
    const l = localStorage.getItem(LANG_KEY);
    return TEXTS[l] ? l : null;
  } catch (e) { return null; }
}

function deviceLang() {
  const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "en"])
    .map((l) => l.toLowerCase().split("-")[0]);
  if (RUSSIAN_NEARBY.includes(list[0])) return "ru";
  return list.find((l) => TEXTS[l]) || "en";
}

let lang = savedLang() || deviceLang();
const t = (key, ...args) => {
  const value = TEXTS[lang][key];
  return typeof value === "function" ? value(...args) : value;
};
const errorText = (code) => TEXTS[lang].errors[code] || TEXTS[lang].errors.unknown;
