// ── HEADER ──
const header = document.getElementById('header');
window.addEventListener('scroll', () => {
  header.classList.toggle('scrolled', window.scrollY > 30);
});

// ── BURGER ──
const burger = document.getElementById('burger');
const nav = document.getElementById('nav');
burger.addEventListener('click', () => {
  nav.classList.toggle('open');
  burger.classList.toggle('active');
});

// ── ТИП СТОРІНКИ: новина чи проект ──
const IS_PROJECT = document.body.dataset.type === 'project';
const SECTION = IS_PROJECT ? 'projects' : 'news';

const T = {
  uk: { news: 'Новина', notFound: 'Новину не знайдено', notFoundText: 'Можливо, її було видалено або переміщено.',
        error: 'Помилка завантаження', errorText: 'Спробуйте оновити сторінку.', back: '← Повернутись до новин', loading: '⏳ Завантаження...' },
  en: { news: 'News', notFound: 'News not found', notFoundText: 'It may have been removed or moved.',
        error: 'Loading error', errorText: 'Please try refreshing the page.', back: '← Back to news', loading: '⏳ Loading...' }
};

if (IS_PROJECT) {
  Object.assign(T.uk, { news: 'Проект', notFound: 'Проект не знайдено', notFoundText: 'Можливо, його було видалено або переміщено.', back: '← Повернутись до проектів' });
  Object.assign(T.en, { news: 'Project', notFound: 'Project not found', back: '← Back to projects' });
}

const params = new URLSearchParams(window.location.search);
let lang = params.get('lang') || localStorage.getItem('lang') || 'uk';
if (!T[lang]) lang = 'uk';

// ── LANGUAGE ──
function applyLang() {
  document.documentElement.lang = lang;
  localStorage.setItem('lang', lang);
  document.querySelectorAll('[data-uk]').forEach(el => {
    const text = el.getAttribute('data-' + lang);
    if (text) el.textContent = text;
  });
  document.querySelectorAll('.lang-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.lang === lang));
}

document.querySelectorAll('.lang-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.lang === lang) return;
    // записи українською та англійською — окремі файли, тож повертаємось до списку
    localStorage.setItem('lang', btn.dataset.lang);
    window.location.href = 'index.html#' + SECTION;
  });
});

// ── MARKDOWN ──
function renderMarkdown(md) {
  if (window.marked) return marked.parse(md || '');
  return (md || '').split(/\n{2,}/).map(p => '<p>' + p.replace(/</g, '&lt;') + '</p>').join('');
}

function showMessage(title, text) {
  document.getElementById('news-content').innerHTML = `
    <div class="news-single__error">
      <h2>${title}</h2>
      <p>${text}</p>
      <a href="index.html#${SECTION}" class="btn btn--primary" style="margin-top:24px">${T[lang].back}</a>
    </div>`;
}

// ── LOAD ARTICLE ──
async function findByTitle(folder, title) {
  // старі посилання вели за заголовком — підтримуємо їх
  const res = await fetch(`https://api.github.com/repos/lorry-ua/connecta-site/contents/${folder}`);
  if (!res.ok) throw new Error('GitHub API ' + res.status);
  const files = (await res.json()).filter(f => f.name.endsWith('.md'));
  for (const file of files) {
    const item = parseFrontmatter(await (await fetch(`/${folder}/${encodeURIComponent(file.name)}`)).text());
    if (item && item.title === title) return item;
  }
  return null;
}

async function loadArticle() {
  const file = params.get('file') || '';
  const folder = (lang === 'en' ? 'en/' : 'uk/') + SECTION;
  document.getElementById('news-content').innerHTML = `<div class="news-single__loading">${T[lang].loading}</div>`;

  try {
    let item = null;
    if (/^[^/\\]+\.md$/.test(file)) {
      const res = await fetch(`/${folder}/${encodeURIComponent(file)}`);
      if (res.ok) item = parseFrontmatter(await res.text());
    } else if (file) {
      item = await findByTitle(folder, file);
    }

    if (!item) {
      showMessage(T[lang].notFound, T[lang].notFoundText);
      return;
    }

    document.title = `${item.title} | ГО "Коннекта"`;
    document.getElementById('news-content').innerHTML = `
      <div class="news-single__tag">${escapeHtml(item.tag || item.direction || T[lang].news)}</div>
      ${item.status ? `<div class="news-single__tag news-single__tag--status">${escapeHtml(item.status)}</div>` : ''}
      ${item.date ? `<div class="news-single__date">${escapeHtml(item.date)}</div>` : ''}
      <h1 class="news-single__title">${escapeHtml(item.title)}</h1>
      ${item.image ? `<img class="news-single__image" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}">` : ''}
      <div class="news-single__body">${renderMarkdown(item.body)}</div>
    `;
  } catch (error) {
    console.error(error);
    showMessage(T[lang].error, T[lang].errorText);
  }
}

applyLang();
loadArticle();
