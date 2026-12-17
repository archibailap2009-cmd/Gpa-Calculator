"use strict";

// ---------- Что нужно получить, чтобы вышел нужный GPA ----------
// Считаем в сотых долях и целых числах, чтобы 3.5 не превращалось в 3.4999999.
// courses: [{ id, credits }], chosen: { id: "A" }, grades: [["A", 4], ...] от лучшей к худшей.
function planGoal(courses, chosen, grades, target) {
  const value = grades.map(([, v]) => Math.round(v * 100));
  const index = new Map(grades.map(([label], i) => [label, i]));
  const goal = Math.round(target * 100);

  const isGraded = (c) => index.has(chosen[c.id]);
  const left = courses.filter((c) => !isGraded(c));
  const total = courses.reduce((s, c) => s + c.credits, 0);
  const leftCredits = left.reduce((s, c) => s + c.credits, 0);
  const earned = courses.filter(isGraded).reduce((s, c) => s + c.credits * value[index.get(chosen[c.id])], 0);

  const gpaOf = (plan) => (earned + left.reduce((s, c) => s + c.credits * value[plan.get(c.id)], 0)) / total / 100;
  const reaches = (plan) => earned + left.reduce((s, c) => s + c.credits * value[plan.get(c.id)], 0) >= goal * total;
  const same = (level) => new Map(left.map((c) => [c.id, level]));

  const best = gpaOf(same(0));
  if (!left.length) return { status: "done", reached: earned >= goal * total, gpa: earned / total / 100 };
  if (!reaches(same(0))) return { status: "impossible", best };

  const lastPass = grades.length - 2; // последняя в шкале — F, её в расклады не берём
  if (reaches(same(grades.length - 1))) return { status: "guaranteed" };

  // Самая низкая оценка, которой хватит, если она одинаковая по всем предметам
  let even = 0;
  while (even < lastPass && reaches(same(even + 1))) even += 1;

  // Опускаем оценки по очереди, пока цель ещё достигается
  const lower = (start, order, floor) => {
    const plan = same(start);
    for (const c of order) {
      while (plan.get(c.id) < floor) {
        plan.set(c.id, plan.get(c.id) + 1);
        if (!reaches(plan)) { plan.set(c.id, plan.get(c.id) - 1); break; }
      }
    }
    return plan;
  };
  const small = [...left].sort((a, b) => a.credits - b.credits);
  const big = [...left].sort((a, b) => b.credits - a.credits);
  const floor = Math.max(index.get("C"), even); // ниже C не советуем, если цель сама этого не позволяет

  const variants = [
    { id: "even", plan: lower(even, small, Math.min(even + 1, lastPass)) },
    { id: "big", plan: lower(0, small, floor) },   // сильные оценки по предметам с большими кредитами
    { id: "small", plan: lower(0, big, floor) },   // наоборот: послабление на больших предметах
  ];
  const seen = new Set();
  const unique = variants.filter(({ plan }) => {
    const key = [...plan.values()].join();
    return !seen.has(key) && seen.add(key);
  });

  const need = Math.max(0, (goal * total - earned) / leftCredits / 100);
  let at = value.findIndex((v) => v <= need * 100 + 1e-9);
  if (at < 0) at = grades.length - 1;
  return {
    status: "possible",
    left,
    leftCredits,
    need,
    // средний балл ровно на оценке или между двумя соседними
    between: Math.abs(value[at] - need * 100) < 0.5 || at === 0 ? [grades[at][0]] : [grades[at][0], grades[at - 1][0]],
    variants: unique.map(({ id, plan }) => ({
      id,
      gpa: gpaOf(plan),
      grades: new Map([...plan].map(([cid, level]) => [cid, grades[level][0]])),
    })),
  };
}
