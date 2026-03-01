const STORAGE_KEY = "fat-calendar-records-v1";

const state = {
  records: loadRecords(),
  currentMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  selectedDateKey: formatDateKey(new Date()),
};

const monthLabel = document.getElementById("monthLabel");
const calendarGrid = document.getElementById("calendarGrid");
const selectedDateLabel = document.getElementById("selectedDateLabel");
const mealList = document.getElementById("mealList");
const mealForm = document.getElementById("mealForm");
const addMealBtn = document.getElementById("addMealBtn");
const deleteMealBtn = document.getElementById("deleteMealBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const saveMealBtn = document.getElementById("saveMealBtn");

const mealNameInput = document.getElementById("mealName");
const mealFatInput = document.getElementById("mealFat");
const editingMealIdInput = document.getElementById("editingMealId");

document.getElementById("prevMonth").addEventListener("click", () => {
  state.currentMonth = new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth() - 1, 1);
  renderCalendar();
});

document.getElementById("nextMonth").addEventListener("click", () => {
  state.currentMonth = new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth() + 1, 1);
  renderCalendar();
});

addMealBtn.addEventListener("click", () => {
  clearForm();
  mealNameInput.focus();
});

cancelEditBtn.addEventListener("click", clearForm);

deleteMealBtn.addEventListener("click", () => {
  const mealId = editingMealIdInput.value;
  if (!mealId) {
    return;
  }
  const list = getMealsForSelectedDate().filter((meal) => meal.id !== mealId);
  setMealsForSelectedDate(list);
  clearForm();
  renderAll();
});

mealForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!state.selectedDateKey) {
    return;
  }

  const name = mealNameInput.value.trim();
  const fat = normalizeFat(mealFatInput.value);

  if (!name || fat === null) {
    return;
  }

  const editingId = editingMealIdInput.value;
  const meals = getMealsForSelectedDate();

  if (editingId) {
    const updated = meals.map((meal) => (meal.id === editingId ? { ...meal, name, fat } : meal));
    setMealsForSelectedDate(updated);
  } else {
    meals.push({ id: crypto.randomUUID(), name, fat });
    setMealsForSelectedDate(meals);
  }

  clearForm();
  renderAll();
});

function renderAll() {
  renderCalendar();
  renderSelectedDatePanel();
}

function renderCalendar() {
  monthLabel.textContent = `${state.currentMonth.getFullYear()}年${state.currentMonth.getMonth() + 1}月`;
  calendarGrid.innerHTML = "";

  const startDay = new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth(), 1).getDay();
  const daysInMonth = new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth() + 1, 0).getDate();

  for (let i = 0; i < startDay; i += 1) {
    const blank = document.createElement("div");
    blank.className = "day-cell empty";
    calendarGrid.appendChild(blank);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth(), day);
    const dateKey = formatDateKey(date);
    const total = getTotalFat(dateKey);

    const button = document.createElement("button");
    button.type = "button";
    const weekday = date.getDay();
    const weekendClass = weekday === 0 ? "sunday" : weekday === 6 ? "saturday" : "";
    button.className = `day-cell ${weekendClass} ${state.selectedDateKey === dateKey ? "selected" : ""}`.trim();

    const totalClass = getTotalFatLevelClass(total);
    const totalMarkup = total > 0 ? `<span class="day-total ${totalClass}">${total.toFixed(1)}</span>` : "";
    button.innerHTML = `<span class="day-number">${day}日</span>${totalMarkup}`;

    button.addEventListener("click", () => {
      state.selectedDateKey = dateKey;
      if (
        date.getFullYear() !== state.currentMonth.getFullYear() ||
        date.getMonth() !== state.currentMonth.getMonth()
      ) {
        state.currentMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      }
      clearForm();
      renderAll();
    });

    calendarGrid.appendChild(button);
  }
}

function renderSelectedDatePanel() {
  const selected = parseDateKey(state.selectedDateKey);
  selectedDateLabel.textContent = `${selected.getFullYear()}年${selected.getMonth() + 1}月${selected.getDate()}日の食事`;
  addMealBtn.disabled = false;

  const meals = getMealsForSelectedDate();
  mealList.innerHTML = "";

  if (meals.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "食事データはまだありません。";
    empty.style.color = "#68708a";
    mealList.appendChild(empty);
    return;
  }

  meals.forEach((meal) => {
    const item = document.createElement("li");
    item.className = "meal-item";

    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = `<span>${escapeHtml(meal.name)}</span><strong>${meal.fat.toFixed(1)} g</strong>`;
    button.addEventListener("click", () => {
      editingMealIdInput.value = meal.id;
      mealNameInput.value = meal.name;
      mealFatInput.value = meal.fat.toFixed(1);
      saveMealBtn.textContent = "更新";
      deleteMealBtn.classList.remove("hidden");
      cancelEditBtn.classList.remove("hidden");
      mealNameInput.focus();
    });

    item.appendChild(button);
    mealList.appendChild(item);
  });
}

function getMealsForSelectedDate() {
  return state.records[state.selectedDateKey] ? [...state.records[state.selectedDateKey]] : [];
}

function setMealsForSelectedDate(meals) {
  if (meals.length === 0) {
    delete state.records[state.selectedDateKey];
  } else {
    state.records[state.selectedDateKey] = meals;
  }
  saveRecords(state.records);
}

function getTotalFat(dateKey) {
  const meals = state.records[dateKey] || [];
  return meals.reduce((sum, meal) => sum + meal.fat, 0);
}

function getTotalFatLevelClass(total) {
  if (total > 30) {
    return "day-total--danger";
  }
  if (total > 25) {
    return "day-total--warning-high";
  }
  if (total > 20) {
    return "day-total--warning";
  }
  return "";
}

function clearForm() {
  mealForm.reset();
  editingMealIdInput.value = "";
  saveMealBtn.textContent = "登録";
  deleteMealBtn.classList.add("hidden");
  cancelEditBtn.classList.add("hidden");
}

function normalizeFat(inputValue) {
  const parsed = Number.parseFloat(inputValue);
  if (Number.isNaN(parsed) || parsed < 0) {
    return null;
  }
  return Math.round(parsed * 10) / 10;
}

function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return parsed;
    }
    return {};
  } catch {
    return {};
  }
}

function saveRecords(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

renderAll();
