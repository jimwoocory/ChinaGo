/* 小小棋友会 · 本地课堂记录存储 */
(function () {
  const KEY = "xxqy_records";

  function loadAll() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (e) {}
    return { lessons: {}, ageMode: "k4" };
  }

  function saveAll(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }

  function getLessonRec(lessonId) {
    const all = loadAll();
    if (!all.lessons[lessonId]) {
      all.lessons[lessonId] = {
        completed: false,
        completedAt: null,
        doneSteps: [],
        skippedSteps: [],
        note: ""
      };
    }
    return all.lessons[lessonId];
  }

  function updateLessonRec(lessonId, fn) {
    const all = loadAll();
    if (!all.lessons[lessonId]) {
      all.lessons[lessonId] = {
        completed: false,
        completedAt: null,
        doneSteps: [],
        skippedSteps: [],
        note: ""
      };
    }
    fn(all.lessons[lessonId]);
    saveAll(all);
    return all.lessons[lessonId];
  }

  function markStepDone(lessonId, stepId) {
    return updateLessonRec(lessonId, (r) => {
      if (!r.doneSteps.includes(stepId)) r.doneSteps.push(stepId);
      r.skippedSteps = r.skippedSteps.filter((s) => s !== stepId);
    });
  }

  function markStepSkipped(lessonId, stepId) {
    return updateLessonRec(lessonId, (r) => {
      if (!r.doneSteps.includes(stepId) && !r.skippedSteps.includes(stepId)) {
        r.skippedSteps.push(stepId);
      }
    });
  }

  function markLessonFinished(lessonId) {
    return updateLessonRec(lessonId, (r) => {
      r.completed = true;
      r.completedAt = new Date().toLocaleString("zh-CN");
    });
  }

  function setNote(lessonId, text) {
    return updateLessonRec(lessonId, (r) => { r.note = text; });
  }

  function setAgePref(age) {
    const all = loadAll();
    all.ageMode = age;
    saveAll(all);
  }

  function getAgePref() {
    const a = loadAll().ageMode;
    return ["age3", "k4", "k5"].includes(a) ? a : "k4";
  }

  window.XXQY_RECORDS = {
    loadAll,
    getLessonRec,
    markStepDone,
    markStepSkipped,
    markLessonFinished,
    setNote,
    setAgePref,
    getAgePref
  };
})();
