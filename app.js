/* ============================================
   CalTrack — Application Logic
   ============================================ */

(() => {
  'use strict';

  // ── Constants ──
  const STORAGE_KEY = 'caltrack_data';
  const SETTINGS_KEY = 'caltrack_settings';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 85; // ~534.07
  const CATEGORIES = ['breakfast', 'lunch', 'dinner', 'snacks'];
  const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // ── State ──
  let currentDate = getToday();
  let settings = loadSettings();

  // ── DOM References ──
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    dateLabel: $('#date-label'),
    dateFull: $('#date-full'),
    btnPrev: $('#btn-prev-day'),
    btnNext: $('#btn-next-day'),
    ringProgress: $('#ring-progress'),
    ringCalories: $('#ring-calories'),
    statGoal: $('#stat-goal'),
    statConsumed: $('#stat-consumed'),
    statRemaining: $('#stat-remaining'),
    macroProtein: $('#macro-protein'),
    macroCarbs: $('#macro-carbs'),
    macroFat: $('#macro-fat'),
    macroBarProtein: $('#macro-bar-protein'),
    macroBarCarbs: $('#macro-bar-carbs'),
    macroBarFat: $('#macro-bar-fat'),
    chartContainer: $('#chart-container'),
    modalAdd: $('#modal-add'),
    modalSettings: $('#modal-settings'),
    formAdd: $('#form-add-food'),
    formSettings: $('#form-settings'),
    inputFoodName: $('#input-food-name'),
    inputCalories: $('#input-calories'),
    inputServing: $('#input-serving'),
    inputProtein: $('#input-protein'),
    inputCarbs: $('#input-carbs'),
    inputFat: $('#input-fat'),
    selectCategory: $('#select-category'),
    inputGoal: $('#input-goal'),
    inputProteinGoal: $('#input-protein-goal'),
    inputCarbsGoal: $('#input-carbs-goal'),
    inputFatGoal: $('#input-fat-goal'),
    fabAdd: $('#fab-add'),
    btnSettings: $('#btn-settings'),
    btnCloseAdd: $('#btn-close-add'),
    btnCloseSettings: $('#btn-close-settings'),
    btnClearData: $('#btn-clear-data'),
    toastContainer: $('#toast-container'),
  };

  // ── Utility Functions ──

  function getToday() {
    return formatDate(new Date());
  }

  function formatDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function formatDisplayDate(dateStr) {
    const date = parseDate(dateStr);
    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  }

  function getDateLabel(dateStr) {
    const today = getToday();
    if (dateStr === today) return 'Today';
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (dateStr === formatDate(yesterday)) return 'Yesterday';
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (dateStr === formatDate(tomorrow)) return 'Tomorrow';
    const d = parseDate(dateStr);
    return DAY_LABELS[d.getDay()] + ', ' + MONTH_NAMES[d.getMonth()].slice(0, 3) + ' ' + d.getDate();
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function clamp(val, min, max) {
    return Math.min(Math.max(val, min), max);
  }

  // ── Storage ──

  function loadAllData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveAllData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function getDayEntries(dateStr) {
    const data = loadAllData();
    return data[dateStr] || [];
  }

  function setDayEntries(dateStr, entries) {
    const data = loadAllData();
    if (entries.length === 0) {
      delete data[dateStr];
    } else {
      data[dateStr] = entries;
    }
    saveAllData(data);
  }

  function addEntry(dateStr, entry) {
    const entries = getDayEntries(dateStr);
    entries.push(entry);
    setDayEntries(dateStr, entries);
  }

  function removeEntry(dateStr, entryId) {
    let entries = getDayEntries(dateStr);
    entries = entries.filter(e => e.id !== entryId);
    setDayEntries(dateStr, entries);
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const s = raw ? JSON.parse(raw) : {};
      return {
        calorieGoal: s.calorieGoal || 2000,
        proteinGoal: s.proteinGoal || 150,
        carbsGoal: s.carbsGoal || 250,
        fatGoal: s.fatGoal || 65,
      };
    } catch {
      return { calorieGoal: 2000, proteinGoal: 150, carbsGoal: 250, fatGoal: 65 };
    }
  }

  function saveSettings(s) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    settings = s;
  }

  // ── Rendering ──

  function updateDateDisplay() {
    dom.dateLabel.textContent = getDateLabel(currentDate);
    dom.dateFull.textContent = formatDisplayDate(currentDate);

    // Disable next button if today or future
    const today = getToday();
    dom.btnNext.style.opacity = currentDate >= today ? 0.3 : 1;
    dom.btnNext.style.pointerEvents = currentDate >= today ? 'none' : 'auto';
  }

  function updateSummary() {
    const entries = getDayEntries(currentDate);
    const totalCals = entries.reduce((sum, e) => sum + (e.calories || 0), 0);
    const remaining = Math.max(settings.calorieGoal - totalCals, 0);
    const progress = clamp(totalCals / settings.calorieGoal, 0, 1);

    // Animate calorie counter
    animateNumber(dom.ringCalories, totalCals);
    animateNumber(dom.statConsumed, totalCals);
    animateNumber(dom.statRemaining, remaining);
    dom.statGoal.textContent = settings.calorieGoal.toLocaleString();

    // Update ring
    const offset = RING_CIRCUMFERENCE * (1 - progress);
    dom.ringProgress.style.strokeDasharray = RING_CIRCUMFERENCE;
    dom.ringProgress.style.strokeDashoffset = offset;

    // Change ring color if over goal
    if (totalCals > settings.calorieGoal) {
      dom.ringProgress.style.stroke = 'url(#ring-gradient)';
      dom.ringProgress.style.filter = 'drop-shadow(0 0 12px rgba(248, 113, 113, 0.5))';
      const gradient = document.getElementById('ring-gradient');
      if (gradient) {
        gradient.children[0].style.stopColor = '#f87171';
        gradient.children[1].style.stopColor = '#ef4444';
        gradient.children[2].style.stopColor = '#f87171';
      }
    } else {
      dom.ringProgress.style.filter = 'drop-shadow(0 0 8px rgba(124, 58, 237, 0.4))';
      const gradient = document.getElementById('ring-gradient');
      if (gradient) {
        gradient.children[0].style.stopColor = '#a78bfa';
        gradient.children[1].style.stopColor = '#6366f1';
        gradient.children[2].style.stopColor = '#818cf8';
      }
    }
  }

  function updateMacros() {
    const entries = getDayEntries(currentDate);
    const protein = entries.reduce((s, e) => s + (e.protein || 0), 0);
    const carbs = entries.reduce((s, e) => s + (e.carbs || 0), 0);
    const fat = entries.reduce((s, e) => s + (e.fat || 0), 0);

    dom.macroProtein.textContent = Math.round(protein);
    dom.macroCarbs.textContent = Math.round(carbs);
    dom.macroFat.textContent = Math.round(fat);

    const pPct = clamp((protein / settings.proteinGoal) * 100, 0, 100);
    const cPct = clamp((carbs / settings.carbsGoal) * 100, 0, 100);
    const fPct = clamp((fat / settings.fatGoal) * 100, 0, 100);

    dom.macroBarProtein.style.width = pPct + '%';
    dom.macroBarCarbs.style.width = cPct + '%';
    dom.macroBarFat.style.width = fPct + '%';
  }

  function updateMealLists() {
    const entries = getDayEntries(currentDate);

    CATEGORIES.forEach(cat => {
      const list = $(`#list-${cat}`);
      const items = entries.filter(e => e.category === cat);
      const totalCal = items.reduce((s, e) => s + (e.calories || 0), 0);

      $(`#cal-${cat}`).textContent = totalCal + ' kcal';

      list.innerHTML = '';
      if (items.length === 0) {
        list.innerHTML = '<li class="empty-state">No entries yet — tap + to add</li>';
        return;
      }

      items.forEach(item => {
        const li = document.createElement('li');
        li.className = 'meal-item';
        li.dataset.id = item.id;

        // Build macro meta
        let metaHtml = '';
        if (item.serving) {
          metaHtml += `<span>${item.serving}</span>`;
        }
        if (item.protein) {
          metaHtml += `<span><i class="meta-dot protein"></i>${Math.round(item.protein)}g P</span>`;
        }
        if (item.carbs) {
          metaHtml += `<span><i class="meta-dot carbs"></i>${Math.round(item.carbs)}g C</span>`;
        }
        if (item.fat) {
          metaHtml += `<span><i class="meta-dot fat"></i>${Math.round(item.fat)}g F</span>`;
        }

        li.innerHTML = `
          <div class="meal-item-left">
            <span class="meal-item-name">${escapeHtml(item.name)}</span>
            <div class="meal-item-meta">${metaHtml}</div>
          </div>
          <div class="meal-item-right">
            <span class="meal-item-cals">${item.calories}</span>
            <button class="btn-delete-item" data-id="${item.id}" aria-label="Delete ${escapeHtml(item.name)}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        `;

        list.appendChild(li);
      });
    });
  }

  function updateWeeklyChart() {
    const container = dom.chartContainer;
    container.innerHTML = '';

    const today = new Date();
    const todayStr = getToday();
    // Get Monday of current week
    const dayOfWeek = today.getDay(); // 0=Sun
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7));

    const weekDates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      weekDates.push(formatDate(d));
    }

    // Find max for scaling
    let maxCal = settings.calorieGoal;
    weekDates.forEach(dateStr => {
      const entries = getDayEntries(dateStr);
      const total = entries.reduce((s, e) => s + (e.calories || 0), 0);
      if (total > maxCal) maxCal = total;
    });

    weekDates.forEach(dateStr => {
      const entries = getDayEntries(dateStr);
      const total = entries.reduce((s, e) => s + (e.calories || 0), 0);
      const heightPct = maxCal > 0 ? (total / maxCal) * 100 : 0;
      const isToday = dateStr === todayStr;
      const d = parseDate(dateStr);
      const dayLabel = DAY_LABELS[d.getDay()];

      const wrapper = document.createElement('div');
      wrapper.className = `chart-bar-wrapper${isToday ? ' today' : ''}`;

      wrapper.innerHTML = `
        <span class="chart-bar-value">${total > 0 ? total : ''}</span>
        <div class="chart-bar-container">
          <div class="chart-bar${total > 0 ? ' has-data' : ''}${isToday ? ' today' : ''}" style="height: ${Math.max(heightPct, 3)}%;" title="${total} kcal"></div>
        </div>
        <span class="chart-day-label">${dayLabel}</span>
      `;

      container.appendChild(wrapper);
    });
  }

  // ── Number Animation ──
  function animateNumber(el, target) {
    const current = parseInt(el.textContent.replace(/,/g, '')) || 0;
    if (current === target) return;

    const duration = 500;
    const startTime = performance.now();
    const diff = target - current;

    function tick(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(current + diff * eased);
      el.textContent = value.toLocaleString();
      if (progress < 1) requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  // ── Security ──
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ── Toast ──
  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('removing');
      toast.addEventListener('animationend', () => toast.remove());
    }, 2500);
  }

  // ── Modal Helpers ──
  function openModal(modal) {
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modal) {
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  // ── Refresh All UI ──
  function refreshUI() {
    updateDateDisplay();
    updateSummary();
    updateMacros();
    updateMealLists();
    updateWeeklyChart();
  }

  // ── Event Handlers ──

  // Date navigation
  dom.btnPrev.addEventListener('click', () => {
    const d = parseDate(currentDate);
    d.setDate(d.getDate() - 1);
    currentDate = formatDate(d);
    refreshUI();
  });

  dom.btnNext.addEventListener('click', () => {
    const today = getToday();
    if (currentDate >= today) return;
    const d = parseDate(currentDate);
    d.setDate(d.getDate() + 1);
    currentDate = formatDate(d);
    refreshUI();
  });

  // FAB
  dom.fabAdd.addEventListener('click', () => {
    dom.formAdd.reset();
    openModal(dom.modalAdd);
    setTimeout(() => dom.inputFoodName.focus(), 350);
  });

  // Category-specific add buttons
  $$('.btn-add-meal').forEach(btn => {
    btn.addEventListener('click', () => {
      dom.formAdd.reset();
      dom.selectCategory.value = btn.dataset.category;
      openModal(dom.modalAdd);
      setTimeout(() => dom.inputFoodName.focus(), 350);
    });
  });

  // Settings
  dom.btnSettings.addEventListener('click', () => {
    dom.inputGoal.value = settings.calorieGoal;
    dom.inputProteinGoal.value = settings.proteinGoal;
    dom.inputCarbsGoal.value = settings.carbsGoal;
    dom.inputFatGoal.value = settings.fatGoal;
    openModal(dom.modalSettings);
  });

  // Close modals
  dom.btnCloseAdd.addEventListener('click', () => closeModal(dom.modalAdd));
  dom.btnCloseSettings.addEventListener('click', () => closeModal(dom.modalSettings));

  // Close modal on overlay click
  [dom.modalAdd, dom.modalSettings].forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  // Close on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (dom.modalAdd.classList.contains('active')) closeModal(dom.modalAdd);
      if (dom.modalSettings.classList.contains('active')) closeModal(dom.modalSettings);
    }
  });

  // Add food form
  dom.formAdd.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = dom.inputFoodName.value.trim();
    const calories = parseInt(dom.inputCalories.value) || 0;
    const serving = dom.inputServing.value.trim();
    const protein = parseFloat(dom.inputProtein.value) || 0;
    const carbs = parseFloat(dom.inputCarbs.value) || 0;
    const fat = parseFloat(dom.inputFat.value) || 0;
    const category = dom.selectCategory.value;

    if (!name || calories <= 0) {
      showToast('Please enter a food name and calorie amount.', 'warning');
      return;
    }

    const entry = {
      id: generateId(),
      name,
      calories,
      serving,
      protein,
      carbs,
      fat,
      category,
      timestamp: Date.now(),
    };

    addEntry(currentDate, entry);
    closeModal(dom.modalAdd);
    refreshUI();
    showToast(`Added ${name} (${calories} kcal)`, 'success');
  });

  // Settings form
  dom.formSettings.addEventListener('submit', (e) => {
    e.preventDefault();

    const newSettings = {
      calorieGoal: parseInt(dom.inputGoal.value) || 2000,
      proteinGoal: parseInt(dom.inputProteinGoal.value) || 150,
      carbsGoal: parseInt(dom.inputCarbsGoal.value) || 250,
      fatGoal: parseInt(dom.inputFatGoal.value) || 65,
    };

    saveSettings(newSettings);
    closeModal(dom.modalSettings);
    refreshUI();
    showToast('Settings saved!', 'success');
  });

  // Clear all data
  dom.btnClearData.addEventListener('click', () => {
    if (confirm('Are you sure you want to clear ALL calorie data? This cannot be undone.')) {
      localStorage.removeItem(STORAGE_KEY);
      closeModal(dom.modalSettings);
      refreshUI();
      showToast('All data cleared.', 'warning');
    }
  });

  // Delete food item (event delegation)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-delete-item');
    if (!btn) return;

    const itemId = btn.dataset.id;
    const mealItem = btn.closest('.meal-item');

    // Animate out
    mealItem.classList.add('removing');
    mealItem.addEventListener('animationend', () => {
      removeEntry(currentDate, itemId);
      refreshUI();
      showToast('Entry removed', 'success');
    });
  });

  // Keyboard shortcut: 'n' to add new entry (when no modal is open and no input focused)
  document.addEventListener('keydown', (e) => {
    const active = document.activeElement;
    const isInputFocused = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT');
    const isModalOpen = dom.modalAdd.classList.contains('active') || dom.modalSettings.classList.contains('active');

    if (e.key === 'n' && !isInputFocused && !isModalOpen) {
      dom.formAdd.reset();
      openModal(dom.modalAdd);
      setTimeout(() => dom.inputFoodName.focus(), 350);
    }
  });

  // ── Initialize ──
  refreshUI();

})();
