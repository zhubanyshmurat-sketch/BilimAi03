/**
 * BilimAI — Образовательный портал РК
 * Главный файл приложения
 * 
 * SUMMARY (О себе):
 * Перспективный ученик с глубокими знаниями в области математики (призер олимпиады «Дарын») 
 * и исключительными навыками исследовательской деятельности на республиканском уровне. 
 * Демонстрирует высокий потенциал для международных грантов благодаря владению 
 * английским языком на уровне B2 и аналитическому складу ума.
 */

// =============================================
// DATABASE (LocalStorage)
// =============================================
const DB = {
  get(key, def = []) {
    try { return JSON.parse(localStorage.getItem('bilim_' + key)) ?? def; }
    catch { return def; }
  },
  set(key, val) { localStorage.setItem('bilim_' + key, JSON.stringify(val)); },
  profile: {
    get() { return DB.get('profile', { name: '', class: '', city: '', school: '' }); },
    set(v) { DB.set('profile', v); }
  },
  achievements: {
    getAll() { return DB.get('achievements', []); },
    add(a) { const list = DB.achievements.getAll(); list.unshift(a); DB.set('achievements', list); },
    delete(id) { DB.set('achievements', DB.achievements.getAll().filter(a => a.id !== id)); }
  },
  homework: {
    getAll() { return DB.get('homework', []); },
    add(h) { const list = DB.homework.getAll(); list.unshift(h); DB.set('homework', list); }
  },
  apiKey: {
    get(type = 'ocr') {
      if (typeof CONFIG === 'undefined') return '';
      let key = (type === 'chat') ? CONFIG.CHAT_API_KEY : CONFIG.ALEM_API_KEY;

      // Если основной ключ чата не задан (заглушка), пробуем основной ключ API
      if (!key || key.includes('ВАШ_')) {
        key = CONFIG.ALEM_API_KEY;
      }

      // Возвращаем ключ, если он не является заглушкой
      if (key && !key.includes('ВАШ_')) return key;
      return '';
    },
    set(type, v) { /* Поле ввода скрыто. Редактируйте config.js */ }
  },
  chatHistory: {
    get() { return DB.get('chat_history', []); },
    set(v) { DB.set('chat_history', v); }
  },
  users: {
    getAll() { return DB.get('users', []); },
    add(u) { const list = DB.users.getAll(); list.push(u); DB.set('users', list); }
  },
  masterHomework: {
    getAll() { return DB.get('master_homework', []); },
    add(h) { const list = DB.masterHomework.getAll(); list.unshift(h); DB.set('master_homework', list); }
  },
  studentTasks: {
    getAll() { return DB.get('student_tasks', []); },
    add(t) { const list = DB.studentTasks.getAll(); list.unshift(t); DB.set('student_tasks', list); },
    update(id, data) {
      const list = DB.studentTasks.getAll();
      const idx = list.findIndex(t => t.id === id);
      if (idx > -1) {
        list[idx] = { ...list[idx], ...data };
        DB.set('student_tasks', list);
      }
    }
  },
  session: {
    get() { return DB.get('session', null); },
    set(v) { DB.set('session', v); },
    clear() { localStorage.removeItem('bilim_session'); }
  }
};

/** 
 * Сжимает изображение перед сохранением в LocalStorage, чтобы избежать QuotaExceededError.
 * @param {string} base64 - Исходное изображение в формате DataURL
 * @param {number} maxWidth - Максимальная ширина
 * @param {number} quality - Качество от 0.1 до 1.0
 */
async function compressImage(base64, maxWidth = 1200, quality = 0.75) {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(base64);
  });
}

function pruneStorage() {
  try {
    let hws = DB.get('homework', []);
    if (hws.length > 50) {
      const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      const filtered = hws.filter(h => h.status !== 'Teacher_Verified' || h.date > thirtyDaysAgo);
      if (filtered.length < hws.length) DB.set('homework', filtered);
    }
    let masters = DB.get('master_homework', []);
    if (masters.length > 10) {
      const sixtyDaysAgo = Date.now() - (60 * 24 * 60 * 60 * 1000);
      const filteredMasters = masters.filter(m => m.dateCreated > sixtyDaysAgo);
      if (filteredMasters.length < masters.length) DB.set('master_homework', filteredMasters);
    }
  } catch (e) { console.error('Pruning failed', e); }
}




// =============================================
// UTILS
// =============================================
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(msg, duration = 3000) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
}

function formatDate(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function showLoading(msg = 'Загрузка...') {
  let loader = document.getElementById('globalLoader');
  if (!loader) {
    loader = document.createElement('div');
    loader.id = 'globalLoader';
    loader.className = 'loader-overlay';
    loader.innerHTML = `<div class="loader-content"><div class="spinner"></div><p>${msg}</p></div>`;
    document.body.appendChild(loader);
  } else {
    const p = loader.querySelector('p');
    if (p) p.textContent = msg;
  }
  loader.classList.add('active');
  loader.classList.remove('hidden');
}

function hideLoading() {
  const loader = document.getElementById('globalLoader');
  if (loader) {
    loader.classList.remove('active');
    loader.classList.add('hidden');
  }
}

async function callGemini(prompt, history = [], system = "", type = "chat") {
  const apiKey = DB.apiKey.get(type);
  if (!apiKey) throw new Error('API ключ не настроен. Пожалуйста, укажите его в config.js');

  const response = await fetch("https://api.alem.plus/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      messages: [
        { role: "system", content: system },
        ...history,
        { role: "user", content: prompt }
      ],
      temperature: 0.7
    })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || 'Ошибка API');
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

async function callGeminiVision(base64, prompt, system = "", type = "ocr") {
  const apiKey = DB.apiKey.get(type);
  if (!apiKey) throw new Error('API ключ не настроен');

  const response = await fetch("https://api.alem.plus/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "deepseek-ocr",
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: base64 } }
          ]
        }
      ]
    })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || 'Ошибка Vision API');
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

function renderMarkdown(text) {
  if (typeof marked !== 'undefined' && marked.parse) return marked.parse(text);
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^### (.*)$/gm, '<h4>$1</h4>')
    .replace(/^## (.*)$/gm, '<h3>$1</h3>')
    .replace(/^- (.*)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/gms, '<ul>$1</ul>')
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/\n/g, '<br>');
}



// =============================================
// ROUTER
// =============================================
const pageTitles = {
  dashboard: 'Главная',
  portfolio: 'Портфолио достижений',
  mentor: 'ИИ-Наставник',
  homework: 'Отправка ДЗ',
  'hw-history': 'История ДЗ',
  settings: 'Настройки',
  'received-hw': 'Полученные ДЗ',
  'distribute-hw': 'Рассылка заданий',
  'student-tasks': 'Задания от учителей'
};

let currentPage = 'dashboard';
let currentAchievementId = null;
let chatHistoryMessages = []; // raw Gemini history

function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(n => n.classList.remove('active'));

  const el = document.getElementById('page-' + page);
  if (!el) return;
  el.classList.add('active');
  currentPage = page;

  const navEl = document.getElementById('nav-' + page);
  if (navEl) navEl.classList.add('active');

  document.getElementById('pageTitle').textContent = pageTitles[page] || '';

  // Close mobile menu
  document.getElementById('sidebar').classList.remove('mobile-open');
  document.getElementById('overlay').classList.remove('active');

  // Page-specific init
  if (page === 'dashboard') initDashboard();
  if (page === 'portfolio') renderPortfolio();
  if (page === 'mentor') initMentor();
  if (page === 'hw-history') renderHWHistory();
  if (page === 'settings') loadSettings();
  if (page === 'teacher-dashboard') initTeacherDashboard();
  if (page === 'received-hw') initReceivedHW();
  if (page === 'student-tasks') renderAssignedTasks();
}

// =============================================
// UTILITIES
// =============================================
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }

function getLevelBadgeClass(level) {
  const m = { 'Школьный': 'badge-school', 'Городской': 'badge-city', 'Областной': 'badge-region', 'Республиканский': 'badge-republic', 'Международный': 'badge-international' };
  return m[level] || 'badge-school';
}
function getLevelEmoji(level) {
  const m = { 'Школьный': '🏫', 'Городской': '🏙️', 'Областной': '🗺️', 'Республиканский': '🇰🇿', 'Международный': '🌍' };
  return m[level] || '🏆';
}
function getCatClass(cat) {
  const m = { 'Олимпиада': 'cat-olympiad', 'Проект': 'cat-project', 'Языки': 'cat-languages', 'Спорт': 'cat-sport' };
  return m[cat] || 'cat-other';
}
function getCatEmoji(cat) {
  const m = { 'Олимпиада': '🧠', 'Проект': '🔬', 'Языки': '🗣️', 'Спорт': '⚽', 'Другое': '✨' };
  return m[cat] || '✨';
}

function normalizeClass(cls) {
  if (!cls) return '';
  return String(cls).replace(/[\s-]/g, '').toUpperCase();
}


// =============================================
// SIDEBAR
// =============================================
function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const mainContent = document.getElementById('mainContent');
  const toggle = document.getElementById('sidebarToggle');
  const mobileBtn = document.getElementById('mobileMenuBtn');
  const overlay = document.getElementById('overlay');

  toggle.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
    mainContent.classList.toggle('expanded');
  });

  mobileBtn.addEventListener('click', () => {
    sidebar.classList.add('mobile-open');
    overlay.classList.add('active');
  });
  overlay.addEventListener('click', () => {
    sidebar.classList.remove('mobile-open');
    overlay.classList.remove('active');
  });

  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      navigate(link.dataset.page);
    });
  });

  document.querySelectorAll('[data-page]').forEach(el => {
    if (!el.classList.contains('nav-link')) {
      el.addEventListener('click', e => {
        e.preventDefault();
        navigate(el.dataset.page);
      });
    }
  });
}

// =============================================
// USER PROFILE & AUTHENTICATION
// =============================================
function updateUserBar() {
  const session = DB.session.get();
  if (!session) return;
  const p = DB.profile.get();
  const nameEl = document.getElementById('sidebarUserName');
  const classEl = document.getElementById('sidebarUserClass');
  const avatarEl = document.getElementById('userAvatar');
  nameEl.textContent = p.name || session.name || 'Пользователь';
  classEl.textContent = session.role === 'teacher' ? 'Учитель' : (p.class ? p.class + ' класс' : 'Ученик');
  avatarEl.textContent = (p.name || session.name || '?')[0].toUpperCase();

  // Update coins display if counter exists
  const coinsEl = document.getElementById('sidebarUserCoins');
  if (coinsEl) coinsEl.textContent = session.coins || 0;
}

async function handleLogin(e) {
  e.preventDefault();
  const em = document.getElementById('logEmail').value.trim();
  const pw = document.getElementById('logPass').value;

  const btn = e.target.querySelector('button');
  const orgText = btn.textContent;
  btn.textContent = '⏳ Загрузка...';
  btn.disabled = true;

  try {
    const u = await SupabaseAPI.loginUser(em, pw);
    if (!u) throw new Error('Не найдено');

    DB.session.set(u);
    DB.profile.set({ name: u.name, class: u.class || '', city: '', school: '' });
    window.location.reload();
  } catch (err) {
    showToast('❌ Неверный email или пароль');
  } finally {
    btn.textContent = orgText;
    btn.disabled = false;
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const pass = document.getElementById('regPass').value;
  const role = document.getElementById('regRole').value;
  const cls = document.getElementById('regClass').value;
  const invite = document.getElementById('regInvite').value.trim();

  if (role === 'teacher' && invite !== 'BILIM_PRO_2026') {
    showToast('❌ Неверный код доступа для регистрации учителя');
    return;
  }

  const btn = e.target.querySelector('button');
  const orgText = btn.textContent;
  btn.textContent = '⏳ Регистрация...';
  btn.disabled = true;

  try {
    const newUser = await SupabaseAPI.registerUser({
      name, email, password: pass, role, class_id: role === 'student' ? cls : null
    });

    // Получаем полное имя класса для сессии
    let className = '';
    if (role === 'student' && cls) {
      const classes = await SupabaseAPI.getClasses();
      const c = classes.find(x => x.id === cls);
      if (c) className = c.name;
    }

    const sessionUser = { ...newUser, class: className };
    DB.session.set(sessionUser);
    DB.profile.set({ name: newUser.name, class: className || '', city: '', school: '' });
    window.location.reload();
  } catch (err) {
    console.error(err);
    showToast('❌ Ошибка регистрации. Возможно этот email уже занят.');
  } finally {
    btn.textContent = orgText;
    btn.disabled = false;
  }
}

function logout() {
  DB.session.clear();
  window.location.reload();
}

function rewardUser(userId, amount, message) {
  const users = DB.users.getAll();
  const idx = users.findIndex(u => u.id === userId);
  if (idx === -1) return;

  users[idx].coins = (users[idx].coins || 0) + amount;
  DB.users.set(users); // Sync DB

  // If current session is this user, update session too
  const sess = DB.session.get();
  if (sess && sess.id === userId) {
    sess.coins = users[idx].coins;
    DB.session.set(sess);
    updateUserBar();
  }

  if (message) showToast(`💰 ${message} (+${amount} коинов)`);
}

// =============================================
// DASHBOARD
// =============================================
let categoryChartInst = null;

function initDashboard() {
  const profile = DB.profile.get();
  const welcomeEl = document.getElementById('dashWelcome');
  welcomeEl.textContent = profile.name
    ? `Привет, ${profile.name.split(' ')[1] || profile.name}! Добро пожаловать на вашу панель.`
    : 'Добро пожаловать! Заполните профиль в Настройках.';

  const achievements = DB.achievements.getAll().filter(a => a.userId === profile.id || a.userId === DB.session.get()?.id);
  const hwList = DB.homework.getAll();

  const sess = DB.session.get();
  const messagesContainer = document.getElementById('studentMessages');
  if (messagesContainer) {
    if (sess && sess.role === 'student') {
      const myHWs = hwList.filter(h => h.studentId === sess.id);
      const unreadCount = myHWs.filter(h => h.status === 'Teacher_Verified' && !h.seenByStudent).length;

      if (unreadCount > 0) {
        const unreadHWs = myHWs.filter(h => h.status === 'Teacher_Verified' && !h.seenByStudent);
        messagesContainer.innerHTML = unreadHWs.map(h => `
               <div class="card" style="border-left: 4px solid #10B981; margin-bottom: 12px; background: #ECFDF5;">
                 <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                    <div>
                      <h3 style="color: #065F46; font-size:16px; margin-bottom:4px;">📩 Новое сообщение от учителя!</h3>
                      <p style="font-size:14px; color:#064E3B; margin-bottom:8px;">
                        Ваша работа по предмету <strong>${escapeHtml(h.subject)}</strong> успешно проверена.
                      </p>
                      <div style="background: white; padding: 12px; border-radius: 8px; font-size:14px; border: 1px solid #D1FAE5;">
                        <div style="font-weight:bold; color:var(--primary); font-size:18px; margin-bottom:4px;">Оценка: ${h.score}/${h.scale}</div>
                        <div><strong>Комментарий:</strong> ${escapeHtml(h.comment || 'Нет комментария')}</div>
                      </div>
                    </div>
                    <button class="btn btn-primary btn-sm" onclick="markHwAsSeen('${h.id}')" style="margin-left: 16px;">Понятно</button>
                 </div>
               </div>
             `).join('');
        messagesContainer.style.display = 'block';
      } else {
        messagesContainer.style.display = 'none';
      }
    } else {
      messagesContainer.style.display = 'none';
    }
  }

  // Stats
  document.getElementById('statTotal').textContent = achievements.length;
  document.getElementById('statRepublic').textContent = achievements.filter(a =>
    a.level === 'Республиканский' || a.level === 'Международный'
  ).length;
  document.getElementById('statHW').textContent = hwList.length;

  const scores = hwList.filter(h => h.score).map(h => parseFloat(h.score));
  document.getElementById('statAvgScore').textContent = scores.length
    ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)
    : '—';

  // Category chart
  const cats = ['Олимпиада', 'Проект', 'Языки', 'Спорт', 'Другое'];
  const colors = ['#2563EB', '#10B981', '#F59E0B', '#8B5CF6', '#94A3B8'];
  const counts = cats.map(c => achievements.filter(a => a.category === c).length);

  const ctx = document.getElementById('categoryChart').getContext('2d');
  if (categoryChartInst) categoryChartInst.destroy();

  if (achievements.length === 0) {
    // Empty chart placeholder
    categoryChartInst = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Нет данных'],
        datasets: [{ data: [1], backgroundColor: ['#E2E8F0'], borderWidth: 0 }]
      },
      options: { plugins: { legend: { display: false } }, cutout: '70%' }
    });
  } else {
    categoryChartInst = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: cats,
        datasets: [{
          data: counts,
          backgroundColor: colors,
          borderWidth: 2,
          borderColor: '#fff',
          hoverOffset: 6
        }]
      },
      options: {
        cutout: '68%',
        plugins: {
          legend: { display: false }, tooltip: {
            callbacks: { label: ctx => ` ${ctx.label}: ${ctx.raw}` }
          }
        },
        animation: { animateRotate: true, duration: 600 }
      }
    });
  }

  // Legend
  const legend = document.getElementById('chartLegend');
  legend.innerHTML = cats.map((c, i) => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${colors[i]}"></div>
      <span class="legend-label">${c}</span>
      <span class="legend-val">${counts[i]}</span>
    </div>
  `).join('');

  // Deadlines
  renderDeadlines();

  // Recent achievements
  const recentEl = document.getElementById('recentAchievements');
  const recent = achievements.slice(0, 5);
  if (!recent.length) {
    recentEl.innerHTML = '<div class="empty-state">Добавьте первое достижение!</div>';
  } else {
    recentEl.innerHTML = recent.map(a => `
      <div class="achievement-mini" onclick="openViewAchievement('${a.id}')">
        <div class="ach-mini-icon" style="background:${getCatBgColor(a.category)}">${getCatEmoji(a.category)}</div>
        <div class="ach-mini-info">
          <div class="ach-mini-title">${escapeHtml(a.title)}</div>
          <div class="ach-mini-meta">${a.category} · ${a.year}</div>
        </div>
        <span class="level-badge ${getLevelBadgeClass(a.level)}">${a.level}</span>
      </div>
    `).join('');
  }

  // AI Administrator Tasks
  if (sess && sess.role === 'student') {
    renderAssignedTasks();
  }
}

function getCatBgColor(cat) {
  const m = { 'Олимпиада': '#EFF6FF', 'Проект': '#F0FDF4', 'Языки': '#FFF7ED', 'Спорт': '#F5F3FF', 'Другое': '#F8FAFC' };
  return m[cat] || '#F8FAFC';
}

const DEADLINES = [
  { name: 'Олимпиада Дарын (математика)', date: new Date(2025, 3, 15), type: 'Городской', urgent: false },
  { name: 'Республиканская олимпиада по физике', date: new Date(2025, 4, 1), type: 'Республиканский', urgent: false },
  { name: 'Зерде — конкурс проектов', date: new Date(2025, 2, 25), type: 'Областной', urgent: true },
  { name: 'ЕНТ репетиционный экзамен', date: new Date(2025, 5, 10), type: 'Республиканский', urgent: false },
  { name: 'Конкурс эссе на английском языке', date: new Date(2025, 3, 5), type: 'Городской', urgent: true },
];

function renderDeadlines() {
  const list = document.getElementById('deadlinesList');
  const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
  list.innerHTML = DEADLINES.map(d => `
    <div class="deadline-item ${d.urgent ? 'deadline-urgent' : ''}">
      <div class="deadline-date-badge">
        <div class="deadline-day">${d.date.getDate()}</div>
        <div class="deadline-month">${months[d.date.getMonth()]}</div>
      </div>
      <div class="deadline-info">
        <h4>${escapeHtml(d.name)}</h4>
        <p>${d.type}${d.urgent ? ' · 🔥 Скоро!' : ''}</p>
      </div>
    </div>
  `).join('');
}

// =============================================
// PORTFOLIO
// =============================================
function renderPortfolio() {
  let achievements = DB.achievements.getAll();
  const sess = DB.session.get();
  if (sess) {
    achievements = achievements.filter(a => a.userId === sess.id || !a.userId);
  }

  const year = document.getElementById('filterYear').value;
  const cls = document.getElementById('filterClass').value;
  const cat = document.getElementById('filterCategory').value;
  const lvl = document.getElementById('filterLevel').value;
  const q = document.getElementById('filterSearch').value.toLowerCase().trim();

  if (year !== 'all') achievements = achievements.filter(a => a.year === year);
  if (cls !== 'all') achievements = achievements.filter(a => a.studentClass === cls);
  if (cat !== 'all') achievements = achievements.filter(a => a.category === cat);
  if (lvl !== 'all') achievements = achievements.filter(a => a.level === lvl);
  if (q) achievements = achievements.filter(a =>
    a.title.toLowerCase().includes(q) ||
    (a.skills || '').toLowerCase().includes(q) ||
    (a.place || '').toLowerCase().includes(q)
  );

  const grid = document.getElementById('achievementsGrid');
  if (!achievements.length) {
    grid.innerHTML = `<div class="empty-state full-width">
      <div class="empty-icon">🏆</div>
      <p>Достижений не найдено.<br/>Попробуйте изменить фильтры или добавьте новое достижение!</p>
    </div>`;
    return;
  }

  grid.innerHTML = achievements.map(a => `
    <div class="achievement-card" onclick="openViewAchievement('${a.id}')">
      <div class="ach-card-top">
        <div class="ach-emoji">${getCatEmoji(a.category)}</div>
        <div class="ach-card-meta">
          <div class="ach-card-title">${escapeHtml(a.title)}</div>
          <div class="ach-badges">
            <span class="level-badge ${getLevelBadgeClass(a.level)}">${getLevelEmoji(a.level)} ${a.level}</span>
            <span class="level-badge ${getCatClass(a.category)}">${a.category}</span>
          </div>
        </div>
      </div>
      ${a.image ? `<img class="ach-card-image" src="${a.image}" alt="Диплом" loading="lazy"/>` : ''}
      <div class="ach-card-year">${a.studentClass ? a.studentClass + ' класс · ' : ''}${a.year}</div>
      ${a.place ? `<div class="ach-badges"><span class="level-badge badge-city">🥇 ${escapeHtml(a.place)}</span></div>` : ''}
      ${a.skills ? `<div class="ach-card-skills">${escapeHtml(a.skills)}</div>` : ''}
    </div>
  `).join('');
}

// Populate year filter
function populateYearFilter() {
  const select = document.getElementById('filterYear');
  const achYear = document.getElementById('achYear');
  const years = [];
  const curYear = new Date().getFullYear();
  for (let y = curYear; y >= curYear - 10; y--) years.push(`${y}-${y + 1}`);
  const opts = years.map(y => `<option value="${y}">${y}</option>`).join('');

  if (select) select.innerHTML = '<option value="all">Все годы</option>' + opts;
  if (achYear) achYear.innerHTML = '<option value="">Выберите...</option>' + opts;
}


// =============================================
// ACHIEVEMENT MODAL (Add)
// =============================================
let achImageData = null;

function openAddAchievement() {
  document.getElementById('modalAchievement').classList.remove('hidden');
  document.getElementById('achTitle').value = '';
  document.getElementById('achCategory').value = '';
  document.getElementById('achLevel').value = '';
  document.getElementById('achYear').value = '';
  document.getElementById('achClass').value = DB.profile.get().class || '';
  document.getElementById('achPlace').value = '';
  document.getElementById('achSkills').value = '';
  document.getElementById('achPreview').classList.add('hidden');
  document.getElementById('achDropContent').classList.remove('hidden');
  achImageData = null;
}

function closeAddAchievement() {
  document.getElementById('modalAchievement').classList.add('hidden');
}

function saveAchievement() {
  const title = document.getElementById('achTitle').value.trim();
  const cat = document.getElementById('achCategory').value;
  const level = document.getElementById('achLevel').value;
  const year = document.getElementById('achYear').value;
  if (!title || !cat || !level || !year) {
    showToast('⚠️ Заполните обязательные поля (*)');
    return;
  }
  const a = {
    id: uid(),
    userId: DB.session.get()?.id,
    title,
    category: cat,
    level,
    year,
    studentClass: document.getElementById('achClass').value,
    place: document.getElementById('achPlace').value.trim(),
    skills: document.getElementById('achSkills').value.trim(),
    image: achImageData || null,
    date: Date.now()
  };
  DB.achievements.add(a);

  // Reward for diploma
  const sess = DB.session.get();
  if (sess.role === 'student') {
    rewardUser(sess.id, 50, 'Новое достижение!');
  }

  closeAddAchievement();
  showToast('✅ Достижение добавлено!');
  renderPortfolio();
  if (currentPage === 'dashboard') initDashboard();
}

// =============================================
// ACHIEVEMENT MODAL (View)
// =============================================
function openViewAchievement(id) {
  const a = DB.achievements.getAll().find(x => x.id === id);
  if (!a) return;
  currentAchievementId = id;

  document.getElementById('viewAchTitle').textContent = a.title;
  document.getElementById('viewAchBody').innerHTML = `
    <div class="hw-form" style="gap:12px">
      ${a.image ? `<img src="${a.image}" style="width:100%;border-radius:8px;max-height:280px;object-fit:contain" alt="Диплом"/>` : ''}
      <div class="ach-badges">
        <span class="level-badge ${getLevelBadgeClass(a.level)}">${getLevelEmoji(a.level)} ${a.level}</span>
        <span class="level-badge ${getCatClass(a.category)}">${getCatEmoji(a.category)} ${a.category}</span>
      </div>
      <table style="width:100%;font-size:13px;border-collapse:collapse">
        ${row('📅 Учебный год', a.year)}
        ${row('🎓 Класс', a.studentClass || '—')}
        ${row('🥇 Место / Результат', a.place || '—')}
        ${row('📆 Дата добавления', formatDate(a.date))}
      </table>
      ${a.skills ? `<div class="result-section"><h4>💡 Полученные навыки</h4><p>${escapeHtml(a.skills)}</p></div>` : ''}
    </div>
  `;
  document.getElementById('modalViewAchievement').classList.remove('hidden');
}

function row(label, val) {
  return `<tr><td style="padding:6px 0;color:#64748b;width:160px">${label}</td><td style="padding:6px 0;font-weight:600">${escapeHtml(String(val))}</td></tr>`;
}

function closeViewAchievement() {
  document.getElementById('modalViewAchievement').classList.add('hidden');
  currentAchievementId = null;
}

function deleteAchievement() {
  if (!currentAchievementId) return;
  if (!confirm('Удалить это достижение?')) return;
  DB.achievements.delete(currentAchievementId);
  closeViewAchievement();
  renderPortfolio();
  if (currentPage === 'dashboard') initDashboard();
  showToast('🗑️ Достижение удалено');
}

// =============================================
// FILE INPUTS
// =============================================
function setupFileDrop(dropZoneId, inputId, previewId, contentId, onLoad) {
  const zone = document.getElementById(dropZoneId);
  const input = document.getElementById(inputId);
  const preview = document.getElementById(previewId);
  const content = document.getElementById(contentId);

  zone.addEventListener('click', () => input.click());
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) processFile(file, preview, content, onLoad);
  });
  input.addEventListener('change', () => {
    const file = input.files[0];
    if (file) processFile(file, preview, content, onLoad);
  });
}

function processFile(file, preview, content, onLoad) {
  if (file.size > 15 * 1024 * 1024) { showToast('⚠️ Файл слишком большой (макс 15 МБ)'); return; }

  const reader = new FileReader();
  reader.onload = async e => {
    let data = e.target.result;

    if (file.type.startsWith('image/')) {
      showLoading('Оптимизация изображения...');
      try {
        data = await compressImage(data);
        preview.src = data;
        preview.classList.remove('hidden');
        content.classList.add('hidden');
      } catch (err) {
        console.error('Compression error:', err);
      } finally {
        hideLoading();
      }
    }

    // Пытаемся освободить место перед сохранением
    pruneStorage();

    if (onLoad) onLoad(data, file);
  };
  reader.readAsDataURL(file);
}

// =============================================
// ALEM PLUS (DEEPSEEK) API
// =============================================
async function callGemini(prompt, history = [], systemPrompt = '', type = 'chat') {
  const key = DB.apiKey.get(type);
  if (!key) throw new Error(`API ключ для ${type === 'chat' ? 'чата' : 'OCR'} не настроен.`);

  let baseUrl, modelName;
  if (type === 'chat') {
    baseUrl = (typeof CONFIG !== 'undefined' && CONFIG.CHAT_BASE_URL) ? CONFIG.CHAT_BASE_URL : 'https://llm.alem.ai/v1';
    modelName = (typeof CONFIG !== 'undefined' && CONFIG.CHAT_MODEL) ? CONFIG.CHAT_MODEL : 'alemllm';
  } else {
    baseUrl = (typeof CONFIG !== 'undefined' && CONFIG.ALEM_BASE_URL) ? CONFIG.ALEM_BASE_URL : 'https://llm.alem.ai/v1';
    modelName = (typeof CONFIG !== 'undefined' && CONFIG.ALEM_MODEL) ? CONFIG.ALEM_MODEL : 'deepseek-ocr';
  }

  // Убираем дублирование /chat/completions
  if (baseUrl.endsWith('/chat/completions')) {
    baseUrl = baseUrl.replace('/chat/completions', '');
  }

  // Собираем сообщения в формате OpenAI
  const messages = [];
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }

  // Добавляем историю
  history.forEach(h => {
    let role = h.role === 'model' || h.role === 'assistant' ? 'assistant' : 'user';
    let content = h.parts ? h.parts[0].text : (h.content || '');
    if (content.trim()) {
      messages.push({ role, content });
    }
  });

  messages.push({ role: 'user', content: prompt });

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`
    },
    body: JSON.stringify({
      model: modelName,
      messages: messages,
      temperature: 0.7,
      max_tokens: 2048
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Ошибка API');
  return data.choices?.[0]?.message?.content || '(пустой ответ)';
}

async function callGeminiVision(base64Image, prompt, systemPrompt = '', type = 'ocr') {
  const key = DB.apiKey.get(type);
  if (!key) throw new Error('API ключ для OCR не настроен.');

  let baseUrl = typeof CONFIG !== 'undefined' && CONFIG.ALEM_BASE_URL ? CONFIG.ALEM_BASE_URL : 'https://api.alem.plus/v1';
  const modelName = typeof CONFIG !== 'undefined' && CONFIG.ALEM_MODEL ? CONFIG.ALEM_MODEL : 'deepseek-ocr';

  // Убираем дублирование /chat/completions
  if (baseUrl.endsWith('/chat/completions')) {
    baseUrl = baseUrl.replace('/chat/completions', '');
  }

  const messages = [];
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }

  messages.push({
    role: 'user',
    content: [
      { type: 'text', text: prompt },
      { type: 'image_url', image_url: { url: base64Image } }
    ]
  });

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`
    },
    body: JSON.stringify({
      model: modelName,
      messages: messages,
      temperature: 0,
      max_tokens: 2048
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Ошибка Vision API');
  return data.choices?.[0]?.message?.content || '(пустой ответ)';
}

// =============================================
// AI MENTOR
// =============================================
const MENTOR_SYSTEM_PROMPT = `Ты — ИИ-Наставник BilimAI, эксперт по системе образования Казахстана. 
Твоя роль:
1. АНАЛИЗ ПОРТФОЛИО: Когда ученик спрашивает о портфолио или гранте, анализируй предоставленные данные о достижениях и давай конкретные рекомендации: каких грамот не хватает, в каких олимпиадах нужно участвовать, чтобы получить образовательный грант.
2. МЕТОД СОКРАТА: По вопросам учёбы (математика, физика, история, казахский язык и др.) НИКОГДА не давай готовый ответ сразу. Вместо этого задавай наводящие вопросы, чтобы ученик сам пришёл к решению. Говори что-то вроде: "Отличный вопрос! А что ты уже знаешь об этой теме?" или "Подумай: если... то что произойдёт?"
3. ГРАНТЫ В РК: Знаешь требования к грантам Болашак, КБТУ, Назарбаев Университет, НАО "Центр развития одарённых детей". Понимаешь требования олимпиады Дарын.
4. СТИЛЬ: Тёплый, мотивирующий, как хороший репетитор. Используй казахские и русские слова (сәлем, жарайсың). Структурируй ответы с заголовками и списками.
5. ЯЗЫК: Отвечай на том языке, на котором пишет ученик (русский или казахский).`;

const TEACHER_SYSTEM_PROMPT = `Ты — ИИ-Помощник (Методист) для учителей Казахстана.
Твоя роль:
1. ПОМОЩЬ В ПРЕПОДАВАНИИ: Помогай составлять поурочные планы (КСП, ССП) по обновленной программе содержания образования РК.
2. ОЦЕНИВАНИЕ: Помогай составлять рубрики оценивания, дескрипторы для СОР и СОЧ.
3. ПОДБОР МАТЕРИАЛОВ: Советуй интересные форматы уроков, способы мотивации учеников.
4. СТИЛЬ: Профессиональный, вежливый, как опытный коллега-завуч. Используй русский и казахский языки по выбору собеседника.`;

function buildPortfolioContext() {
  const sess = DB.session.get();
  let achievements = DB.achievements.getAll();
  if (sess) achievements = achievements.filter(a => a.userId === sess.id || !a.userId);
  const profile = DB.profile.get();
  if (!achievements.length) return 'Пока нет добавленных достижений.';

  const lines = [`Профиль: ${profile.name || 'Имя не указано'}, ${profile.class || '?'} класс, ${profile.city || '?'}`, ''];
  const byLevel = {};
  achievements.forEach(a => {
    if (!byLevel[a.level]) byLevel[a.level] = [];
    byLevel[a.level].push(a);
  });
  Object.entries(byLevel).forEach(([level, list]) => {
    lines.push(`**${level} уровень (${list.length} шт.):**`);
    list.forEach(a => lines.push(`  - ${a.title} (${a.category}, ${a.year})${a.place ? ', ' + a.place : ''}`));
    lines.push('');
  });
  return lines.join('\n');
}

function initMentor() {
  updateMentorSidebar();

  const session = DB.session.get();
  const isTeacher = session && session.role === 'teacher';

  const messages = document.getElementById('chatMessages');
  if (messages.children.length === 0) {
    const key = DB.apiKey.get();

    let welcomeText = isTeacher
      ? 'Здравствуйте! Я ваш ИИ-Методист и помощник учителя. Чем могу помочь на уроках?'
      : 'Здравствуйте! Я ваш ИИ-наставник BilimAI. Чем я могу помочь вам сегодня в учебе?';

    document.querySelector('#page-mentor h1').textContent = isTeacher ? 'ИИ-Методист 🤖' : 'ИИ-Наставник 🤖';
    document.querySelector('#page-mentor .page-subtitle').textContent = isTeacher
      ? 'Ваш персональный помощник: КСП, СОР/СОЧ, рубрики и идеи для уроков.'
      : 'Эксперт по образованию Казахстана. Анализирует ваше портфолио и помогает двигаться к гранту!';

    const promptsContainer = document.getElementById('quickPrompts');
    if (isTeacher && promptsContainer) {
      promptsContainer.innerHTML = `
         <button class="quick-btn" data-prompt="Помоги составить дескрипторы для СОР">📝 Дескрипторы</button>
         <button class="quick-btn" data-prompt="Идеи для интерактивного урока">💡 Идеи урока</button>
         <button class="quick-btn" data-prompt="Как мотивировать класс?">🎯 Мотивация</button>
       `;
      document.querySelectorAll('.quick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.getElementById('chatInput').value = btn.dataset.prompt;
          sendChatMessage();
        });
      });
    }

    if (!key) {
      addChatMessage('assistant', `👋 ${welcomeText}<br><br>⚠️ **Для работы мне нужен API ключ.** Пожалуйста, укажите ваши ключи в файле <code>config.js</code>.`, true);
    } else {
      addChatMessage('assistant', welcomeText);
    }
  }
}

function updateMentorSidebar() {
  const session = DB.session.get();
  const isTeacher = session && session.role === 'teacher';

  let achievements = DB.achievements.getAll();
  if (session) achievements = achievements.filter(a => a.userId === session.id || !a.userId);

  const summaryEl = document.getElementById('mentorPortfolioSummary');
  if (!achievements.length) {
    summaryEl.innerHTML = '<p class="text-muted">Достижения не найдены. Добавьте их в Портфолио!</p>';
  } else {
    const byLevel = {};
    achievements.forEach(a => { if (!byLevel[a.level]) byLevel[a.level] = 0; byLevel[a.level]++; });
    summaryEl.innerHTML = Object.entries(byLevel).map(([l, c]) =>
      `<div class="legend-item" style="margin-bottom:6px">
        <span class="level-badge ${getLevelBadgeClass(l)}">${getLevelEmoji(l)}</span>
        <span style="flex:1;font-size:12px">${l}</span>
        <strong style="font-size:13px">${c}</strong>
      </div>`
    ).join('');
  }

  const tipsEl = document.getElementById('grantTips');

  if (isTeacher) {
    document.querySelector('.portfolio-summary h3').textContent = '📋 Ваши сертификаты';
    const gt = document.querySelector('.grant-tips h3');
    if (gt) gt.textContent = '💡 Подсказки для вас';
    tipsEl.innerHTML = '<p class="text-muted" style="font-size:13px; line-height:1.4;">ИИ поможет автоматизировать рутинные задачи: проверку домашних заданий, составление КСП и ССП!</p>';
  } else {
    document.querySelector('.portfolio-summary h3').textContent = '📋 Ваше портфолио';
    const gt = document.querySelector('.grant-tips h3');
    if (gt) gt.textContent = '💡 Советы по гранту';

    const hasRepublic = achievements.filter(a => a.level === 'Республиканский' || a.level === 'Международный').length;
    const hasOlympiad = achievements.filter(a => a.category === 'Олимпиада').length;
    const tips = [];
    if (!hasRepublic) tips.push('⚠️ Нет республиканских/международных наград');
    if (!hasOlympiad) tips.push('⚠️ Нет олимпиадных достижений');
    if (achievements.length < 3) tips.push('💡 Рекомендуется минимум 3-5 достижений');
    if (hasRepublic >= 2 && hasOlympiad >= 1) tips.push('✅ Хорошая база для гранта!');
    tipsEl.innerHTML = tips.length
      ? tips.map(t => `<p style="font-size:12px;margin-bottom:6px">${t}</p>`).join('')
      : '<p class="text-muted">Добавьте достижения для анализа</p>';
  }
}

function addChatMessage(role, content, isHTML = false) {
  const messages = document.getElementById('chatMessages');
  const profile = DB.profile.get();
  const userInitial = profile.name ? profile.name[0].toUpperCase() : '?';

  const div = document.createElement('div');
  div.className = `chat-message ${role}`;

  const avatar = role === 'user'
    ? `<div class="message-avatar">${userInitial}</div>`
    : `<div class="message-avatar">🤖</div>`;

  const bubbleContent = isHTML ? content : `<p>${escapeHtml(content)}</p>`;
  div.innerHTML = `${avatar}<div class="message-bubble">${bubbleContent}</div>`;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
  return div;
}

function addTypingIndicator() {
  const messages = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = 'chat-message assistant';
  div.id = 'typing-indicator';
  div.innerHTML = `
    <div class="message-avatar">🤖</div>
    <div class="message-bubble">
      <div class="typing-dots">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    </div>`;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

function removeTypingIndicator() {
  const el = document.getElementById('typing-indicator');
  if (el) el.remove();
}

async function sendChatMessage() {
  const input = document.getElementById('chatInput');
  const btn = document.getElementById('chatSendBtn');
  const text = input.value.trim();
  if (!text) return;

  input.value = '';
  input.style.height = 'auto';
  btn.disabled = true;

  // Hide quick prompts
  document.getElementById('quickPrompts').style.display = 'none';

  addChatMessage('user', text);
  chatHistoryMessages.push({ role: 'user', parts: [{ text }] });

  addTypingIndicator();

  try {
    const sess = DB.session.get();
    const isTeacher = sess && sess.role === 'teacher';
    const portfolioCtx = buildPortfolioContext();

    let systemWithContext;
    if (isTeacher) {
      systemWithContext = TEACHER_SYSTEM_PROMPT;
    } else {
      systemWithContext = MENTOR_SYSTEM_PROMPT + '\n\n--- ПОРТФОЛИО УЧЕНИКА ---\n' + portfolioCtx;
    }

    const historyWithoutLast = chatHistoryMessages.slice(0, -1);
    const response = await callGemini(text, historyWithoutLast, systemWithContext);
    removeTypingIndicator();
    const rendered = `<p>${renderMarkdown(response)}</p>`;
    addChatMessage('assistant', rendered, true);
    chatHistoryMessages.push({ role: 'model', parts: [{ text: response }] });
    DB.chatHistory.set(chatHistoryMessages.slice(-20));
  } catch (err) {
    removeTypingIndicator();
    addChatMessage('assistant', `❌ Ошибка: ${err.message}`, true);
  } finally {
    btn.disabled = false;
    input.focus();
  }
}

// =============================================
// HOMEWORK CHECK
// =============================================
let hwImageData = null;
let hwImageMime = 'image/jpeg';
let lastHWEntryId = null;

async function appealHomework() {
  if (!lastHWEntryId) { showToast('⚠️ Сначала проверьте работу'); return; }

  const hws = window.currentStudentHomeworks || [];
  const h = hws.find(x => x.id === lastHWEntryId);
  if (!h) return;

  if (h.appealed) { showToast('Апелляция уже отправлена 🚩'); return; }

  // Update in DB
  try {
    const { error } = await supabase
      .from('homework_submissions')
      .update({ appealed: true })
      .eq('id', lastHWEntryId);

    if (error) throw error;

    h.appealed = true;
    const btn = document.getElementById('hwAppealBtn');
    if (btn) { btn.textContent = '🚩 Апелляция отправлена'; btn.disabled = true; }
    renderHWHistory();
    showToast('📩 Апелляция отправлена учителю! Он проверит работу вручную.');
  } catch (err) {
    showToast('❌ Ошибка отправки апелляции: ' + err.message);
  }
}

const HW_FEEDBACK_PROMPT = (subject, topic, scale, ocrText) => `
Роль: Ты — эксперт-педагог и ИИ-ассистент платформы BilimAI. Твоя задача — проверить загруженное домашнее задание по предмету "${subject}" по теме "${topic || 'не указана'}".

Распознанный текст с работы:
${ocrText}

Инструкция по анализу:
1. Распознавание: используй текст выше и само изображение.
2. Проверка: сравни решение с правилами школьной программы.
3. Оценивание по ${scale}-балльной шкале:
${scale === '10' || scale === 10
    ? '   10-9: Решено верно, логика соблюдена.\n   8-7: Есть мелкие недочёты или описки.\n   6-5: Грубые ошибки в расчётах или логике.\n   Ниже 5: Задание не выполнено или полностью неверно.'
    : '   5: Решено верно, логика соблюдена.\n   4: Есть мелкие недочёты.\n   3: Грубые ошибки в расчётах или логике.\n   1-2: Задание не выполнено или полностью неверно.'}

Ответь СТРОГО в следующем JSON формате (без markdown-блоков, только чистый JSON):
{
  "score": <число от 1 до ${scale}>,
  "verdict": "<Краткая фраза: Отлично, Хорошо, Нужно доработать, Слабо, Не выполнено>",
  "comment": "<Подробно распиши за что снижен балл, укажи конкретную ошибку. Если всё верно — похвали за конкретный приём в решении>",
  "advice": "<Напиши какое правило или главу в учебнике нужно повторить, чтобы в следующий раз результат был лучше>",
  "ocr_corrected": "<Откорректированный текст работы>"
}

Стиль: поддерживающий, конструктивный. Используй русский язык (или казахский, если задание на нём). Если почерк абсолютно неразборчив — укажи это в comment и попроси перефотографировать.
`;

window.renderHWHistory = async function () {
  const sess = DB.session.get();

  // Кэшируем историю, чтобы showHWHistoryItem тоже мог к ней обратиться
  let list = [];
  if (sess && sess.role === 'student') {
    list = await SupabaseAPI.getStudentHomeworkHistory(sess.id);
  } else {
    // Резервно для учителей, если они тоже смотрят историю - пока не загружаем все работы с сервера
    list = [];
  }

  window.currentStudentHomeworks = list;

  const fSubj = document.getElementById('filterHwSubject');
  const fStat = document.getElementById('filterHwStatus');

  if (fSubj && fSubj.value !== 'all') {
    if (fSubj.value === 'Языки') {
      list = list.filter(h => h.subject.toLowerCase().includes('язык') || h.subject.toLowerCase().includes('литература'));
    } else if (fSubj.value === 'История') {
      list = list.filter(h => h.subject.toLowerCase().includes('история'));
    } else {
      list = list.filter(h => h.subject === fSubj.value);
    }
  }

  if (fStat && fStat.value !== 'all') {
    list = list.filter(h => h.status === fStat.value);
  }

  const countEl = document.getElementById('hwHistoryCount');
  const listEl = document.getElementById('hwHistoryList');
  if (countEl) countEl.textContent = list.length;
  if (!listEl) return;

  if (!list.length) {
    listEl.innerHTML = `<div class="empty-state"><div class="empty-icon">📂</div><p>Пока нет проверенных работ</p></div>`;
    return;
  }
  listEl.innerHTML = list.map(h => {
    let statusBadge = '';
    if (h.status === 'Новое') statusBadge = '<div class="verdict-badge verdict-warn" style="font-size:10px;margin-bottom:4px;">📤 Отправлено учителю</div>';
    else if (h.status === 'Teacher_Verified') statusBadge = '<div class="verdict-badge verdict-great" style="font-size:10px;margin-bottom:4px;">✅ Проверено учителем</div>';

    return `
    <div class="hw-history-card" onclick="showHWHistoryItem('${h.id}')">
      ${h.image
        ? `<img class="hw-history-img" src="${h.image}" alt="Работа" />`
        : `<div class="hw-history-no-img">📄</div>`}
      <div class="hw-history-info">
        ${statusBadge}
        <div class="hw-history-subject">${escapeHtml(h.subject)}</div>
        <div class="hw-history-topic">${escapeHtml(h.topic || '—')} · ${formatDate(h.date)}</div>
        ${h.verdict ? `<div class="verdict-badge ${h.score / h.scale >= 0.8 ? 'verdict-great' : h.score / h.scale >= 0.6 ? 'verdict-good' : h.score / h.scale >= 0.4 ? 'verdict-warn' : 'verdict-bad'}" style="margin-top:4px;font-size:11px;padding:2px 10px">${escapeHtml(h.verdict)}</div>` : ''}
      </div>
      <div class="hw-score-badge">${h.score || '?'}/${h.scale || 5}</div>
    </div>
  `}).join('');
}

window.showHWHistoryItem = async function (id) {
  const hws = window.currentStudentHomeworks || [];
  const h = hws.find(x => x.id === id);
  if (!h) return;

  if (h.status === 'Teacher_Verified' && !h.seen_by_student) {
    h.seen_by_student = true;
    await SupabaseAPI.markHwAsSeen(id);
  }

  lastHWEntryId = id;

  document.getElementById('hwResult').classList.remove('hidden');
  document.getElementById('resultScore').textContent = h.score || '?';
  document.getElementById('resultScoreMax').textContent = '/' + (h.scale || 5);
  document.getElementById('resultSubject').textContent = h.subject;
  document.getElementById('resultTopic').textContent = h.topic || '';
  document.getElementById('resultComment').textContent = h.comment || '';
  document.getElementById('resultAdvice').textContent = h.advice || '';
  document.getElementById('resultOCR').textContent = h.ocrText || '—';

  // Scroll to result
  document.getElementById('hwResult').scrollIntoView({ behavior: 'smooth' });
}

async function submitHomework() {
  const subject = document.getElementById('hwSubject').value;
  const topic = document.getElementById('hwTopic').value.trim();
  const scale = document.getElementById('hwGradeScale').value;
  const teacherId = document.getElementById('hwTeacher').value;

  if (!subject) { showToast('⚠️ Выберите предмет'); return; }
  if (!teacherId) { showToast('⚠️ Выберите учителя'); return; }
  if (!hwImageData) { showToast('⚠️ Загрузите фото работы'); return; }

  showLoading('Отправка работы учителю...');

  try {
    // Save to Supabase
    await SupabaseAPI.submitHomework({
      studentId: DB.session.get().id,
      teacherId: teacherId,
      subject: subject,
      topic: topic,
      image: hwImageData,
      scale: parseInt(scale)
    });

    // Clear form
    document.getElementById('hwSubject').value = '';
    document.getElementById('hwTopic').value = '';
    document.getElementById('hwFileInput').value = '';
    hwImageData = null;
    document.getElementById('hwPreview').classList.add('hidden');
    document.getElementById('dropZoneContent').style.display = 'block';

    renderHWHistory();
    showToast('✅ Работа успешно отправлена учителю!');

    // Always update dashboard counter
    initDashboard();
  } catch (err) {
    showToast('❌ ' + err.message);
  } finally {
    hideLoading();
  }
}

// =============================================
// SETTINGS
// =============================================
// Функции перемещены в конец файла для порядка и обновлены.

// =============================================
// EXPORT DATA
// =============================================
function exportData() {
  const data = {
    profile: DB.profile.get(),
    achievements: DB.achievements.getAll(),
    homework: DB.homework.getAll().map(h => ({ ...h, image: undefined })),
    exportDate: new Date().toISOString()
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `BilimAI_export_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  showToast('📥 Данные экспортированы!');
}

function clearAllData() {
  if (!confirm('Вы уверены? Все данные (профиль, достижения, история ДЗ) будут удалены!')) return;
  ['bilim_profile', 'bilim_achievements', 'bilim_homework', 'bilim_chat_history'].forEach(k => localStorage.removeItem(k));
  showToast('🗑️ Все данные удалены');
  location.reload();
}

// =============================================
// TEACHER DASHBOARD
// =============================================
// =============================================
// TEACHER DASHBOARD & ACTIONS
// =============================================
function initTeacherDashboard() {
  const session = DB.session.get();
  document.getElementById('tdashWelcome').textContent = 'Добро пожаловать, ' + (session.name || 'Учитель') + '!';
  const hws = DB.homework.getAll();
  const myHWs = hws.filter(h => h.teacherId === session.id);

  document.getElementById('statTAppeals').textContent = myHWs.filter(h => h.appealed).length;
  document.getElementById('statTotalHWs').textContent = myHWs.length;
}

let currentGradingId = null;
let currentRotation = 0;

async function initReceivedHW() {
  const session = DB.session.get();
  const allSubmissions = await SupabaseAPI.getTeacherSubmissions(session.id);
  const pending = allSubmissions.filter(h => h.status === 'Новое');

  window.currentTeacherHomeworks = pending; // Сохраняем для использования в UI

  const countEl = document.getElementById('gradingCount');
  if (countEl) countEl.textContent = pending.length;

  const listEl = document.getElementById('teacherHWList');
  if (pending.length === 0) {
    listEl.innerHTML = `<div class="empty-state">Нет новых работ 📫</div>`;
    document.getElementById('gradingMain').innerHTML = `
      <div class="empty-state" style="padding: 100px 0;">
        <div class="empty-icon">🎉</div>
        <p>Все работы проверены!</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = pending.map(h => {
    return `
      <div class="grading-item ${currentGradingId === h.id ? 'active' : ''}" onclick="selectHWForGrading('${h.id}')" id="gitem_${h.id}">
        <div class="grading-item-name">${escapeHtml(h.studentName || 'Незнакомец')}</div>
        <div class="grading-item-meta">${escapeHtml(h.subject)} • ${formatDate(h.date)}</div>
      </div>
    `;
  }).join('');

  // Auto-select first if none selected
  if (!currentGradingId && pending.length > 0) {
    selectHWForGrading(pending[0].id);
  } else if (currentGradingId) {
    // Refresh main view if already selected
    selectHWForGrading(currentGradingId);
  }
}

window.selectHWForGrading = function (id) {
  currentGradingId = id;
  currentRotation = 0;

  // Highlight in sidebar
  document.querySelectorAll('.grading-item').forEach(el => el.classList.remove('active'));
  const activeItem = document.getElementById('gitem_' + id);
  if (activeItem) activeItem.classList.add('active');

  const hw = (window.currentTeacherHomeworks || []).find(h => h.id === id);
  if (!hw) return;

  const mainEl = document.getElementById('gradingMain');
  mainEl.innerHTML = `
    <div class="grading-view">
      <div class="grading-view-header">
        <div>
          <div style="font-weight:800; font-size:16px;">${escapeHtml(hw.studentName || 'Незнакомец')} <span style="font-weight:400; color:var(--text-muted); font-size:13px;">(${escapeHtml(hw.studentClass || '?')})</span></div>
          <div style="font-size:13px; color:var(--text-secondary);">${escapeHtml(hw.subject)}: ${escapeHtml(hw.topic || '—')}</div>
        </div>
        <div style="display:flex; align-items:center; gap:16px;">
          <div style="text-align:right">
            <div style="font-size:11px; color:var(--text-muted);">СДАНО:</div>
            <div style="font-size:13px; font-weight:600;">${formatDate(hw.date)}</div>
          </div>
        </div>
      </div>

      <div class="grading-view-body">
        <div class="grading-work-preview">
          <div class="grading-section-title">Работа ученика</div>
          <div class="grading-image-container">
            ${hw.image ? `
              <div class="image-controls">
                <button class="img-btn" onclick="rotateImage(-90)" title="Повернуть влево">↺</button>
                <button class="img-btn" onclick="rotateImage(90)" title="Повернуть вправо">↻</button>
                <button class="img-btn" onclick="window.open('${hw.image}')" title="Открыть оригинал">↗</button>
              </div>
              <img src="${hw.image}" id="gradingImg" class="grading-image" />
            ` : '<div class="empty-state">Нет изображения</div>'}
          </div>
        </div>

        <div class="grading-panel">
          <div class="grading-section-title">Проверка и оценка</div>
          
          <!-- AI Actions -->
          <div class="ai-suggestion-box">
             <button class="btn btn-primary btn-sm" id="btnAskAI" onclick="teacherAskAI('${hw.id}')" style="width:100%; justify-content:center; margin-bottom:12px;">
               🤖 Попросить ИИ проверить
             </button>
             <div id="aiResult" class="ai-suggestion-content" style="${hw.verdict ? '' : 'display:none;'}">
               <div style="font-weight: 700; margin-bottom: 4px; color: var(--purple);">Вердикт ИИ:</div>
               <div id="aiText">${hw.verdict ? `<strong>Оценка: ${hw.verdict}</strong><br>${escapeHtml(hw.comment)}` : ''}</div>
             </div>
          </div>

          <!-- Final Grade -->
          <div class="form-group">
            <label>Ваша оценка (из ${hw.scale})</label>
            <input type="number" id="tGrade" class="form-control" value="${hw.score || ''}" max="${hw.scale}" min="1" style="font-size: 18px; font-weight: 800;">
          </div>

          <div class="form-group">
            <label>Комментарий ученику</label>
            <textarea id="tComment" class="form-control" rows="4" placeholder="Напишите, что ученику стоит улучшить...">${escapeHtml(hw.comment || '')}</textarea>
          </div>

          <div class="grading-actions">
            <button class="btn btn-primary btn-block" onclick="teacherCompleteCheck('${hw.id}')" id="btnSaveGrading">✅ Сохранить результат</button>
          </div>
        </div>
      </div>
    </div>
  `;
};

window.rotateImage = function (deg) {
  currentRotation += deg;
  const img = document.getElementById('gradingImg');
  if (img) img.style.transform = `rotate(${currentRotation}deg)`;
};

window.teacherAskAI = async function (id) {
  const btn = document.getElementById('btnAskAI');
  const resultBox = document.getElementById('aiResult');
  const aiText = document.getElementById('aiText');

  btn.disabled = true;
  btn.textContent = '⏳ ИИ анализирует...';

  try {
    const hw = (window.currentTeacherHomeworks || []).find(h => h.id === id);
    if (!hw || !hw.image) throw new Error('Работа не найдена или нет изображения');

    // Шаг 1: OCR — распознаём текст с изображения через deepseek-ocr
    const ocrText = await callGeminiVision(hw.image, `Внимательно прочитай текст и формулы с фото. Перепиши текстом без комментариев.`, '', 'ocr');
    // Шаг 2: Оценка — анализируем распознанный текст через chat-модель (alemllm)
    const feedbackPrompt = HW_FEEDBACK_PROMPT(hw.subject, hw.topic, hw.scale, ocrText);
    const feedbackRaw = await callGemini(feedbackPrompt, [], "Ты — эксперт по проверке домашних заданий в школах РК. Твой ответ должен быть строго в формате JSON: { \"verdict\": \"...\", \"score\": 5, \"comment\": \"...\", \"advice\": \"...\" }", 'chat');

    let feedback = {};
    try {
      const jsonMatch = feedbackRaw.match(/\{[\s\S]*\}/);
      if (jsonMatch) feedback = JSON.parse(jsonMatch[0]);
    } catch {
      feedback = { verdict: 'Проверено', score: '', comment: feedbackRaw };
    }

    resultBox.style.display = 'block';
    aiText.innerHTML = `<strong>Оценка ИИ: ${feedback.verdict || 'Проверено'}</strong><br>${escapeHtml(feedback.comment || feedbackRaw)}`;

    // Auto-fill inputs
    const gradeInp = document.getElementById('tGrade');
    const commentInp = document.getElementById('tComment');
    if (gradeInp && feedback.score) gradeInp.value = feedback.score;
    if (commentInp && feedback.comment) commentInp.value = feedback.comment;

    showToast('✅ ИИ анализ завершен');
  } catch (err) {
    showToast('❌ Ошибка ИИ: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '🤖 Попросить ИИ проверить';
  }
};

window.teacherCompleteCheck = async function (id) {
  const grade = document.getElementById('tGrade').value;
  const comment = document.getElementById('tComment').value;

  if (!grade) { showToast('⚠️ Укажите оценку'); return; }

  const btn = document.getElementById('btnSaveGrading');
  btn.disabled = true;

  try {
    const hw = (window.currentTeacherHomeworks || []).find(h => h.id === id);
    if (!hw) return;

    let studentId = hw.student_id || hw.studentId;

    await SupabaseAPI.saveTeacherGrading(id, {
      score: parseInt(grade),
      comment: comment,
      status: 'Teacher_Verified',
      checkedByTeacher: true
    });

    // Награда ученику за проверенную работу
    if (typeof rewardUser === 'function') {
      rewardUser(hws[idx].studentId, 20, 'Работа проверена');
    }

    showToast('✅ Работа проверена!');

    // Reset current selection and refresh
    currentGradingId = null;
    initReceivedHW();
  } catch (err) {
    showToast('❌ Ошибка: ' + err.message);
  } finally {
    btn.disabled = false;
  }
}


window.markHwAsSeen = async function (id) {
  await SupabaseAPI.markHwAsSeen(id);
  initDashboard();
};


// =============================================
// INIT
// =============================================
document.addEventListener('DOMContentLoaded', () => {
  const session = DB.session.get();

  // 1. Auth check
  if (!session) {
    document.body.classList.add('show-auth');
    const logF = document.getElementById('loginForm');
    const regF = document.getElementById('registerForm');
    if (logF) logF.addEventListener('submit', handleLogin);
    if (regF) regF.addEventListener('submit', handleRegister);

    const togReg = document.getElementById('toggleToReg');
    const togLog = document.getElementById('toggleToLog');
    if (togReg) togReg.addEventListener('click', e => {
      e.preventDefault();
      document.getElementById('loginCard')?.classList.add('hidden');
      document.getElementById('registerCard')?.classList.remove('hidden');
    });
    if (togLog) togLog.addEventListener('click', e => {
      e.preventDefault();
      document.getElementById('registerCard')?.classList.add('hidden');
      document.getElementById('loginCard')?.classList.remove('hidden');
    });

    const regRole = document.getElementById('regRole');
    if (regRole) regRole.addEventListener('change', e => {
      const gC = document.getElementById('regClassGroup');
      const gI = document.getElementById('regInviteGroup');
      if (gC) gC.style.display = e.target.value === 'teacher' ? 'none' : 'block';
      if (gI) gI.style.display = e.target.value === 'teacher' ? 'block' : 'none';
    });

    // Async load classes for registration
    SupabaseAPI.getClasses().then(classes => {
      const regClassSelect = document.getElementById('regClass');
      if (regClassSelect && classes && classes.length) {
        const options = classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
        regClassSelect.innerHTML = '<option value="">Выберите класс...</option>' + options;
      }
    }).catch(e => console.warn('Supabase classes failed', e));

    return; // Stop here if not logged in
  }

  // 2. Hide role-specific items
  if (session.role === 'teacher') {
    document.querySelectorAll('.student-only').forEach(el => el.classList.add('hidden'));
    SupabaseAPI.getClasses().then(classes => {
      const distClassSelect = document.getElementById('distClass');
      if (distClassSelect && classes && classes.length) {
        const options = classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
        distClassSelect.innerHTML = '<option value="">Выберите класс...</option>' + options;
      }
    }).catch(e => console.warn(e));
  } else {
    document.querySelectorAll('.teacher-only').forEach(el => el.classList.add('hidden'));
    SupabaseAPI.getTeachers().then(teachers => {
      const teacherSelect = document.getElementById('hwTeacher');
      if (teacherSelect && teachers && teachers.length) {
        teacherSelect.innerHTML = teachers.map(t => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('');
      }
    }).catch(e => console.warn(e));
  }

  // 3. UI Inits
  const logBtn = document.getElementById('logoutBtn');
  if (logBtn) logBtn.addEventListener('click', logout);

  populateYearFilter();
  initSidebar();
  updateUserBar();

  chatHistoryMessages = DB.chatHistory.get();

  // Listeners with safety checks
  ['filterYear', 'filterClass', 'filterCategory', 'filterLevel'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', renderPortfolio);
  });
  const filterS = document.getElementById('filterSearch');
  if (filterS) filterS.addEventListener('input', renderPortfolio);

  const hwSubj = document.getElementById('filterHwSubject');
  const hwStat = document.getElementById('filterHwStatus');
  if (hwSubj) hwSubj.addEventListener('change', renderHWHistory);
  if (hwStat) hwStat.addEventListener('change', renderHWHistory);

  const addBtn = document.getElementById('addAchievementBtn');
  const addBtnTop = document.getElementById('addAchievementBtnTop');
  if (addBtn) addBtn.addEventListener('click', openAddAchievement);
  if (addBtnTop) addBtnTop.addEventListener('click', openAddAchievement);

  const predBtn = document.getElementById('predictGrantBtn');
  if (predBtn) predBtn.addEventListener('click', predictGrantChances);

  const verBtn = document.getElementById('verifyPortfolioBtn');
  if (verBtn) verBtn.addEventListener('click', showVerificationModal);

  ['closeVerifyModal', 'closeVerifyBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => document.getElementById('modalVerify')?.classList.add('hidden'));
  });

  ['closeAchModal', 'cancelAchModal'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', closeAddAchievement);
  });

  const saveAbtn = document.getElementById('saveAchievementBtn');
  if (saveAbtn) saveAbtn.addEventListener('click', saveAchievement);

  ['closeViewAchModal', 'closeViewAchBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', closeViewAchievement);
  });

  const delABtn = document.getElementById('deleteAchBtn');
  if (delABtn) delABtn.addEventListener('click', deleteAchievement);

  const modAchO = document.getElementById('modalAchievement');
  if (modAchO) modAchO.addEventListener('click', e => { if (e.target === e.currentTarget) closeAddAchievement(); });

  const modViewO = document.getElementById('modalViewAchievement');
  if (modViewO) modViewO.addEventListener('click', e => { if (e.target === e.currentTarget) closeViewAchievement(); });

  const cI = document.getElementById('chatInput');
  const cB = document.getElementById('chatSendBtn');
  if (cB && cI) {
    cB.addEventListener('click', sendChatMessage);
    cI.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage(); } });
    cI.addEventListener('input', () => { cI.style.height = 'auto'; cI.style.height = Math.min(cI.scrollHeight, 120) + 'px'; });
  }

  document.querySelectorAll('.quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = document.getElementById('chatInput');
      if (inp) { inp.value = btn.dataset.prompt; sendChatMessage(); }
    });
  });

  setupFileDrop('hwDropZone', 'hwFileInput', 'hwPreview', 'dropZoneContent', (data, file) => {
    hwImageData = data;
    hwImageMime = file.type || 'image/jpeg';
  });
  const subH = document.getElementById('hwSubmitBtn');
  if (subH) subH.addEventListener('click', submitHomework);

  const appH = document.getElementById('hwAppealBtn');
  if (appH) appH.addEventListener('click', appealHomework);

  const saveP = document.getElementById('saveProfileBtn');
  if (saveP) saveP.addEventListener('click', saveProfile);

  const expD = document.getElementById('exportDataBtn');
  if (expD) expD.addEventListener('click', exportData);

  const clrD = document.getElementById('clearDataBtn');
  if (clrD) clrD.addEventListener('click', clearAllData);

  setupFileDrop('distDropZone', 'distFileInput', 'distPreview', 'distDropContent', (data, file) => {
    distImageData = data;
    distImageMime = file.type || 'image/jpeg';
  });
  const distF = document.getElementById('distributeHwFormDirect');
  if (distF) distF.addEventListener('submit', handleDistributeHw);

  // Final navigation based on role
  if (session.role === 'teacher') {
    navigate('teacher-dashboard');
  } else {
    navigate('dashboard');
  }

  // Achievement cleanup
  const currentAchs = DB.achievements.getAll();
  const filteredAchs = currentAchs.filter(a => a.userId);
  if (currentAchs.length !== filteredAchs.length) {
    DB.set('achievements', filteredAchs);
  }
});

// =============================================
// DEMO DATA (first run)
// =============================================
// Removed Demo Data Function

// =============================================
// AI GRANT PREDICTOR
// =============================================
async function predictGrantChances() {
  const resultDiv = document.getElementById('grantPredictionResult');
  const contentDiv = document.getElementById('grantPredictionContent');
  const btn = document.getElementById('predictGrantBtn');

  const achievements = DB.achievements.getAll();
  if (achievements.length === 0) {
    showToast('⚠️ Сначала добавьте достижения в портфолио');
    return;
  }

  showLoading('ИИ анализирует шансы на грант...');
  btn.disabled = true;

  try {
    const portfolioCtx = buildPortfolioContext();
    const prompt = `
      На основе следующего портфолио ученика, оцени его шансы на получение государственного образовательного гранта в топовые вузы Казахстана (Назарбаев Университет, КБТУ, МУИТ, Астана IT Университет).
      
      Портфолио:
      ${portfolioCtx}
      
      Требования:
      1. Дай оценку в процентах для каждого вуза.
      2. Объясни, почему именно такая оценка.
      3. Дай конкретные рекомендации: каких именно наград или уровней (городской/республиканский) не хватает для 100% уверенности.
      
      Формат ответа: Используй заголовки и списки. Будь честным, но мотивирующим.
    `;

    const response = await callGemini(prompt, [], "Ты — эксперт по грантам и поступлению в вузы Казахстана. Твоя задача — давать точные и полезные прогнозы на основе портфолио.", "ocr");

    resultDiv.classList.remove('hidden');
    contentDiv.innerHTML = `
      <h3 style="margin-bottom: 8px; font-size: 16px; font-weight: 700;">🔮 AI Прогноз на грант</h3>
      <div style="font-size: 14px; line-height: 1.6; color: var(--text-secondary);">
        ${renderMarkdown(response)}
      </div>
      <button class="btn btn-outline btn-sm" style="margin-top:12px;" onclick="document.getElementById('grantPredictionResult').classList.add('hidden')">Закрыть</button>
    `;

    resultDiv.scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    showToast('❌ Ошибка: ' + err.message);
  } finally {
    hideLoading();
    btn.disabled = false;
  }
}

// =============================================
// QR VERIFICATION
// =============================================
function showVerificationModal() {
  const sess = DB.session.get();
  if (!sess) return;

  const modal = document.getElementById('modalVerify');
  const qrImg = document.getElementById('qrImage');
  const urlDiv = document.getElementById('verifyUrl');

  // Generating a fake but unique-looking verification URL
  const verifyHash = btoa(JSON.stringify({ id: sess.id, ts: Date.now() })).substring(0, 16);
  const verifyUrl = `https://bilimai.edu.kz/verify/${verifyHash}`;

  qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(verifyUrl)}`;
  urlDiv.textContent = verifyUrl;

  modal.classList.remove('hidden');
}

// =============================================
// SETTINGS
// =============================================
function loadSettings() {
  const p = DB.profile.get();
  const nameEl = document.getElementById('settingName');
  const classEl = document.getElementById('settingClass');
  const cityEl = document.getElementById('settingCity');
  const schoolEl = document.getElementById('settingSchool');

  if (nameEl) nameEl.value = p.name || '';
  if (classEl) classEl.value = p.class || '';
  if (cityEl) cityEl.value = p.city || '';
  if (schoolEl) schoolEl.value = p.school || '';
}

function saveProfile() {
  const nameInp = document.getElementById('settingName');
  const name = nameInp ? nameInp.value.trim() : '';
  const cls = document.getElementById('settingClass')?.value || '';
  const city = document.getElementById('settingCity')?.value.trim() || '';
  const school = document.getElementById('settingSchool')?.value.trim() || '';

  if (!name) {
    showToast('⚠️ Пожалуйста, введите имя');
    return;
  }

  DB.profile.set({ name, class: cls, city, school });
  updateUserBar();
  showToast('✅ Профиль сохранен!');
}

window.clearImageCache = function () {
  if (!confirm('Вы уверены, что хотите удалить историю проверенных заданий? Это освободит память, но вы не сможете просмотреть старые фото.')) return;

  const hws = DB.get('homework', []);
  // Оставляем только "Новое" (непроверенное)
  const kept = hws.filter(h => h.status === 'Новое' || !h.checkedByTeacher);
  DB.set('homework', kept);

  // Чистим старые мастер-задания, если их много
  const masters = DB.get('master_homework', []);
  if (masters.length > 5) {
    DB.set('master_homework', masters.slice(0, 5));
  }

  showToast('🧹 Память очищена! Можно продолжать работу.');
  setTimeout(() => location.reload(), 1000);
};

// =============================================
// AI ADMINISTRATOR: HOMEWORK DISTRIBUTION
// =============================================
window.openDistributeModal = function () {
  const modal = document.getElementById('modalDistributeHw');
  if (modal) modal.style.display = 'flex';
};

window.closeModal = function (id) {
  const modal = document.getElementById(id);
  if (modal) modal.style.display = 'none';
};

const HW_DISTRIBUTION_PROMPT = (subject, topic, content) => `
Ты — AI-администратор образовательной платформы BilimAI. Проанализируй текст задания для учеников по предмету "${subject}" на тему "${topic}".

Текст задания:
"${content}"

Твоя задача — извлечь "Опорные решения" для автоматической проверки. 
Выдели:
1. Ключевые формулы, которые обязательно должны быть в решении.
2. Ключевые слова или термины.
3. Ожидаемый ответ (если возможно).

Ответ дай СТРОГО в формате JSON без лишнего текста:
{
  "formulas": ["список формул"],
  "keywords": ["список слов"],
  "expected_result": "краткое описание результата",
  "ai_advice": "краткий совет для автоматической системы проверки"
}
}
`;

let distImageData = null;
let distImageMime = null;

window.handleDistributeHw = async function (e) {
  e.preventDefault();
  const session = DB.session.get();
  if (!session || session.role !== 'teacher') return;

  const classId = document.getElementById('distClass').value;
  const subject = document.getElementById('distSubject').value.trim();
  const topic = document.getElementById('distTopic').value.trim();
  const content = document.getElementById('distContent').value.trim();
  const deadline = document.getElementById('distDeadline').value;

  const submitBtn = e.target.querySelector('button[type="submit"]');
  const originalText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = '⏳ Рассылка...';

  try {
    const result = await SupabaseAPI.distributeHomework({
      teacherId: session.id,
      teacherName: session.name,
      classId: classId,
      subject: subject,
      topic: topic,
      content: content,
      deadline: deadline,
      fileData: distImageData,
      fileMime: distImageMime
    });

    closeModal('modalDistributeHw');
    showToast(`✅ Задание успешно разослано! Найдено учеников: ${result.studentsCount}`);
    distImageData = null;
    distImageMime = null;
    document.getElementById('distPreview').classList.add('hidden');
    document.getElementById('distPreview').src = '';
    document.getElementById('distDropContent').classList.remove('hidden');
    e.target.reset();

    // Redirect to teacher dashboard after success
    setTimeout(() => navigate('teacher-dashboard'), 1500);

  } catch (err) {
    showToast('❌ Ошибка при рассылке: ' + err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }
}

window.renderAssignedTasks = async function () {
  const session = DB.session.get();
  if (!session || session.role !== 'student') return;

  const containers = [
    document.getElementById('assignedTasksList'),
    document.getElementById('studentTasksListPage')
  ];

  const tasks = await SupabaseAPI.getStudentTasks(session.id);

  containers.forEach(container => {
    if (!container) return;

    if (!tasks || tasks.length === 0) {
      container.innerHTML = '<p class="text-muted">Нет новых заданий от учителей.</p>';
      return;
    }

    container.innerHTML = tasks.map(t => {
      const m = t.master;
      if (!m) return '';

      let attachmentHtml = '';
      if (m.file_data) {
        if (m.file_mime && m.file_mime.startsWith('image/')) {
          attachmentHtml = `
            <div style="margin-top: 12px; margin-bottom: 12px;">
              <p style="font-size: 13px; color: var(--text-secondary); margin-bottom: 4px;">📎 Прикрепленный файл:</p>
              <img src="${m.file_data}" style="max-width: 100%; max-height: 200px; border-radius: 8px; border: 1px solid var(--border);" />
            </div>
          `;
        } else {
          attachmentHtml = `
            <div style="margin-top: 12px; margin-bottom: 12px; padding: 12px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; display: inline-flex; align-items: center; gap: 8px;">
              <span>📎</span> <a href="${m.file_data}" download="Задание" style="color: var(--primary); text-decoration: none; font-size: 13px; font-weight: 500;">Скачать прикрепленный файл</a>
            </div>
          `;
        }
      }

      return `
        <div class="card" style="margin-bottom:12px; border-left:4px solid var(--primary);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span class="badge" style="background:#EEF2FF; color:var(--primary); font-size:10px;">ДЕДЛАЙН: ${m.deadline || '-'}</span>
            <span style="font-size:11px; color:#6B7280;">от ${escapeHtml(m.teacher_name)}</span>
          </div>
          <div style="font-weight:700; font-size:15px; margin-bottom:4px;">${escapeHtml(m.subject)}: ${escapeHtml(m.topic)}</div>
          <p style="font-size:13px; color:#4B5563; margin-bottom:12px;">${escapeHtml(m.content)}</p>
          ${attachmentHtml}
          <button class="btn btn-outline btn-sm" onclick="startDoingTask('${m.subject}', '${m.topic}')">📝 Выполнить сейчас</button>
        </div>
      `;
    }).join('');
  });
}

window.startDoingTask = function (subject, topic) {
  navigate('homework');
  const subjInp = document.getElementById('hwSubject');
  const topicInp = document.getElementById('hwTopic');
  if (subjInp) subjInp.value = subject;
  if (topicInp) topicInp.value = topic;
  showToast('✅ Данные задания подставлены в форму!');
};

// =============================================
// LANDING, I18N, AND THEME
// =============================================

const translations = {
  ru: {
    nav_home: "Главная", nav_features: "Возможности", nav_about: "О нас",
    btn_login_start: "Войти", btn_get_started: "Начать сейчас", btn_learn_more: "Узнать больше",
    hero_title: "Ваш путь к качественному образованию с BilimAI",
    hero_subtitle: "Персональный ИИ-наставник, проверка домашних заданий и портфолио достижений в одном приложении.",
    features_title: "Умные инструменты для учебы",
    features_subtitle: "Все, что нужно для современного школьника и учителя Казахстана",
    f1_title: "ИИ-Наставник", f1_desc: "Получайте ответы на вопросы по школьной программе и советы по поступлению от умного помощника.",
    f2_title: "Проверка ДЗ", f2_desc: "Мгновенная оцифровка и проверка домашних работ с подробными комментариями и разбором ошибок.",
    f3_title: "Портфолио", f3_desc: "Собирайте свои достижения, грамоты и сертификаты. Оценивайте шансы на получение гранта.",
    welcome_title: "Добро пожаловать!", welcome_subtitle: "Ваша образовательная панель",
    nav_dashboard: "Главная", nav_hw_history: "История ДЗ",
    portfolio_title: "Портфолио достижений", btn_verification: "Верификация",
    btn_grant_chances: "Мои шансы на грант", btn_add_achievement: "+ Добавить достижение",
    mentor_title: "ИИ-Наставник 🤖",
    mentor_subtitle: "Эксперт по образованию Казахстана. Анализирует ваше портфолио и помогает двигаться к гранту!",
    homework_title: "Отправка ДЗ 📤",
    homework_subtitle: "Загрузите фото домашней работы и отправьте учителю на проверку!"
  },
  kk: {
    nav_home: "Басты бет", nav_features: "Мүмкіндіктер", nav_about: "Біз туралы",
    btn_login_start: "Кіру", btn_get_started: "Қазір бастау", btn_learn_more: "Толығырақ",
    hero_title: "BilimAI-мен сапалы білімге жол ашыңыз",
    hero_subtitle: "Жеке ИИ-тәлімгер, үй тапсырмасын тексеру және жетістіктер портфолиосы бір қолданбада.",
    features_title: "Оқуға арналған ақылды құралдар",
    features_subtitle: "Қазақстандық оқушы мен мұғалімге қажеттінің бәрі",
    f1_title: "ИИ-Тәлімгер", f1_desc: "Мектеп бағдарламасы бойынша сұрақтарға жауап және оқуға түсу туралы кеңестер алыңыз.",
    f2_title: "ҮТ тексеру", f2_desc: "Үй тапсырмаларын лезде цифрлау және қателерді талдаумен тексеру.",
    f3_title: "Портфолио", f3_desc: "Жетістіктеріңізді, дипломдарыңызды жинаңыз. Грант алу мүмкіндігін бағалаңыз.",
    welcome_title: "Қош келдіңіз!", welcome_subtitle: "Сіздің білім беру панеліңіз",
    nav_dashboard: "Басты бет", nav_hw_history: "ҮТ тарихы",
    portfolio_title: "Жетістіктер портфолиосы", btn_verification: "Верификация",
    btn_grant_chances: "Грант алу мүмкіндігім", btn_add_achievement: "+ Жетістік қосу",
    mentor_title: "ИИ-Тәлімгер 🤖",
    mentor_subtitle: "Қазақстан білім беру саласының сарапшысы. Портфолиоңызды талдап, грантқа жетуге көмектеседі!",
    homework_title: "ҮТ жіберу 📤",
    homework_subtitle: "Үй тапсырмасының фотосын жүктеп, мұғалімге тексеруге жіберіңіз!"
  },
  en: {
    nav_home: "Home", nav_features: "Features", nav_about: "About",
    btn_login_start: "Login", btn_get_started: "Get Started", btn_learn_more: "Learn More",
    hero_title: "Your Path to Quality Education with BilimAI",
    hero_subtitle: "Personal AI mentor, homework checking, and achievement portfolio in one app.",
    features_title: "Smart Learning Tools",
    features_subtitle: "Everything a modern student and teacher in Kazakhstan needs",
    f1_title: "AI Mentor", f1_desc: "Get answers to school curriculum questions and admissions advice from a smart assistant.",
    f2_title: "HW Check", f2_desc: "Instant digitizing and checking of homework with detailed comments and error analysis.",
    f3_title: "Portfolio", f3_desc: "Collect your achievements and certificates. Evaluate your chances of getting a grant.",
    welcome_title: "Welcome!", welcome_subtitle: "Your educational dashboard",
    nav_dashboard: "Dashboard", nav_hw_history: "HW History",
    portfolio_title: "Achievement Portfolio", btn_verification: "Verification",
    btn_grant_chances: "Grant Chances", btn_add_achievement: "+ Add Achievement",
    mentor_title: "AI Mentor 🤖",
    mentor_subtitle: "Kazakhstan Education Expert. Analyzes your portfolio and helps you move towards a grant!",
    homework_title: "Submit HW 📤",
    homework_subtitle: "Upload a photo of your homework and send it to your teacher for review!"
  }
};

let currentLang = localStorage.getItem('bilim_lang') || 'ru';

function applyLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('bilim_lang', lang);
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (translations[lang][key]) {
      el.textContent = translations[lang][key];
    }
  });
  const langBtn = document.getElementById('langToggle');
  if (langBtn) langBtn.textContent = lang.toUpperCase();
}

function toggleLanguage() {
  const langs = ['ru', 'kk', 'en'];
  let idx = langs.indexOf(currentLang);
  idx = (idx + 1) % langs.length;
  applyLanguage(langs[idx]);
}

function toggleTheme() {
  const theme = document.body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.body.setAttribute('data-theme', theme);
  localStorage.setItem('bilim_theme', theme);
}

function initTheme() {
  const savedTheme = localStorage.getItem('bilim_theme') || 'light';
  document.body.setAttribute('data-theme', savedTheme);
}

function initRevealAnimation() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('[data-reveal]').forEach(el => observer.observe(el));
}

function setupLandingEvents() {
  const loginBtn = document.getElementById('landingLoginBtn');
  if (loginBtn) {
    loginBtn.addEventListener('click', () => {
      document.body.classList.remove('show-landing');
      document.body.classList.add('show-auth');
    });
  }

  const themeBtn = document.getElementById('themeToggle');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

  const langBtn = document.getElementById('langToggle');
  if (langBtn) langBtn.addEventListener('click', toggleLanguage);
}

// =============================================
// APP INITIALIZATION
// =============================================
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  applyLanguage(currentLang);
  initSidebar();
  initRevealAnimation();
  setupLandingEvents();

  const session = DB.session.get();
  if (session) {
    document.body.classList.remove('show-landing');
    document.body.classList.remove('show-auth');
    updateUserBar();

    // Check role and redirect
    if (session.role === 'teacher') {
      navigate('teacher-dashboard');
    } else {
      navigate('dashboard');
    }
  } else {
    document.body.classList.add('show-landing');
  }

  // Existing auth toggles check
  const toReg = document.getElementById('toggleToReg');
  const toLog = document.getElementById('toggleToLog');
  if (toReg) toReg.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('loginCard').classList.add('hidden');
    document.getElementById('registerCard').classList.remove('hidden');
  });
  if (toLog) toLog.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('registerCard').classList.add('hidden');
    document.getElementById('loginCard').classList.remove('hidden');
  });

  // Setup forms
  const loginForm = document.getElementById('loginForm');
  if (loginForm) loginForm.addEventListener('submit', handleLogin);

  const registerForm = document.getElementById('registerForm');
  if (registerForm) registerForm.addEventListener('submit', handleRegister);

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', logout);

  const backBtn = document.getElementById('backToLanding');
  if (backBtn) {
    backBtn.addEventListener('click', (e) => {
      e.preventDefault();
      document.body.classList.remove('show-auth');
      document.body.classList.add('show-landing');
    });
  }
});


