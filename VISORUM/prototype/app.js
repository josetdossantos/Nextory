const DEMO_COURSE = Object.freeze({
  id: "demo-quality-practice",
  title: "Qualidade na prática: observar, executar e comunicar",
  lessons: [
    { title: "Entender a orientação", heading: "Antes de começar, entenda o que precisa ser feito.", body: "Leia a orientação completa, identifique o resultado esperado e confirme se você tem os recursos necessários. Se alguma instrução estiver pouco clara, pergunte antes de improvisar.", practice: "Imagine que recebeu uma tarefa com uma etapa pouco clara. A atitude mais segura é confirmar a orientação antes de continuar." },
    { title: "Executar com atenção", heading: "Siga as etapas e observe os pontos importantes.", body: "Organize os recursos, siga a sequência definida e confira os pontos de qualidade durante a execução. Se uma condição necessária não estiver presente, interrompa a etapa de forma segura e peça orientação.", practice: "Antes de iniciar, confira se você compreendeu a sequência e se os recursos necessários estão disponíveis." },
    { title: "Verificar e comunicar", heading: "Confira o resultado e comunique o que encontrar.", body: "Compare o resultado com o esperado. Se identificar dúvida, desvio ou condição insegura, registre os fatos e comunique pelo canal definido. Não esconda problemas nem altere procedimentos por conta própria.", practice: "Ao perceber um desvio, registre o que observou e comunique a pessoa responsável pelo canal definido." }
  ]
});

function scoreQuiz(answers) {
  const correct = { q1: "b", q2: "a" };
  const total = Object.keys(correct).length;
  const score = Object.entries(correct).filter(([key, value]) => answers?.[key] === value).length;
  return Object.freeze({ score, total, percentage: Math.round(score / total * 100), passed: score === total });
}

function calculateProgress(completed, total) {
  if (!Number.isInteger(total) || total < 1) throw new RangeError("total must be a positive integer");
  const count = Math.min(total, new Set(completed ?? []).size);
  return Object.freeze({ completed: count, total, percentage: Math.round(count / total * 100) });
}

function createCourseDraft({ title, description }) {
  const cleanTitle = String(title ?? "").trim();
  const cleanDescription = String(description ?? "").trim();
  if (!cleanTitle || !cleanDescription) throw new TypeError("Title and description are required");
  return Object.freeze({
    id: "draft-" + Date.now().toString(36),
    title: cleanTitle.slice(0, 100),
    description: cleanDescription.slice(0, 600),
    status: "draft",
    published: false
  });
}

function serializeDemoState(state) {
  return JSON.stringify({
    product: "VISORUM demo",
    dataClassification: "fictional",
    exportedAt: new Date().toISOString(),
    completedLessons: [...(state.completedLessons ?? [])],
    quizResult: state.quizResult ?? null,
    drafts: [...(state.drafts ?? [])]
  }, null, 2);
}

function init() {
  const $ = selector => document.querySelector(selector);
  const state = { lesson: 0, completedLessons: new Set(), quizResult: null, drafts: [] };
  const views = [...document.querySelectorAll(".view")];
  const tabs = [...document.querySelectorAll(".tab")];
  const lessonLinks = [...document.querySelectorAll(".lesson-link")];

  function showView(id) {
    views.forEach(view => { view.hidden = view.id !== id; });
    tabs.forEach(tab => {
      const active = tab.dataset.view === id;
      tab.classList.toggle("active", active);
      if (active) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    const heading = document.querySelector("#" + id + " h2");
    if (heading) heading.focus();
  }
  function updateProgress() {
    const progress = calculateProgress(state.completedLessons, DEMO_COURSE.lessons.length);
    $("#progress-label").textContent = progress.percentage + "%";
    $("#progress-fill").style.width = progress.percentage + "%";
    $("#progress-bar").setAttribute("aria-valuenow", String(progress.percentage));
    $("#progress-detail").textContent = progress.completed + " de " + progress.total + " unidades concluídas.";
    $("#score-detail").textContent = state.quizResult
      ? "Avaliação: " + state.quizResult.score + "/" + state.quizResult.total + " respostas corretas (" + state.quizResult.percentage + "%)."
      : "Avaliação ainda não realizada.";
  }
  function renderLesson() {
    const lesson = DEMO_COURSE.lessons[state.lesson];
    $("#lesson-step").textContent = "Unidade " + (state.lesson + 1) + " de " + DEMO_COURSE.lessons.length;
    $("#lesson-kicker").textContent = "UNIDADE " + (state.lesson + 1);
    $("#lesson-heading").textContent = lesson.heading;
    $("#lesson-heading").focus();
    $("#lesson-body").textContent = lesson.body;
    $("#lesson-practice").textContent = lesson.practice;
    $("#previous-lesson").disabled = state.lesson === 0;
    $("#next-lesson").disabled = state.lesson === DEMO_COURSE.lessons.length - 1;
    lessonLinks.forEach((link, index) => {
      link.classList.toggle("selected", index === state.lesson);
      if (index === state.lesson) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
    });
    $("#complete-lesson").textContent = state.completedLessons.has(state.lesson) ? "Unidade concluída" : "Marcar unidade como concluída";
  }
  tabs.forEach(tab => tab.addEventListener("click", () => showView(tab.dataset.view)));
  $("#start-course").addEventListener("click", () => { showView("learn"); renderLesson(); });
  lessonLinks.forEach(link => link.addEventListener("click", () => {
    state.lesson = Number(link.dataset.lesson); renderLesson(); $("#lesson-feedback").textContent = "";
  }));
  $("#previous-lesson").addEventListener("click", () => {
    state.lesson = Math.max(0, state.lesson - 1); renderLesson();
  });
  $("#next-lesson").addEventListener("click", () => {
    state.lesson = Math.min(DEMO_COURSE.lessons.length - 1, state.lesson + 1); renderLesson();
  });
  $("#complete-lesson").addEventListener("click", () => {
    state.completedLessons.add(state.lesson); updateProgress(); renderLesson();
    $("#lesson-feedback").textContent = "Unidade registrada como concluída nesta sessão.";
  });
  $("#quiz-form").addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    state.quizResult = scoreQuiz({ q1: data.get("q1"), q2: data.get("q2") });
    $("#quiz-result").textContent = state.quizResult.passed
      ? "Excelente! Você acertou todas as questões."
      : "Você acertou " + state.quizResult.score + " de " + state.quizResult.total + ". Revise as unidades e tente novamente.";
    updateProgress();
  });
  $("#draft-form").addEventListener("submit", event => {
    event.preventDefault();
    const draft = createCourseDraft({ title: $("#draft-title").value, description: $("#draft-description").value });
    state.drafts.push(draft);
    const output = $("#draft-output");
    output.replaceChildren();
    const heading = document.createElement("strong");
    heading.textContent = draft.title + " — Rascunho";
    const description = document.createElement("p");
    description.textContent = draft.description;
    output.append(heading, description);
    $("#draft-form").reset();
  });
  $("#export-data").addEventListener("click", () => {
    const blob = new Blob([serializeDemoState(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "visorum-demo-dados-ficticios.json";
    document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    $("#export-status").textContent = "Arquivo de demonstração preparado no navegador.";
  });
  renderLesson(); updateProgress();
}
globalThis.VISORUM = Object.freeze({ DEMO_COURSE, scoreQuiz, calculateProgress, createCourseDraft, serializeDemoState });
if (typeof document !== "undefined") init();