// ── Спільне для всіх сторінок: читання записів, збережених адмінкою ──
// Адмінка переносить довгі значення на кілька рядків, тому поля читає справжній YAML-парсер (js-yaml).
function parseFrontmatter(text) {
  const match = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return null;

  let fields = null;
  if (window.jsyaml) {
    try {
      // FAILSAFE_SCHEMA: усі значення лишаються рядками, дати не перетворюються
      fields = jsyaml.load(match[1], { schema: jsyaml.FAILSAFE_SCHEMA });
    } catch (e) {
      console.warn('YAML:', e.message);
    }
  }

  // запасний варіант, якщо бібліотека не завантажилась: лише однорядкові поля
  if (!fields || typeof fields !== 'object') {
    fields = {};
    match[1].split('\n').forEach(line => {
      const [key, ...rest] = line.split(':');
      if (key && rest.length) {
        fields[key.trim()] = rest.join(':').trim().replace(/^["']|["']$/g, '');
      }
    });
  }

  fields.body = match[2].trim();
  return fields;
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
