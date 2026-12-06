const DATA_URL = "data.JSON";
// The previous page is retained as a fallback so its full vocabulary remains
// available while entries are added to data.JSON.
const LEGACY_URL = "https://raw.githubusercontent.com/EltayebAliAbdallaMohamed/opal-2/6159e82db6b717d4c566571891fdcda508f81914/index.html";

const elements = {
  searchForm: document.querySelector("#search-form"),
  searchInput: document.querySelector("#search-input"),
  clearSearch: document.querySelector("#clear-search"),
  searchMessage: document.querySelector("#search-message"),
  entryCard: document.querySelector("#entry-card"),
  entryNumber: document.querySelector("#entry-number"),
  expression: document.querySelector("#expression"),
  expressionTranslation: document.querySelector("#expression-translation"),
  exampleSentence: document.querySelector("#example-sentence"),
  exampleTranslation: document.querySelector("#example-translation"),
  emptyState: document.querySelector("#empty-state"),
  previous: document.querySelector("#previous-button"),
  next: document.querySelector("#next-button"),
  loadError: document.querySelector("#load-error")
};

let entries = [];
let visibleEntries = [];
let currentIndex = 0;

function normalizeEntry(entry) {
  return {
    "english-expression": entry["english-expression"] ?? entry.expression ?? "",
    "english-expression-translation": entry["english-expression-translation"] ?? entry.expressionTranslation ?? "",
    "example-sentence": entry["example-sentence"] ?? entry.example ?? "",
    "example-sentence-translation": entry["example-sentence-translation"] ?? entry.exampleTranslation ?? ""
  };
}

function extractLegacyEntries(html) {
  const documentFromLegacy = new DOMParser().parseFromString(html, "text/html");
  return [...documentFromLegacy.querySelectorAll("table tr")]
    .filter((row) => row.querySelectorAll("td").length === 4)
    .map((row) => {
      const cells = [...row.querySelectorAll("td")].map((cell) => cell.textContent.trim());
      return normalizeEntry({
        "english-expression": cells[0],
        "english-expression-translation": cells[1],
        "example-sentence": cells[2],
        "example-sentence-translation": cells[3]
      });
    })
    .filter((entry) => entry["english-expression"]);
}

async function loadEntries() {
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error(`Could not load ${DATA_URL} (${response.status}).`);
  const data = await response.json();
  const addedEntries = Array.isArray(data) ? data : data.entries;
  if (!Array.isArray(addedEntries)) throw new Error("data.JSON must contain an array of entries.");

  const normalizedAddedEntries = addedEntries.map(normalizeEntry);
  if (normalizedAddedEntries.length) return normalizedAddedEntries;

  const legacyResponse = await fetch(LEGACY_URL);
  if (!legacyResponse.ok) throw new Error(`Could not load the existing vocabulary (${legacyResponse.status}).`);
  return extractLegacyEntries(await legacyResponse.text());
}

function setText(element, value) {
  element.textContent = value || "—";
}

function render() {
  const total = visibleEntries.length;
  const entry = visibleEntries[currentIndex];
  const hasEntry = Boolean(entry);

  elements.entryCard.hidden = !hasEntry;
  elements.emptyState.hidden = hasEntry;
  elements.previous.disabled = !hasEntry || currentIndex === 0;
  elements.next.disabled = !hasEntry || currentIndex === total - 1;

  if (!hasEntry) {
    elements.entryNumber.textContent = `0 of ${total}`;
    return;
  }

  elements.entryNumber.textContent = `${currentIndex + 1} of ${total}`;
  setText(elements.expression, entry["english-expression"]);
  setText(elements.expressionTranslation, entry["english-expression-translation"]);
  setText(elements.exampleSentence, entry["example-sentence"]);
  setText(elements.exampleTranslation, entry["example-sentence-translation"]);
  elements.entryCard.querySelectorAll("details").forEach((details) => { details.open = false; });
}

function search(query) {
  const term = query.trim().toLocaleLowerCase();
  visibleEntries = term
    ? entries.filter((entry) => Object.values(entry).some((value) => value.toLocaleLowerCase().includes(term)))
    : entries;
  currentIndex = 0;
  elements.searchMessage.textContent = term
    ? `${visibleEntries.length} matching ${visibleEntries.length === 1 ? "entry" : "entries"}.`
    : "";
  render();
}

elements.searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  search(elements.searchInput.value);
});

elements.searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    search(elements.searchInput.value);
  }
});

elements.clearSearch.addEventListener("click", () => {
  elements.searchInput.value = "";
  search("");
  elements.searchInput.focus();
});

elements.previous.addEventListener("click", () => {
  if (currentIndex > 0) {
    currentIndex -= 1;
    render();
  }
});

elements.next.addEventListener("click", () => {
  if (currentIndex < visibleEntries.length - 1) {
    currentIndex += 1;
    render();
  }
});

loadEntries()
  .then((loadedEntries) => {
    entries = loadedEntries;
    visibleEntries = entries;
    render();
  })
  .catch((error) => {
    elements.entryCard.hidden = true;
    elements.loadError.hidden = false;
    elements.loadError.textContent = `${error.message} Serve this page over HTTP (not file://) so the JSON file can be loaded.`;
  });
