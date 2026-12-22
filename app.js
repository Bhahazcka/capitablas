// ==========================================
// CapiTablas - Lógica Pedagógica y de Voz
// TechRep SRL
// ==========================================

const STORAGE_KEY = "capitablas_progress_v1";

// Estado global
const state = {
  unlockedUpTo: 1,
  mastered: [], // Ej: [1, 2]
  voiceEnabled: true,
  currentTable: 1,
  phase: 1, // 1 = Escucha, 2 = Práctica en orden, 3 = Maestría mezclada
  questions: [],
  qIndex: 0,
  score: 0,
  isListeningList: false,
  listenTimeout: null,
  isRecording: false,
  lockedAnswer: false
};

// Referencias DOM
const screenMap = document.getElementById("screenMap");
const screenGame = document.getElementById("screenGame");
const tablesGrid = document.getElementById("tablesGrid");
const starsCounter = document.getElementById("starsCounter");
const btnToggleVoice = document.getElementById("btnToggleVoice");
const btnHome = document.getElementById("btnHome");

const pillPhase1 = document.getElementById("pillPhase1");
const pillPhase2 = document.getElementById("pillPhase2");
const pillPhase3 = document.getElementById("pillPhase3");

const capiSpeechText = document.getElementById("capiSpeechText");
const gameCapiAnim = document.getElementById("gameCapiAnim");

const viewListen = document.getElementById("viewListen");
const viewQuiz = document.getElementById("viewQuiz");
const viewResult = document.getElementById("viewResult");

const listenTitle = document.getElementById("listenTitle");
const listenList = document.getElementById("listenList");
const btnRepeatAll = document.getElementById("btnRepeatAll");
const btnStartPractice = document.getElementById("btnStartPractice");

const quizStageLabel = document.getElementById("quizStageLabel");
const quizCounterLabel = document.getElementById("quizCounterLabel");
const quizProgressBar = document.getElementById("quizProgressBar");
const questionText = document.getElementById("questionText");
const heardText = document.getElementById("heardText");
const btnSpeakQuestion = document.getElementById("btnSpeakQuestion");
const btnMic = document.getElementById("btnMic");
const micLabel = document.getElementById("micLabel");
const micSupportNote = document.getElementById("micSupportNote");
const optionsGrid = document.getElementById("optionsGrid");

const resultBadge = document.getElementById("resultBadge");
const resultTitle = document.getElementById("resultTitle");
const resultDesc = document.getElementById("resultDesc");
const btnRetryTable = document.getElementById("btnRetryTable");
const btnNextTable = document.getElementById("btnNextTable");

// ==========================================
// 1. Persistencia de Progreso
// ==========================================
function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      state.unlockedUpTo = data.unlockedUpTo || 1;
      state.mastered = Array.isArray(data.mastered) ? data.mastered : [];
    }
  } catch (e) {
    console.warn("No se pudo leer progreso guardado", e);
  }
}

function saveProgress() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        unlockedUpTo: state.unlockedUpTo,
        mastered: state.mastered
      })
    );
  } catch (e) {
    console.warn("No se pudo guardar progreso", e);
  }
}

// ==========================================
// 2. Efectos de Sonido (Web Audio API)
// ==========================================
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = "sine", duration = 0.18, delay = 0) {
  if (!state.voiceEnabled) return;
  try {
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime + delay);
    gain.gain.setValueAtTime(0.18, audioCtx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime + delay);
    osc.stop(audioCtx.currentTime + delay + duration);
  } catch (e) {}
}

function playSuccessSound() {
  playTone(523.25, "triangle", 0.15, 0);
  playTone(659.25, "triangle", 0.15, 0.12);
  playTone(783.99, "triangle", 0.28, 0.24);
}

function playErrorSound() {
  playTone(260, "sawtooth", 0.2, 0);
  playTone(210, "sawtooth", 0.28, 0.16);
}

function playFanfareSound() {
  playTone(523.25, "triangle", 0.16, 0);
  playTone(659.25, "triangle", 0.16, 0.14);
  playTone(783.99, "triangle", 0.16, 0.28);
  playTone(1046.5, "triangle", 0.45, 0.42);
}

// ==========================================
// 3. Síntesis de Voz (Text-to-Speech)
// ==========================================
function speak(text, onEndCallback = null) {
  capiSpeechText.textContent = text;
  if (!state.voiceEnabled || !("speechSynthesis" in window)) {
    if (onEndCallback) setTimeout(onEndCallback, 900);
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "es-ES";
  utterance.rate = 0.96; // Ritmo claro y amigable para niños
  utterance.pitch = 1.12;

  const voices = window.speechSynthesis.getVoices();
  const spanishVoice =
    voices.find((v) => v.lang.includes("es-MX") || v.lang.includes("es-419")) ||
    voices.find((v) => v.lang.includes("es"));
  if (spanishVoice) utterance.voice = spanishVoice;

  gameCapiAnim.classList.add("bounce");

  utterance.onend = () => {
    gameCapiAnim.classList.remove("bounce");
    if (onEndCallback) onEndCallback();
  };

  utterance.onerror = () => {
    gameCapiAnim.classList.remove("bounce");
    if (onEndCallback) onEndCallback();
  };

  window.speechSynthesis.speak(utterance);
}

if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

// ==========================================
// 4. Reconocimiento de Voz (Speech-to-Text)
// ==========================================
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "es-ES";
  recognition.interimResults = false;
  recognition.maxAlternatives = 3;

  recognition.onstart = () => {
    state.isRecording = true;
    btnMic.classList.add("listening");
    micLabel.textContent = "Escuchando... ¡Di el número!";
    heardText.textContent = "🎙️ Te escucho...";
    heardText.className = "heard-feedback";
  };

  recognition.onend = () => {
    state.isRecording = false;
    btnMic.classList.remove("listening");
    micLabel.textContent = "Hablar respuesta";
  };

  recognition.onerror = (event) => {
    state.isRecording = false;
    btnMic.classList.remove("listening");
    micLabel.textContent = "Hablar respuesta";
    if (event.error === "not-allowed") {
      heardText.textContent = "Permiso de micrófono bloqueado. Usa los botones de abajo 👇";
    } else {
      heardText.textContent = "No escuché bien. Intenta hablar de nuevo o toca el número.";
    }
  };

  recognition.onresult = (event) => {
    let spokenRaw = "";
    let parsedNum = null;

    for (let i = 0; i < event.results[0].length; i++) {
      const transcript = event.results[0][i].transcript;
      if (!spokenRaw) spokenRaw = transcript;
      const num = parseSpanishNumber(transcript);
      if (num !== null) {
        parsedNum = num;
        break;
      }
    }

    if (parsedNum !== null) {
      heardText.textContent = `Dijiste: "${spokenRaw}" (${parsedNum})`;
      checkAnswer(parsedNum);
    } else {
      heardText.textContent = `Escuché "${spokenRaw}", pero no entendí el número. ¡Intenta otra vez!`;
      speak("No entendí el número, repítelo por favor.");
    }
  };
} else {
  micSupportNote.textContent = "Tu navegador no soporta micrófono aquí. ¡Toca los botones grandes!";
}

function startListeningMic() {
  if (state.lockedAnswer) return;
  if (!recognition) {
    speak("Toca el botón con la respuesta correcta.");
    return;
  }
  window.speechSynthesis.cancel();
  if (state.isRecording) {
    recognition.stop();
    return;
  }
  try {
    recognition.start();
  } catch (e) {}
}

// Convierte palabras en español del 0 al 100 a número entero
function parseSpanishNumber(text) {
  const clean = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

  // 1. Buscar dígitos directos (ej. "24", "es 24")
  const digitMatch = clean.match(/\d+/);
  if (digitMatch) {
    return parseInt(digitMatch[0], 10);
  }

  // 2. Diccionario de palabras en español (1 al 100)
  const exactMap = {
    cero: 0, uno: 1, un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5,
    seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
    once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
    dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
    veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
    veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
    treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60,
    setenta: 70, ochenta: 80, noventa: 90, cien: 100
  };

  const words = clean.split(/\s+/);
  for (const w of words) {
    if (exactMap[w] !== undefined && w !== "treinta" && w !== "cuarenta" && w !== "cincuenta" && w !== "sesenta" && w !== "setenta" && w !== "ochenta" && w !== "noventa") {
      return exactMap[w];
    }
  }

  // Compuestos: "treinta y cinco", "cuarenta y dos", etc.
  const tensMap = {
    treinta: 30, cuarenta: 40, cincuenta: 50,
    sesenta: 60, setenta: 70, ochenta: 80, noventa: 90
  };

  for (let i = 0; i < words.length; i++) {
    const t = tensMap[words[i]];
    if (t !== undefined) {
      if (words[i + 1] === "y" && exactMap[words[i + 2]] !== undefined) {
        return t + exactMap[words[i + 2]];
      }
      return t;
    }
  }

  return null;
}

// ==========================================
// 5. Renderizado del Mapa de Tablas (1 al 10)
// ==========================================
function renderMap() {
  stopListenSequence();
  window.speechSynthesis.cancel();
  screenGame.classList.remove("active");
  screenMap.classList.add("active");
  btnHome.classList.add("hidden");

  starsCounter.textContent = `⭐ ${state.mastered.length} / 10 Tablas dominadas`;
  tablesGrid.innerHTML = "";

  for (let t = 1; t <= 10; t++) {
    const isMastered = state.mastered.includes(t);
    const isUnlocked = t <= state.unlockedUpTo || isMastered;

    const card = document.createElement("button");
    card.className = `table-card ${isMastered ? "mastered" : isUnlocked ? "unlocked" : "locked"}`;

    let badge = "🔒";
    let statusText = "Bloqueada";
    if (isMastered) {
      badge = "🏅";
      statusText = "¡Dominada!";
    } else if (isUnlocked) {
      badge = "🍊";
      statusText = "¡Jugar ahora!";
    }

    card.innerHTML = `
      <span class="table-badge">${badge}</span>
      <span class="table-num">Tabla del ${t}</span>
      <span class="table-status">${statusText}</span>
    `;

    card.addEventListener("click", () => {
      if (!isUnlocked) {
        speak(`Primero domina la tabla del ${state.unlockedUpTo} para abrir esta.`);
        return;
      }
      startTable(t);
    });

    tablesGrid.appendChild(card);
  }
}

// ==========================================
// 6. Flujo de Aprendizaje por Tabla
// ==========================================
function startTable(tableNum) {
  state.currentTable = tableNum;
  screenMap.classList.remove("active");
  screenGame.classList.add("active");
  btnHome.classList.remove("hidden");
  startPhase1Listen();
}

function updatePhasePills(activePhase) {
  [pillPhase1, pillPhase2, pillPhase3].forEach((pill, idx) => {
    const pNum = idx + 1;
    pill.classList.remove("active", "done");
    if (pNum < activePhase) pill.classList.add("done");
    if (pNum === activePhase) pill.classList.add("active");
  });
}

// FASE 1: Escucha y Repite
function startPhase1Listen() {
  state.phase = 1;
  updatePhasePills(1);
  viewListen.classList.remove("hidden");
  viewQuiz.classList.add("hidden");
  viewResult.classList.add("hidden");

  const t = state.currentTable;
  listenTitle.textContent = `Tabla del ${t}`;
  listenList.innerHTML = "";

  for (let i = 1; i <= 10; i++) {
    const item = document.createElement("div");
    item.className = "listen-item";
    item.id = `listen-row-${i}`;
    item.textContent = `${t} × ${i} = ${t * i}`;
    item.addEventListener("click", () => {
      stopListenSequence();
      highlightListenRow(i);
      speak(`${t} por ${i}... ${t * i}`);
    });
    listenList.appendChild(item);
  }

  playListenSequence();
}

function highlightListenRow(i) {
  document.querySelectorAll(".listen-item").forEach((el) => el.classList.remove("speaking"));
  const target = document.getElementById(`listen-row-${i}`);
  if (target) target.classList.add("speaking");
}

function stopListenSequence() {
  state.isListeningList = false;
  if (state.listenTimeout) clearTimeout(state.listenTimeout);
}

function playListenSequence() {
  stopListenSequence();
  state.isListeningList = true;
  const t = state.currentTable;

  speak(`Escucha con atención y repite conmigo la tabla del ${t}.`, () => {
    if (!state.isListeningList) return;
    let step = 1;

    function nextLine() {
      if (!state.isListeningList || step > 10) {
        if (state.isListeningList) {
          document.querySelectorAll(".listen-item").forEach((el) => el.classList.remove("speaking"));
          speak("¡Muy bien! Cuando estés lista, toca el botón verde para practicar.");
        }
        return;
      }
      highlightListenRow(step);
      const currentStep = step;
      step++;
      speak(`${t} por ${currentStep}... ${t * currentStep}`, () => {
        state.listenTimeout = setTimeout(nextLine, 450);
      });
    }

    nextLine();
  });
}

// FASES 2 y 3: Práctica Guiada y Maestría
function startQuizPhase(phaseNumber) {
  stopListenSequence();
  state.phase = phaseNumber;
  updatePhasePills(phaseNumber);

  viewListen.classList.add("hidden");
  viewQuiz.classList.remove("hidden");
  viewResult.classList.add("hidden");

  const t = state.currentTable;
  const base = [];
  for (let i = 1; i <= 10; i++) {
    base.push({ a: t, b: i, answer: t * i });
  }

  if (phaseNumber === 2) {
    quizStageLabel.textContent = "Fase 2: Práctica en Orden";
    state.questions = base;
    speak(`Ahora practiquemos en orden. Dime cuánto es...`);
  } else {
    quizStageLabel.textContent = "Fase 3: Prueba de Maestría";
    state.questions = shuffleArray(base);
    speak(`¡Desafío final de la tabla del ${t}! Vamos con preguntas mezcladas.`);
  }

  state.qIndex = 0;
  state.score = 0;
  setTimeout(renderQuestion, 1400);
}

function renderQuestion() {
  state.lockedAnswer = false;
  const q = state.questions[state.qIndex];
  const total = state.questions.length;

  quizCounterLabel.textContent = `${state.qIndex + 1} / ${total}`;
  quizProgressBar.style.width = `${((state.qIndex + 1) / total) * 100}%`;
  questionText.textContent = `${q.a} × ${q.b} = ?`;
  heardText.textContent = "Toca el micrófono y di el resultado";
  heardText.className = "heard-feedback";

  // Generar 4 opciones (1 correcta + 3 distractores cercanos)
  const opts = generateOptions(q.a, q.b, q.answer);
  optionsGrid.innerHTML = "";

  opts.forEach((val) => {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = val;
    btn.dataset.val = val;
    btn.addEventListener("click", () => checkAnswer(val));
    optionsGrid.appendChild(btn);
  });

  speak(`¿Cuánto es ${q.a} por ${q.b}?`);
}

function generateOptions(a, b, correct) {
  const set = new Set([correct]);
  const candidates = [
    a * (b + 1),
    a * Math.max(1, b - 1),
    correct + a,
    Math.max(1, correct - a),
    correct + 2,
    Math.max(1, correct - 2),
    correct + 10
  ];

  for (const c of shuffleArray(candidates)) {
    if (set.size < 4 && c !== correct && c > 0) {
      set.add(c);
    }
  }
  while (set.size < 4) {
    set.add(correct + set.size + 1);
  }
  return shuffleArray(Array.from(set));
}

function checkAnswer(chosen) {
  if (state.lockedAnswer) return;
  state.lockedAnswer = true;

  if (recognition && state.isRecording) {
    try { recognition.stop(); } catch (e) {}
  }

  const q = state.questions[state.qIndex];
  const isCorrect = chosen === q.answer;

  // Marcar botones visuales
  document.querySelectorAll(".option-btn").forEach((btn) => {
    const val = parseInt(btn.dataset.val, 10);
    if (val === q.answer) btn.classList.add("correct");
    else if (val === chosen && !isCorrect) btn.classList.add("wrong");
  });

  if (isCorrect) {
    state.score++;
    playSuccessSound();
    heardText.textContent = `¡Excelente! ${q.a} × ${q.b} = ${q.answer}`;
    heardText.className = "heard-feedback ok";

    const praises = [
      `¡Muy bien! ${q.answer}.`,
      `¡Correcto! ${q.a} por ${q.b} es ${q.answer}.`,
      `¡Genial! Sigue así.`
    ];
    const msg = praises[Math.floor(Math.random() * praises.length)];
    speak(msg, () => {
      setTimeout(advanceQuestion, 500);
    });
  } else {
    playErrorSound();
    heardText.textContent = `Casi... ${q.a} × ${q.b} es ${q.answer}`;
    heardText.className = "heard-feedback bad";

    // Refuerzo positivo y repetición de la respuesta correcta
    speak(`Casi. Recuerda que ${q.a} por ${q.b} es ${q.answer}. Repítelo: ${q.answer}.`, () => {
      setTimeout(advanceQuestion, 900);
    });
  }
}

function advanceQuestion() {
  state.qIndex++;
  if (state.qIndex < state.questions.length) {
    renderQuestion();
  } else {
    finishQuizPhase();
  }
}

function finishQuizPhase() {
  if (state.phase === 2) {
    // Terminó la práctica en orden -> pasa automáticamente al desafío de maestría
    speak(`¡Terminaste la práctica con ${state.score} de 10! Ahora vamos por tu medalla en la prueba final.`);
    setTimeout(() => startQuizPhase(3), 2400);
    return;
  }

  // Terminó Fase 3 (Maestría)
  viewQuiz.classList.add("hidden");
  viewResult.classList.remove("hidden");

  const t = state.currentTable;
  const passed = state.score >= 8;

  if (passed) {
    playFanfareSound();
    if (!state.mastered.includes(t)) {
      state.mastered.push(t);
    }
    if (t === state.unlockedUpTo && t < 10) {
      state.unlockedUpTo = t + 1;
    }
    saveProgress();

    resultBadge.textContent = "🏅";
    resultTitle.textContent = `¡Dominaste la Tabla del ${t}!`;
    resultDesc.textContent = `Lograste ${state.score} de 10 aciertos. ¡Capi está súper orgulloso!`;

    if (t < 10) {
      btnNextTable.classList.remove("hidden");
      btnNextTable.textContent = `Ir a la Tabla del ${t + 1} ➡️`;
    } else {
      btnNextTable.classList.add("hidden");
    }

    speak(`¡Felicidades! Dominaste la tabla del ${t} con ${state.score} aciertos. ¡Ganaste tu medalla!`);
  } else {
    playErrorSound();
    resultBadge.textContent = "🍊";
    resultTitle.textContent = "¡Ya casi lo logras!";
    resultDesc.textContent = `Lograste ${state.score} de 10. Necesitas 8 o más para ganar la medalla de la tabla del ${t}.`;
    btnNextTable.classList.add("hidden");

    speak(`Lograste ${state.score} de 10. Repasemos una vez más la tabla del ${t} para ganar tu medalla.`);
  }
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ==========================================
// 7. Eventos de Interfaz
// ==========================================
btnToggleVoice.addEventListener("click", () => {
  state.voiceEnabled = !state.voiceEnabled;
  btnToggleVoice.textContent = state.voiceEnabled ? "🔊" : "🔇";
  if (!state.voiceEnabled) {
    window.speechSynthesis.cancel();
  }
});

btnHome.addEventListener("click", () => {
  renderMap();
});

btnRepeatAll.addEventListener("click", () => {
  playListenSequence();
});

btnStartPractice.addEventListener("click", () => {
  startQuizPhase(2);
});

btnSpeakQuestion.addEventListener("click", () => {
  const q = state.questions[state.qIndex];
  if (q) speak(`¿Cuánto es ${q.a} por ${q.b}?`);
});

btnMic.addEventListener("click", () => {
  startListeningMic();
});

btnRetryTable.addEventListener("click", () => {
  startPhase1Listen();
});

btnNextTable.addEventListener("click", () => {
  if (state.currentTable < 10) {
    startTable(state.currentTable + 1);
  }
});

// Inicializar app
loadProgress();
renderMap();
