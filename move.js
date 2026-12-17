"use strict";

// Переезд со старого адреса на gpaplan.vercel.app.
// Браузер хранит данные отдельно для каждого адреса, поэтому старый сайт один раз
// передаёт оценки и коды в части ссылки после #. На сервер эта часть не отправляется.
(() => {
  const GRADES = "gpa-calculator-v2";
  const OWNED = "gpa-owned-v1";
  const PLAIN = ["gpa-lang", "gpa-goal-v1", "gpa-reported-v1"];
  const isObject = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  const read = (key) => {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  };

  // Новый сайт: забираем данные и сразу убираем их из адресной строки
  const [table, packed] = location.hash.split(/[#&]move=/);
  if (packed) {
    history.replaceState(null, "", location.pathname + location.search + table);
    try {
      const data = JSON.parse(decodeURIComponent(packed));
      // То, что уже есть на новом сайте, важнее
      const grades = read(GRADES);
      if (isObject(data.grades)) {
        localStorage.setItem(GRADES, JSON.stringify({ grades: { ...data.grades, ...(grades && grades.grades) } }));
      }
      if (isObject(data.owned)) localStorage.setItem(OWNED, JSON.stringify({ ...data.owned, ...read(OWNED) }));
      for (const key of PLAIN) {
        if (typeof data[key] === "string" && localStorage.getItem(key) === null) localStorage.setItem(key, data[key]);
      }
    } catch (e) {
      console.error("Не получилось перенести данные:", e);
    }
  }
})();
