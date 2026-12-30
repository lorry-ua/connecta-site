// ── LANGUAGE SWITCHING ──
let currentLang = localStorage.getItem('lang') || 'uk';

function setLang(lang) {
  currentLang = lang;
  localStorage.setItem('lang', lang);

  document.querySelectorAll('[data-uk]').forEach(el => {
    const text = el.getAttribute(`data-${lang}`);
    if (!text) return;
    if (text.includes('<')) {
      el.innerHTML = text;
    } else {
      el.textContent = text;
    }
  });

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });

  document.documentElement.lang = lang;

  if (lang === 'en') {
    document.querySelectorAll('input[placeholder="Іван Іваненко"]').forEach(el => el.placeholder = 'John Smith');
    document.querySelectorAll('textarea[placeholder="Ваше повідомлення..."]').forEach(el => el.placeholder = 'Your message...');
  } else {
    document.querySelectorAll('input[placeholder="John Smith"]').forEach(el => el.placeholder = 'Іван Іваненко');
    document.querySelectorAll('textarea[placeholder="Your message..."]').forEach(el => el.placeholder = 'Ваше повідомлення...');
  }

  loadNews(lang);
  loadProjects(lang);
}

document.querySelectorAll('.lang-btn').forEach(btn => {
  btn.addEventListener('click', () => setLang(btn.dataset.lang));
});

// ── MOBILE BURGER ──
const burger = document.getElementById('burger');
const nav = document.getElementById('nav');

burger.addEventListener('click', () => {
  nav.classList.toggle('open');
  burger.classList.toggle('active');
});

nav.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => {
    nav.classList.remove('open');
    burger.classList.remove('active');
  });
});

// ── HEADER SCROLL EFFECT ──
const header = document.getElementById('header');
window.addEventListener('scroll', () => {
  header.classList.toggle('scrolled', window.scrollY > 30);
});

// ── SCROLL REVEAL ──
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.opacity = '1';
      entry.target.style.transform = 'translateY(0)';
    }
  });
}, { threshold: 0.1 });

function observeCards() {
  document.querySelectorAll('.direction-card, .news-card, .about__card, .contact-item').forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
    observer.observe(el);
  });
}

// ── LOAD CONTENT FROM REPO (кеш на 10 хв, щоб не впиратися в ліміт GitHub API) ──
const REPO = 'lorry-ua/connecta-site';
const CACHE_TTL = 10 * 60 * 1000;
const memCache = {};

async function loadFolder(folder) {
  if (memCache[folder]) return memCache[folder];
  const key = 'cms:' + folder;
  try {
    const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (cached && Date.now() - cached.t < CACHE_TTL) return (memCache[folder] = cached.items);
  } catch (e) {}

  const response = await fetch(`https://api.github.com/repos/${REPO}/contents/${folder}`);
  if (!response.ok) throw new Error('GitHub API ' + response.status);
  const files = await response.json();
  const mdFiles = files.filter(f => f.name.endsWith('.md'));

  const items = (await Promise.all(mdFiles.map(async file => {
    // файли лежать і на самому сайті, тож беремо їх звідси
    const res = await fetch(`/${folder}/${encodeURIComponent(file.name)}`);
    const text = res.ok ? await res.text() : await (await fetch(file.download_url)).text();
    const item = parseFrontmatter(text);
    if (item) item.file = file.name;
    return item;
  }))).filter(Boolean);

  memCache[folder] = items;
  try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), items })); } catch (e) {}
  return items;
}

// ── LOAD NEWS ──
async function loadNews(lang) {
  const newsGrid = document.getElementById('news-grid');
  if (!newsGrid) return;

  const folder = lang === 'uk' ? 'uk/news' : 'en/news';

  try {
    const newsItems = await loadFolder(folder);
    if (lang !== currentLang) return;

    if (newsItems.length === 0) {
      newsGrid.innerHTML = `
        <article class="news-card">
          <div class="news-card__tag">${lang === 'uk' ? 'Анонс' : 'Announcement'}</div>
          <div class="news-card__date">29.06.2026</div>
          <h3 class="news-card__title">${lang === 'uk' ? 'ГО «Коннекта» розпочинає свою діяльність' : 'NGO Connecta begins its activities'}</h3>
          <p class="news-card__excerpt">${lang === 'uk' ? 'Ми раді оголосити про початок роботи нашої організації.' : 'We are pleased to announce the launch of our organization.'}</p>
        </article>`;
      return;
    }

    newsGrid.innerHTML = newsItems.slice().sort((a, b) => {
      const dateA = a.date ? a.date.split('.').reverse().join('') : '0';
      const dateB = b.date ? b.date.split('.').reverse().join('') : '0';
      return dateB.localeCompare(dateA);
    }).map(item => `
      <article class="news-card">
        ${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" style="width:100%;height:auto;border-radius:8px;margin-bottom:8px;">` : ''}
        <div class="news-card__tag">${item.tag || (lang === 'uk' ? 'Новина' : 'News')}</div>
        <div class="news-card__date">${item.date || ''}</div>
        <h3 class="news-card__title">${escapeHtml(item.title)}</h3>
        <p class="news-card__excerpt">${escapeHtml(item.excerpt)}</p>
        <a href="news-single.html?file=${encodeURIComponent(item.file)}&lang=${lang}" class="news-card__link">
          ${lang === 'uk' ? 'Читати далі →' : 'Read more →'}
        </a>
      </article>
    `).join('');

    observeCards();

  } catch (error) {
    console.error('Помилка завантаження новин:', error);
  }
}

// ── LOAD PROJECTS ──
let projectsEmptyHtml = null; // початковий блок «Проекти незабаром з'являться»

async function loadProjects(lang) {
  const grid = document.getElementById('projects-grid');
  if (!grid) return;

  const folder = lang === 'uk' ? 'uk/projects' : 'en/projects';

  try {
    if (projectsEmptyHtml === null) projectsEmptyHtml = grid.innerHTML;
    const projects = await loadFolder(folder);
    if (lang !== currentLang) return;
    if (projects.length === 0) {
      // цією мовою проектів немає — не лишаємо картки іншою мовою
      grid.innerHTML = projectsEmptyHtml;
      grid.querySelectorAll('[data-uk]').forEach(el => { el.textContent = el.getAttribute(`data-${lang}`); });
      return;
    }

    grid.innerHTML = projects.map(item => `
      <article class="news-card">
        ${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" style="width:100%;height:auto;border-radius:8px;margin-bottom:8px;">` : ''}
        <div class="news-card__tag">${item.direction || ''}</div>
        <div class="news-card__tag" style="background:rgba(34,197,94,0.1);color:#16a34a;">${item.status || ''}</div>
        <h3 class="news-card__title">${escapeHtml(item.title)}</h3>
        <p class="news-card__excerpt">${escapeHtml(item.excerpt)}</p>
        ${item.body ? `<a href="project-single.html?file=${encodeURIComponent(item.file)}&lang=${lang}" class="news-card__link">
          ${lang === 'uk' ? 'Детальніше →' : 'Learn more →'}
        </a>` : ''}
      </article>
    `).join('');

    observeCards();
  } catch (error) {
    console.error('Помилка завантаження проектів:', error);
  }
}

// ── LOAD PARTNERS ──
async function loadPartners() {
  const grid = document.getElementById('partners-grid');
  if (!grid) return;

  try {
    const partners = await loadFolder('partners');
    if (partners.length === 0) return;

    grid.innerHTML = partners.map(partner => `
      <div class="partner-item">
        ${partner.url
          ? `<a href="${escapeHtml(partner.url)}" target="_blank" rel="noopener">
               <img src="${escapeHtml(partner.logo)}" alt="${escapeHtml(partner.title)}" loading="lazy">
             </a>`
          : `<img src="${escapeHtml(partner.logo)}" alt="${escapeHtml(partner.title)}" loading="lazy">`
        }
      </div>
    `).join('');

  } catch (error) {
    console.error('Помилка завантаження партнерів:', error);
  }
}

// ── CONTACT FORM ──
const form = document.getElementById('contact-form');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = form.querySelector('button[type="submit"]');
  const originalText = btn.textContent;

  const formData = new FormData(form);

  try {
    const response = await fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(formData).toString()
    });
    if (!response.ok) throw new Error('Form ' + response.status);

    btn.textContent = currentLang === 'uk' ? '✓ Надіслано!' : '✓ Sent!';
    btn.style.background = '#22c55e';
    btn.style.color = '#fff';
    form.reset();

    setTimeout(() => {
      btn.textContent = originalText;
      btn.style.background = '';
      btn.style.color = '';
    }, 3000);

  } catch (error) {
    btn.textContent = currentLang === 'uk' ? '✗ Помилка. Спробуй ще.' : '✗ Error. Try again.';
    btn.style.background = '#ef4444';
    btn.style.color = '#fff';
    setTimeout(() => {
      btn.textContent = originalText;
      btn.style.background = '';
      btn.style.color = '';
    }, 3000);
  }
});

// ── INIT ──
setLang(currentLang);
observeCards();
loadPartners();
