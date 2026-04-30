const STORAGE_KEY = "study-vault-basic";
const readableExtensions = /\.(txt|md|csv|json|html)$/i;
const readableTypes = ["text/plain", "text/markdown", "text/csv", "application/json", "text/html"];

const state = loadState();
let quizQuestions = [];
let practiceQuestions = [];
let currentQuestion = 0;

const fileInput = document.querySelector("[data-file-input]");
const dropZone = document.querySelector("[data-drop-zone]");
const noteForm = document.querySelector("[data-note-form]");
const importInput = document.querySelector("[data-import-file]");
const libraryList = document.querySelector("[data-library-list]");
const quizBox = document.querySelector("[data-quiz-box]");
const practiceList = document.querySelector("[data-practice-list]");

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { documents: [] };
  } catch {
    return { documents: [] };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function cleanText(value) {
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wordCount(text) {
  return cleanText(text).split(/\s+/).filter(Boolean).length;
}

function uid() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getSentences() {
  return state.documents
    .flatMap((item) => cleanText(item.content).split(/(?<=[.!?])\s+/).map((sentence) => ({ ...item, sentence: sentence.trim() })))
    .filter((item) => item.sentence.length > 35);
}

function getImportantSentences(limit = 12) {
  const keywords = ["important", "because", "therefore", "means", "define", "effect", "cause", "process", "example", "remember", "exam", "test"];

  return getSentences()
    .map((item) => ({
      ...item,
      score: keywords.reduce((total, keyword) => total + (item.sentence.toLowerCase().includes(keyword) ? 1 : 0), 0) + Math.min(item.sentence.length / 130, 2)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

function buildQuestions() {
  const important = getImportantSentences(12);

  quizQuestions = important.map((item, index) => ({
    question: `Question ${index + 1}: Explain this idea from ${item.title}.`,
    answer: item.sentence
  }));

  practiceQuestions = important.map((item, index) => ({
    question: `${index + 1}. In your own words, explain: ${item.sentence.slice(0, 95)}...`,
    answer: item.sentence
  }));

  currentQuestion = 0;
  renderQuiz();
  renderPractice();
}

function emptyMessage(message) {
  return `<div class="empty-state"><h3>Nothing here yet.</h3><p>${message}</p></div>`;
}

function renderStats() {
  document.querySelector("[data-stat='documents']").textContent = state.documents.length;
}

function renderLibrary() {
  if (!state.documents.length) {
    libraryList.innerHTML = emptyMessage("Upload a file or paste notes to start building your study library.");
    return;
  }

  libraryList.innerHTML = state.documents.map((item) => `
    <article class="library-card">
      <div>
        <h3>${item.title}</h3>
        <p>${item.content ? cleanText(item.content).slice(0, 190) : "This file type cannot be read by the basic browser version. Paste the important notes manually to quiz yourself."}</p>
      </div>
      <div class="meta-row">
        <span>${item.type}</span>
        <span>${item.words} words</span>
      </div>
      <button class="small-button danger" type="button" data-delete="${item.id}">Delete</button>
    </article>
  `).join("");
}

function renderQuiz() {
  if (!quizQuestions.length) {
    quizBox.innerHTML = emptyMessage("Add notes, then press Generate Quiz & Practice Test.");
    return;
  }

  const question = quizQuestions[currentQuestion];
  quizBox.innerHTML = `
    <article class="quiz-card">
      <p class="eyebrow">Question ${currentQuestion + 1} of ${quizQuestions.length}</p>
      <h3>${question.question}</h3>
      <div class="answer" data-answer><p>${question.answer}</p></div>
      <div class="card-actions">
        <button class="button primary" type="button" data-action="show-answer">Show Answer</button>
        <button class="button light" type="button" data-action="previous">Previous</button>
        <button class="button dark" type="button" data-action="next">Next</button>
      </div>
    </article>
  `;
}

function renderPractice() {
  if (!practiceQuestions.length) {
    practiceList.innerHTML = emptyMessage("Generate a practice test after adding notes.");
    return;
  }

  practiceList.innerHTML = practiceQuestions.map((item, index) => `
    <article class="practice-card">
      <h3>${item.question}</h3>
      <div class="answer" data-practice-answer="${index}"><p>${item.answer}</p></div>
      <button class="small-button" type="button" data-show-practice="${index}">Show Suggested Answer</button>
    </article>
  `).join("");
}

function render() {
  renderStats();
  renderLibrary();
  renderQuiz();
  renderPractice();
}

async function addFiles(files) {
  for (const file of files) {
    const canRead = readableTypes.includes(file.type) || readableExtensions.test(file.name);
    const content = canRead ? cleanText(await file.text()) : "";

    state.documents.unshift({
      id: uid(),
      title: file.name,
      type: canRead ? "Readable file" : "File uploaded",
      content,
      words: wordCount(content)
    });
  }

  saveState();
}

fileInput.addEventListener("change", (event) => addFiles([...event.target.files]));

["dragenter", "dragover"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("is-dragging");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove("is-dragging");
  });
});

dropZone.addEventListener("drop", (event) => addFiles([...event.dataTransfer.files]));

noteForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(noteForm);
  const content = cleanText(formData.get("content"));

  state.documents.unshift({
    id: uid(),
    title: formData.get("title"),
    type: "Pasted notes",
    content,
    words: wordCount(content)
  });

  noteForm.reset();
  saveState();
});

document.addEventListener("click", (event) => {
  const action = event.target.dataset.action;
  const deleteId = event.target.dataset.delete;
  const practiceIndex = event.target.dataset.showPractice;

  if (action === "generate") buildQuestions();

  if (action === "show-answer") {
    document.querySelector("[data-answer]")?.classList.add("is-visible");
  }

  if (action === "next") {
    currentQuestion = Math.min(currentQuestion + 1, quizQuestions.length - 1);
    renderQuiz();
  }

  if (action === "previous") {
    currentQuestion = Math.max(currentQuestion - 1, 0);
    renderQuiz();
  }

  if (action === "clear" && confirm("Clear all saved study content?")) {
    state.documents = [];
    quizQuestions = [];
    practiceQuestions = [];
    saveState();
  }

  if (action === "export") {
    const file = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "study-vault-data.json";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  if (deleteId) {
    state.documents = state.documents.filter((item) => item.id !== deleteId);
    buildQuestions();
    saveState();
  }

  if (practiceIndex !== undefined) {
    document.querySelector(`[data-practice-answer="${practiceIndex}"]`)?.classList.add("is-visible");
  }
});

importInput.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const imported = JSON.parse(await file.text());
    state.documents = imported.documents || [];
    saveState();
  } catch {
    alert("That file could not be imported.");
  }
});

render();
