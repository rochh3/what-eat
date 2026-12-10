import { h, icon, avatar, formatKm, photo, haptic, toast, storage } from './dom.js';
import { SwipeDeck } from './swipe.js';
import { confetti } from './confetti.js';

/* global io */

const SESSION_KEY = 'what-eat:session';
const NAME_KEY = 'what-eat:name';
const PREFS_KEY = 'what-eat:prefs';
const CELEBRATED_KEY = 'what-eat:celebrated';
const appEl = document.getElementById('app');
const connBanner = document.getElementById('conn-banner');

const socket = io({ autoConnect: false });

// ---------------------------------------------------------------------------
// Vocabulario de preferencias
// ---------------------------------------------------------------------------

const PLANS = [
  { id: 'any', label: 'Ya veremos', emoji: '🤷' },
  { id: 'cook', label: 'Cocinar', emoji: '🍳' },
  { id: 'eat-out', label: 'Salir', emoji: '🍽️' },
  { id: 'delivery', label: 'Pedir', emoji: '🛵' },
];
const MOODS = [
  { id: 'any', label: 'Me da igual' },
  { id: 'sano', label: '🥗 Sano' },
  { id: 'equilibrado', label: '⚖️ Equilibrado' },
  { id: 'capricho', label: '😋 Capricho' },
];
const DIETS = [
  { id: 'vegetariana', label: 'Vegetariana', emoji: '🥕' },
  { id: 'vegana', label: 'Vegana', emoji: '🌱' },
  { id: 'sin-gluten', label: 'Sin gluten', emoji: '🌾' },
];
const BUDGETS = [
  { id: 0, label: 'Da igual' },
  { id: 1, label: '€' },
  { id: 2, label: '€€' },
  { id: 3, label: '€€€' },
];
const TIMES = [
  { id: 0, label: 'Sin prisa' },
  { id: 20, label: '≤ 20 min' },
  { id: 45, label: '≤ 45 min' },
];
const MOOD_LABEL = { sano: '🥗 Sano', equilibrado: '⚖️ Equilibrado', capricho: '😋 Capricho' };
const DIET_LABEL = { vegetariana: 'Vegetariano', vegana: 'Vegano', 'sin-gluten': 'Sin gluten' };
const euros = (n) => '€'.repeat(n || 1);

// ---------------------------------------------------------------------------
// Estado local
// ---------------------------------------------------------------------------

const defaultPrefs = () => ({ plan: 'any', mood: 'any', diet: [], budget: 0, time: 0, excluded: [] });

const ui = {
  view: 'boot', // boot | home | create | join | creating | room
  room: null, // último room:state del servidor
  session: storage.get(SESSION_KEY, null, 'session'),
  joinCode: null,
  joinInfo: null,
  categories: [],
  create: {
    prefs: { ...defaultPrefs(), ...storage.get(PREFS_KEY, {}) },
    location: null,
    radius: 2,
  },
  winnerTab: null,
  screenKey: null,
  screen: null, // { el, update?, destroy? }
  clockOffset: 0,
};

const myName = () => storage.get(NAME_KEY, '');

// ---------------------------------------------------------------------------
// Comunicación con el servidor
// ---------------------------------------------------------------------------

async function call(event, payload = {}, ms = 10_000) {
  let res;
  try {
    res = await socket.timeout(ms).emitWithAck(event, payload);
  } catch {
    throw Object.assign(new Error('No hay conexión con el servidor. Inténtalo de nuevo.'), { code: 'TIMEOUT' });
  }
  if (!res || !res.ok) {
    throw Object.assign(new Error(res?.message || 'Algo ha fallado'), { code: res?.error || 'UNKNOWN' });
  }
  return res;
}

async function api(path) {
  const res = await fetch(path, { headers: { Accept: 'application/json' } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Error de red'), { status: res.status });
  return data;
}

function saveSession(res) {
  ui.session = { code: res.code, playerId: res.playerId, token: res.token };
  storage.set(SESSION_KEY, ui.session, 'session');
  history.replaceState(null, '', `/r/${res.code}`);
}

function clearSession() {
  ui.session = null;
  ui.room = null;
  storage.remove(SESSION_KEY, 'session');
}

function goHome({ replaceUrl = true } = {}) {
  clearSession();
  ui.joinCode = null;
  ui.joinInfo = null;
  if (replaceUrl) history.replaceState(null, '', '/');
  setView('home');
}

socket.on('connect', async () => {
  connBanner.hidden = true;
  if (ui.session) {
    try {
      await call('room:resume', ui.session);
    } catch (err) {
      const code = ui.session.code;
      clearSession();
      toast(err.code === 'SESSION_EXPIRED' ? 'Esa sala ya no existe o tu sesión caducó' : err.message, { type: 'error' });
      openJoin(code, { silent: true });
    }
  }
});

socket.on('disconnect', () => {
  if (ui.view === 'room' || ui.view === 'creating') connBanner.hidden = false;
});

socket.on('room:state', (state) => {
  ui.clockOffset = state.serverTime - Date.now();
  const prev = ui.room;
  ui.room = state;
  if (ui.view !== 'room') ui.view = 'room';
  if (prev && prev.phase !== state.phase && state.phase === 'swiping') haptic(20);
  render();
});

socket.on('room:event', (ev) => {
  const messages = {
    'player:joined': `${ev.name} se ha unido`,
    'player:left': `${ev.name} ha salido de la sala`,
    'player:offline': `${ev.name} se ha desconectado`,
    'player:back': `${ev.name} ha vuelto`,
    'player:timeout': `${ev.name} no ha vuelto y ha salido de la sala`,
    'host:changed': `${ev.name} es ahora quien decide`,
  };
  if (messages[ev.type]) toast(messages[ev.type], { iconName: ev.type === 'host:changed' ? 'crown' : 'users' });
});

socket.on('session:replaced', () => {
  clearSession();
  toast('Has abierto esta sala en otra pestaña', { type: 'error', ms: 5000 });
  setView('home');
});

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------

function setView(view) {
  ui.view = view;
  render();
}

function mount(key, build) {
  if (ui.screenKey === key && ui.screen) {
    ui.screen.update?.(ui.room);
    return;
  }
  ui.screen?.destroy?.();
  ui.screenKey = key;
  ui.screen = build();
  appEl.replaceChildren(ui.screen.el);
  window.scrollTo({ top: 0 });
}

function render() {
  switch (ui.view) {
    case 'boot':
      return;
    case 'home':
      return mount('home', HomeScreen);
    case 'create':
      return mount('create', CreateScreen);
    case 'join':
      return mount(`join:${ui.joinCode}`, JoinScreen);
    case 'creating':
      return mount('creating', CreatingScreen);
    case 'room':
      return renderRoom();
  }
}

function renderRoom() {
  const s = ui.room;
  if (!s) return;
  const host = s.you?.isHost ? 'host' : 'guest';
  switch (s.phase) {
    case 'lobby':
      return mount('lobby', LobbyScreen);
    case 'countdown':
      return mount(`countdown:${s.round}`, CountdownScreen);
    case 'swiping':
      return s.you?.isParticipant ? mount('swiping', SwipeScreen) : mount(`spectator:${s.round}`, SpectatorScreen);
    case 'results':
      return mount(`results:${s.round}:${host}`, ResultsScreen);
    case 'tournament':
      return mount(`tournament:${s.round}`, TournamentScreen);
    case 'winner':
      // Se celebra una sola vez por ganador (aunque se recargue la página).
      if (storage.get(CELEBRATED_KEY, null, 'session') !== s.winner.at) {
        storage.set(CELEBRATED_KEY, s.winner.at, 'session');
        ui.winnerTab = null;
        if (s.winner.reason === 'tournament') showMatchOverlay(s.winner.item);
        else setTimeout(() => confetti({ count: 140 }), 250);
      }
      return mount(`winner:${s.winner.at}:${host}`, WinnerScreen);
  }
}

// ---------------------------------------------------------------------------
// Piezas comunes
// ---------------------------------------------------------------------------

function Brand() {
  return h('a', { class: 'brand', href: '/', 'aria-label': 'what·eat, inicio', onclick: (e) => {
    e.preventDefault();
    if (ui.view === 'room') return leaveRoom();
    goHome();
  } }, h('span', { class: 'brand-mark' }), h('span', null, 'what', h('b', null, '·'), 'eat'));
}

function TopBar(...right) {
  return h('header', { class: 'topbar' }, Brand(), h('div', { class: 'row' }, ...right));
}

function LeaveButton() {
  return h('button', { class: 'icon-btn', 'aria-label': 'Salir de la sala', title: 'Salir de la sala', onclick: leaveRoom }, icon('logout'));
}

async function leaveRoom() {
  if (!confirm('¿Seguro que quieres salir de la sala?')) return;
  try {
    await call('room:leave');
  } catch {
    /* aunque falle, salimos localmente */
  }
  goHome();
}

function withLoading(button, fn) {
  return async (...args) => {
    if (button.disabled) return;
    const original = [...button.childNodes];
    button.disabled = true;
    button.replaceChildren(h('span', { class: 'spinner' }));
    try {
      await fn(...args);
    } catch (err) {
      toast(err.message, { type: 'error' });
    } finally {
      if (button.isConnected) {
        button.disabled = false;
        button.replaceChildren(...original);
      }
    }
  };
}

function nameField(id) {
  return h('div', { class: 'field' },
    h('label', { class: 'sr-only', for: id }, 'Tu nombre'),
    h('input', { id, class: 'input', placeholder: 'Tu nombre', maxlength: 24, autocomplete: 'given-name', value: myName(), enterkeyhint: 'go' }));
}

function readName(input) {
  const name = input.value.trim().replace(/\s+/g, ' ');
  if (!name) {
    input.focus();
    throw new Error('Escribe tu nombre para que los demás sepan quién eres');
  }
  storage.set(NAME_KEY, name);
  return name;
}

/** Control segmentado (una opción). */
function Segmented(options, value, onChange, { label, cls = '' } = {}) {
  const el = h('div', { class: `seg ${cls}`, role: 'radiogroup', 'aria-label': label });
  const paint = (current) => {
    el.replaceChildren(...options.map((o) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': String(o.id === current), class: 'seg-btn',
      onclick: () => { paint(o.id); onChange(o.id); haptic(6); },
    }, o.emoji ? h('span', { class: 'seg-emoji' }, o.emoji) : null, o.label)));
  };
  paint(value);
  return el;
}

/** Chips de selección múltiple. `negative` = estilo tachado (para exclusiones). */
function ChipSet(options, selected, onToggle, { negative = false } = {}) {
  const el = h('div', { class: 'chips' });
  el.replaceChildren(...options.map((o) => h('button', {
    type: 'button', class: `chip ${negative ? 'chip-neg' : 'chip-pos'}`, 'aria-pressed': String(selected.includes(o.id)),
    onclick: (e) => {
      const on = onToggle(o.id);
      e.currentTarget.setAttribute('aria-pressed', String(on));
      haptic(6);
    },
  }, o.emoji ? h('span', { class: 'emoji' }, o.emoji) : null, o.label)));
  return el;
}

const DAYS = { Mo: 'Lu', Tu: 'Ma', We: 'Mi', Th: 'Ju', Fr: 'Vi', Sa: 'Sá', Su: 'Do', PH: 'festivos' };

/** "Mo-Fr 13:00-16:00; Su off" → "Lu-Vi 13:00-16:00 · Do cerrado" */
function formatHours(raw) {
  if (!raw) return null;
  if (raw.trim() === '24/7') return 'Abierto 24 horas';
  return raw
    .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, (d) => DAYS[d])
    .replace(/\boff\b/gi, 'cerrado')
    .replace(/\s*;\s*/g, ' · ');
}

function mapsLinks(r) {
  if (r.source === 'demo') return null;
  const dest = `${r.lat},${r.lng}`;
  return {
    directions: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`,
    search: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.address ? `${r.name}, ${r.address}` : dest)}`,
  };
}

function dishTags(d) {
  return [
    MOOD_LABEL[d.mood],
    euros(d.price),
    ...d.diet.map((x) => DIET_LABEL[x]).filter((x) => !(x === 'Vegetariano' && d.diet.includes('vegana'))),
  ].filter(Boolean);
}

function photoCredit(credit) {
  if (!credit) return null;
  return h('a', { class: 'card-credit', href: credit.source, target: '_blank', rel: 'noopener noreferrer' },
    `Foto: ${credit.author || 'Wikimedia Commons'} · ${credit.license}`);
}

/** Selector de zona: ubicación del navegador o búsqueda (Nominatim). */
function LocationPicker({ value, radius, onChange, showRadius = true }) {
  let location = value;
  let currentRadius = radius;
  const box = h('div');
  const searchInput = h('input', { class: 'input input-icon', placeholder: 'Barrio, calle o ciudad', 'aria-label': 'Buscar zona', enterkeyhint: 'search', autocomplete: 'off' });
  const searchBtn = h('button', { class: 'btn btn-auto', type: 'submit', 'aria-label': 'Buscar' }, icon('search'));
  const searchForm = h('form', { class: 'join-row' }, h('div', { class: 'field grow' }, icon('pin'), searchInput), searchBtn);
  const resultsBox = h('div');
  const locateBtn = h('button', { class: 'btn', type: 'button' }, icon('locate'), 'Usar mi ubicación');
  const insecure = !window.isSecureContext;

  const emit = () => onChange(location, currentRadius);

  function paint() {
    if (location) {
      box.replaceChildren(h('div', { class: 'loc-chosen' }, icon('pin'),
        h('div', { class: 'grow' }, h('strong', null, location.label), h('span', null, 'Buscaremos restaurantes alrededor')),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Cambiar zona', onclick: () => { location = null; paint(); emit(); } }, icon('x'))));
    } else {
      box.replaceChildren(...[
        insecure ? h('p', { class: 'tiny faint' }, 'La ubicación automática necesita HTTPS: busca tu zona a mano.') : locateBtn,
        insecure ? null : h('div', { class: 'or-sep' }, 'o busca una zona'),
        searchForm, resultsBox,
      ].filter(Boolean));
    }
  }

  locateBtn.addEventListener('click', withLoading(locateBtn, async () => {
    const pos = await new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('Tu navegador no permite obtener la ubicación'));
      navigator.geolocation.getCurrentPosition(resolve, (err) => {
        reject(new Error(err.code === 1 ? 'Has denegado el permiso de ubicación. Busca tu zona a mano.' : 'No hemos podido obtener tu ubicación. Busca tu zona a mano.'));
      }, { enableHighAccuracy: false, timeout: 12_000, maximumAge: 300_000 });
    });
    const { latitude: lat, longitude: lng } = pos.coords;
    let label = 'Tu ubicación';
    try {
      label = (await api(`/api/reverse?lat=${lat}&lng=${lng}`)).label || label;
    } catch { /* etiqueta genérica */ }
    location = { lat, lng, label };
    paint();
    emit();
  }));

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    if (q.length < 2) return searchInput.focus();
    withLoading(searchBtn, async () => {
      const results = await api(`/api/geocode?q=${encodeURIComponent(q)}`);
      if (!results.length) {
        resultsBox.replaceChildren(h('p', { class: 'small muted' }, 'No encontramos ese sitio. Prueba con otro nombre.'));
        return;
      }
      resultsBox.replaceChildren(h('div', { class: 'loc-results' }, results.map((r) =>
        h('button', { type: 'button', onclick: () => { location = { lat: r.lat, lng: r.lng, label: r.label }; paint(); emit(); } },
          icon('pin'), h('span', { class: 'grow' }, r.label, h('small', null, r.detail))))));
    })();
  });

  let radiusEl = null;
  if (showRadius) {
    const radiusValue = h('span', { class: 'value' });
    const range = h('input', { type: 'range', class: 'range', min: 0.5, max: 5, step: 0.5, value: currentRadius, 'aria-label': 'Distancia máxima' });
    const paintRange = () => {
      currentRadius = Number(range.value);
      radiusValue.textContent = formatKm(currentRadius);
      range.style.setProperty('--fill', `${((currentRadius - 0.5) / 4.5) * 100}%`);
    };
    range.addEventListener('input', paintRange);
    range.addEventListener('change', emit);
    paintRange();
    radiusEl = h('div', null,
      h('div', { class: 'section-head', style: { 'margin-top': '18px', 'margin-bottom': '4px' } }, h('h3', null, 'Distancia máxima'), radiusValue),
      range, h('div', { class: 'range-scale' }, h('span', null, '500 m'), h('span', null, '5 km')));
  }

  paint();
  return h('div', null, box, radiusEl);
}

// ---------------------------------------------------------------------------
// Pantalla: inicio
// ---------------------------------------------------------------------------

function HomeScreen() {
  const codeInput = h('input', {
    class: 'input input-code', placeholder: 'CÓDIGO', maxlength: 6, autocomplete: 'off', autocapitalize: 'characters',
    spellcheck: false, 'aria-label': 'Código de sala', enterkeyhint: 'go',
  });
  const joinBtn = h('button', { class: 'btn btn-auto', type: 'submit' }, 'Entrar', icon('arrow-right'));
  const form = h('form', { class: 'join-row' }, codeInput, joinBtn);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = codeInput.value.trim().toUpperCase();
    if (code.length < 4) {
      codeInput.focus();
      return toast('Escribe el código que te han pasado', { type: 'error' });
    }
    withLoading(joinBtn, () => openJoin(code))();
  });

  const el = h('section', { class: 'screen' },
    h('header', { class: 'topbar' }, Brand()),
    h('div', { class: 'hero' },
      h('h1', { class: 'display' }, '¿Qué ', h('em', null, 'comemos'), ' hoy?'),
      h('p', { class: 'subtitle' }, 'Deslizad platos en grupo, enfrentad a los favoritos en un torneo y, con el campeón, decidid si cocinarlo, salir a comerlo o pedirlo.')),
    h('div', { class: 'how' },
      h('div', null, h('b', null, '🎛️'), 'Elegid dieta, antojo y presupuesto'),
      h('div', null, h('b', null, '🏆'), 'Swipe y torneo entre favoritos'),
      h('div', null, h('b', null, '🍳'), 'Receta, restaurante o a domicilio')),
    h('div', { class: 'stack' },
      h('button', { class: 'btn btn-primary', onclick: () => setView('create') }, icon('sparkles'), 'Crear una sala'),
      h('div', { class: 'or-sep' }, '¿Te han invitado?'),
      form),
    h('div', { class: 'spacer' }),
    h('p', { class: 'footer-note' }, 'Restaurantes © ',
      h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, 'OpenStreetMap'),
      ' · Más recetas: ', h('a', { href: 'https://www.themealdb.com', target: '_blank', rel: 'noopener' }, 'TheMealDB'),
      ' · Fotos: Unsplash y Wikimedia Commons'));
  return { el };
}

// ---------------------------------------------------------------------------
// Pantalla: crear sala (preferencias)
// ---------------------------------------------------------------------------

function CreateScreen() {
  const c = ui.create;
  const p = c.prefs;
  const name = nameField('create-name');
  const nameInput = name.querySelector('input');
  const savePrefs = () => storage.set(PREFS_KEY, p);

  const timeBlock = h('div');
  const paintTime = () => {
    timeBlock.replaceChildren(...(p.plan === 'cook' ? [
      h('div', { class: 'section-head sub' }, h('h3', null, '¿Cuánto tiempo para cocinar?')),
      Segmented(TIMES, p.time, (v) => { p.time = v; savePrefs(); }, { label: 'Tiempo' }),
    ] : []));
  };
  paintTime();

  const locHint = h('p', { class: 'tiny faint loc-hint' });
  const paintLocHint = () => {
    locHint.textContent = p.plan === 'eat-out' || p.plan === 'delivery'
      ? 'Recomendado: la usaremos para buscar restaurantes que tengan el plato ganador.'
      : 'Opcional: sólo hace falta si al final queréis salir o pedir. También podéis ponerla luego.';
  };
  paintLocHint();

  const chips = h('div');
  const paintChips = () => chips.replaceChildren(ChipSet(ui.categories, p.excluded, (id) => {
    const i = p.excluded.indexOf(id);
    if (i >= 0) p.excluded.splice(i, 1); else p.excluded.push(id);
    savePrefs();
    return p.excluded.includes(id);
  }, { negative: true }));
  if (ui.categories.length) paintChips();
  else loadCategories().then(paintChips);

  const createBtn = h('button', { class: 'btn btn-primary' }, 'Crear sala', icon('arrow-right'));
  createBtn.addEventListener('click', async () => {
    let nameValue;
    try {
      nameValue = readName(nameInput);
    } catch (err) {
      return toast(err.message, { type: 'error' });
    }
    setView('creating');
    try {
      const res = await call('room:create', { name: nameValue, prefs: p, location: c.location, radiusKm: c.radius }, 20_000);
      saveSession(res);
    } catch (err) {
      toast(err.message, { type: 'error' });
      setView('create');
    }
  });

  const el = h('section', { class: 'screen' },
    TopBar(h('button', { class: 'btn btn-ghost btn-sm', onclick: () => setView('home') }, icon('arrow-left'), 'Volver')),
    h('div', { class: 'stack-lg' },
      h('div', null, h('h1', { class: 'title' }, 'Nueva sala'), h('p', { class: 'subtitle' }, 'Contadnos qué os apetece y os proponemos platos.')),
      h('div', { class: 'panel' }, h('div', { class: 'section-head' }, h('h3', null, '¿Cómo te llamas?')), name),
      h('div', { class: 'panel' },
        h('div', { class: 'section-head' }, h('h3', null, '¿Qué plan tenéis?')),
        Segmented(PLANS, p.plan, (v) => { p.plan = v; savePrefs(); paintTime(); paintLocHint(); }, { label: 'Plan', cls: 'seg-grid' }),
        timeBlock),
      h('div', { class: 'panel' },
        h('div', { class: 'section-head' }, h('h3', null, 'Dieta'), h('span', { class: 'tiny faint' }, 'Nunca se relaja')),
        ChipSet(DIETS, p.diet, (id) => {
          const i = p.diet.indexOf(id);
          if (i >= 0) p.diet.splice(i, 1); else p.diet.push(id);
          savePrefs();
          return p.diet.includes(id);
        }),
        h('div', { class: 'section-head sub' }, h('h3', null, '¿Qué os pide el cuerpo?')),
        Segmented(MOODS, p.mood, (v) => { p.mood = v; savePrefs(); }, { label: 'Antojo' }),
        h('div', { class: 'section-head sub' }, h('h3', null, 'Presupuesto')),
        Segmented(BUDGETS, p.budget, (v) => { p.budget = v; savePrefs(); }, { label: 'Presupuesto' })),
      h('div', { class: 'panel' },
        h('div', { class: 'section-head' }, h('h3', null, '¿Algo que hoy NO os apetezca?'), h('span', { class: 'tiny faint' }, 'Opcional')),
        chips),
      h('div', { class: 'panel' },
        h('div', { class: 'section-head' }, h('h3', null, 'Zona para restaurantes')),
        locHint,
        LocationPicker({ value: c.location, radius: c.radius, onChange: (loc, r) => { c.location = loc; c.radius = r; } }))),
    h('div', { class: 'sticky-actions stack' }, createBtn));
  return { el };
}

async function loadCategories() {
  try {
    ui.categories = await api('/api/categories');
  } catch {
    ui.categories = [];
  }
}

function CreatingScreen() {
  const el = h('section', { class: 'screen' },
    h('header', { class: 'topbar' }, Brand()),
    h('div', { class: 'searching' },
      h('div', { class: 'radar' }, h('span'), h('span'), h('span'), h('div', { class: 'emoji' }, '🍽️')),
      h('h2', { class: 'title' }, 'Preparando la sala'),
      h('p', { class: 'subtitle' }, 'Eligiendo platos para vosotros…')));
  return { el };
}

// ---------------------------------------------------------------------------
// Pantalla: unirse con código
// ---------------------------------------------------------------------------

async function openJoin(code, { silent = false } = {}) {
  try {
    ui.joinInfo = await api(`/api/rooms/${encodeURIComponent(code)}`);
    ui.joinCode = ui.joinInfo.code;
    history.replaceState(null, '', `/r/${ui.joinCode}`);
    setView('join');
  } catch (err) {
    if (!silent) toast(err.status === 404 ? 'No existe ninguna sala con ese código' : err.message, { type: 'error' });
    goHome();
  }
}

function PrefsSummary(prefs, extra = []) {
  if (!prefs) return null;
  const items = [];
  const plan = PLANS.find((x) => x.id === prefs.plan);
  if (plan && plan.id !== 'any') items.push(`${plan.emoji} ${plan.label}`);
  prefs.diet.forEach((d) => items.push(`${DIETS.find((x) => x.id === d)?.emoji} ${DIET_LABEL[d]}`));
  if (prefs.mood !== 'any') items.push(MOOD_LABEL[prefs.mood]);
  if (prefs.budget) items.push(`Hasta ${euros(prefs.budget)}`);
  if (prefs.time && prefs.plan === 'cook') items.push(`⏱ ≤ ${prefs.time} min`);
  if (prefs.excluded.length) items.push(`🚫 ${prefs.excluded.length} ${prefs.excluded.length === 1 ? 'cocina' : 'cocinas'}`);
  const all = [...items, ...extra];
  if (!all.length) all.push('✨ Sin restricciones');
  return h('div', { class: 'pref-pills' }, all.map((t) => h('span', null, t)));
}

function JoinScreen() {
  const info = ui.joinInfo;
  const name = nameField('join-name');
  const input = name.querySelector('input');
  const btn = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Entrar a la sala', icon('arrow-right'));
  const form = h('form', { class: 'stack' }, name, btn);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    withLoading(btn, async () => {
      const res = await call('room:join', { code: ui.joinCode, name: readName(input) });
      saveSession(res);
    })();
  });
  const started = info.phase !== 'lobby';
  const el = h('section', { class: 'screen' },
    TopBar(),
    h('div', { class: 'hero' },
      h('p', { class: 'label' }, `Sala ${info.code}`),
      h('h1', { class: 'display' }, info.host ? [h('em', null, info.host), ' te invita a decidir qué comer'] : 'Te han invitado'),
      h('div', { class: 'meta-line', style: { 'margin-top': '14px' } },
        h('span', null, icon('users'), `${info.players} ${info.players === 1 ? 'persona' : 'personas'} dentro`),
        info.label ? h('span', null, icon('pin'), info.label) : null),
      h('div', { style: { 'margin-top': '14px' } }, PrefsSummary(info.prefs))),
    started ? h('div', { class: 'notice' }, icon('info'), h('span', null, 'La votación ya ha empezado: entrarás en la siguiente ronda.')) : null,
    h('div', { class: 'spacer' }),
    form,
    h('button', { class: 'btn btn-ghost btn-sm', style: { 'align-self': 'center', 'margin-top': '8px' }, onclick: () => goHome() }, 'Crear mi propia sala'));
  setTimeout(() => (input.value ? btn.focus() : input.focus()), 50);
  return { el };
}

// ---------------------------------------------------------------------------
// Pantalla: sala de espera
// ---------------------------------------------------------------------------

// Base de los enlaces de invitación: el servidor la cambia por la IP de la red si estás en localhost.
let shareOrigin = location.origin;
api('/api/share-base').then((r) => { if (r && r.base) shareOrigin = r.base; }).catch(() => {});

function roomLink(code) {
  return `${shareOrigin}/r/${code}`;
}

async function shareRoom(code) {
  const url = roomLink(code);
  if (navigator.share) {
    try {
      await navigator.share({ title: 'what·eat', text: `¡Ayúdame a decidir qué comemos! Entra en la sala ${code}:`, url });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  await copy(url, 'Enlace copiado');
}

async function copy(text, okMessage) {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMessage, { iconName: 'check' });
  } catch {
    prompt('Copia el enlace:', text);
  }
}

function LobbyScreen() {
  const s0 = ui.room;
  const playersEl = h('div', { class: 'players' });
  const actions = h('div', { class: 'sticky-actions stack' });
  const metaWrap = h('div', { class: 'stack' });

  function update(s) {
    const extra = [`🍽️ ${s.poolSize} platos`];
    if (s.settings.location) extra.push(`📍 ${s.settings.location.label}`);
    metaWrap.replaceChildren(...[
      PrefsSummary(s.settings.prefs, extra),
      s.notice ? h('div', { class: 'notice' }, icon('info'), h('span', null, s.notice)) : null,
    ].filter(Boolean));
    playersEl.replaceChildren(...[
      ...s.players.map((p) => h('div', { class: `player ${p.connected ? '' : 'offline'}` },
        avatar(p),
        h('span', { class: 'name' }, p.name, p.id === s.you.id ? h('span', { class: 'you' }, '(tú)') : null),
        p.isHost ? h('span', { class: 'badge badge-host' }, icon('crown'), 'Anfitrión') : null,
        !p.connected ? h('span', { class: 'badge badge-off' }, 'Desconectado') : null)),
      s.players.length < 8 ? h('div', { class: 'player player-slot' }, s.players.length < 2 ? 'Esperando a que entre alguien más…' : 'Puede entrar más gente') : null,
    ].filter(Boolean));

    const online = s.players.filter((p) => p.connected).length;
    if (s.you.isHost) {
      const btn = h('button', { class: 'btn btn-primary', disabled: online < 2 },
        online < 2 ? 'Necesitáis ser al menos 2' : [`Empezar con ${online}`, icon('arrow-right')]);
      btn.addEventListener('click', withLoading(btn, () => call('game:start')));
      actions.replaceChildren(btn);
    } else {
      const host = s.players.find((p) => p.isHost);
      actions.replaceChildren(h('div', { class: 'btn', 'aria-live': 'polite' }, h('span', { class: 'spinner spinner-sm' }), `Esperando a que ${host ? host.name : 'el anfitrión'} empiece`));
    }
  }

  const el = h('section', { class: 'screen' },
    TopBar(LeaveButton()),
    h('div', { class: 'stack-lg' },
      h('div', { class: 'panel code-card' },
        h('p', { class: 'label' }, 'Código de la sala'),
        h('div', { class: 'room-code', 'aria-label': `Código ${s0.code.split('').join(' ')}` }, s0.code),
        h('div', { class: 'qr' }, h('img', { src: `/api/rooms/${s0.code}/qr.svg`, alt: 'Código QR para entrar en la sala', width: 148, height: 148 })),
        h('p', { class: 'tiny faint' }, 'Escanéalo o comparte el enlace'),
        h('div', { class: 'share-row' },
          h('button', { class: 'btn btn-sm', style: { width: '100%' }, onclick: () => shareRoom(s0.code) }, icon('share'), 'Invitar'),
          h('button', { class: 'btn btn-sm', style: { width: '100%' }, onclick: () => copy(roomLink(s0.code), 'Enlace copiado') }, icon('copy'), 'Copiar enlace'))),
      metaWrap,
      h('div', null, h('p', { class: 'label', style: { 'margin-bottom': '10px' } }, 'En la sala'), playersEl)),
    actions);
  update(s0);
  return { el, update };
}

// ---------------------------------------------------------------------------
// Pantalla: cuenta atrás
// ---------------------------------------------------------------------------

function CountdownScreen() {
  let num = h('div', { class: 'countdown-num' });
  const el = h('section', { class: 'screen' },
    h('div', { class: 'countdown' },
      h('p', { class: 'label' }, '¡Preparados!'), num,
      h('p', { class: 'subtitle' }, 'Derecha si te apetece, izquierda si no.')));
  let last = null;
  const tick = () => {
    const s = ui.room;
    if (!s || !s.countdownEndsAt) return;
    const left = Math.max(1, Math.ceil((s.countdownEndsAt - (Date.now() + ui.clockOffset)) / 1000));
    if (left !== last) {
      last = left;
      // Nodo nuevo en cada número para reiniciar la animación CSS.
      const fresh = h('div', { class: 'countdown-num' }, String(left));
      num.replaceWith(fresh);
      num = fresh;
      haptic(10);
    }
  };
  tick();
  const timer = setInterval(tick, 100);
  return { el, destroy: () => clearInterval(timer) };
}

// ---------------------------------------------------------------------------
// Pantalla: swipe de platos
// ---------------------------------------------------------------------------

function ProgressStrip(s) {
  return h('div', { class: 'progress-strip', 'aria-label': 'Progreso del grupo' },
    s.players.filter((p) => p.participating).map((p) => {
      const pct = s.deckSize ? Math.round((p.progress / s.deckSize) * 100) : 0;
      return h('div', { class: `pp ${pct >= 100 ? 'done' : ''}`, title: `${p.name}: ${p.progress}/${s.deckSize}` },
        h('div', { class: 'pp-ring', style: { '--p': String(pct), '--c': p.color } }, avatar(p)),
        h('span', { class: 'pp-name' }, pct >= 100 ? '✓ Listo' : p.id === s.you.id ? 'Tú' : p.name));
    }));
}

function DishCard(d) {
  return h('article', { class: 'card', dataset: { id: d.id }, 'aria-label': d.name },
    h('div', { class: 'card-photo' }, photo(d.image, d.emoji)),
    h('div', { class: 'card-top' },
      h('span', { class: 'pill' }, d.category.emoji, ' ', d.category.label),
      h('span', { class: 'pill' }, icon('clock'), `${d.time} min`)),
    h('div', { class: 'stamp stamp-like' }, 'Sí'),
    h('div', { class: 'stamp stamp-nope' }, 'Nop'),
    h('div', { class: 'card-body' },
      h('h2', { class: 'card-name' }, d.name),
      h('p', { class: 'card-desc' }, d.desc),
      h('div', { class: 'card-tags' }, dishTags(d).map((t) => h('span', null, t))),
      photoCredit(d.credit)));
}

function SwipeScreen() {
  const deckEl = h('div', { class: 'deck' });
  const stripWrap = h('div');
  const roundPill = h('span', { class: 'round-pill' });
  const counter = h('span', { class: 'round-pill' });
  const body = h('div', { class: 'game' });
  const waiting = h('div', { class: 'waiting-others' });

  const undoBtn = h('button', { class: 'action action-sm', 'aria-label': 'Deshacer', title: 'Deshacer (Z)' }, icon('undo'));
  const nopeBtn = h('button', { class: 'action action-lg action-nope', 'aria-label': 'No me apetece', title: 'No (←)' }, icon('x'));
  const likeBtn = h('button', { class: 'action action-lg action-like', 'aria-label': 'Me apetece', title: 'Sí (→)' }, icon('heart'));
  const actionsEl = h('div', null,
    h('div', { class: 'actions' }, undoBtn, nopeBtn, likeBtn, h('span', { class: 'action-spacer', 'aria-hidden': 'true' })),
    h('p', { class: 'kbd-hint' }, h('kbd', null, '←'), ' no · ', h('kbd', null, '→'), ' sí · ', h('kbd', null, 'Z'), ' deshacer'));

  let deckRound = null;
  let localCursor = 0;
  let pending = 0;

  const deck = new SwipeDeck(deckEl, {
    renderCard: DishCard,
    onSettled: () => updateChrome(ui.room),
    onSwipe: async (item, liked) => {
      localCursor += 1;
      pending += 1;
      haptic(liked ? [10, 30, 10] : 10);
      updateChrome(ui.room);
      try {
        await call('swipe', { itemId: item.id, liked });
      } catch (err) {
        if (err.code !== 'BAD_PHASE') toast(err.message, { type: 'error' });
        pending = 0;
        resync(ui.room, true);
        return;
      } finally {
        pending = Math.max(0, pending - 1);
      }
    },
  });

  function resync(s, animate) {
    localCursor = s.cursor;
    deck.setItems(s.deck.slice(s.cursor), { animate });
    updateChrome(s);
  }

  function updateChrome(s) {
    if (!s || s.phase !== 'swiping') return;
    // Mientras la última carta sale volando no cambiamos a la vista de espera.
    const finished = localCursor >= s.deckSize && !deck.busy;
    roundPill.textContent = `Tanda ${s.round}`;
    counter.textContent = `${Math.min(localCursor + 1, s.deckSize)}/${s.deckSize}`;
    counter.hidden = finished;
    stripWrap.replaceChildren(ProgressStrip(s));
    undoBtn.disabled = localCursor === 0;
    if (finished) {
      const missing = s.players.filter((p) => p.participating && p.progress < s.deckSize);
      waiting.replaceChildren(
        h('div', { class: 'big-emoji' }, '⏳'),
        h('h2', { class: 'title' }, '¡Hecho!'),
        h('p', { class: 'subtitle' }, missing.length
          ? `Esperando a ${missing.map((p) => p.name).join(', ')}…`
          : 'Calculando resultados…'),
        h('button', { class: 'btn btn-sm', disabled: localCursor === 0, onclick: undo }, icon('undo'), 'Deshacer el último'));
      body.replaceChildren(waiting);
    } else if (!body.contains(deckEl)) {
      body.replaceChildren(deckEl, actionsEl);
    }
  }

  async function undo() {
    if (localCursor === 0 || pending > 0) return;
    try {
      await call('swipe:undo');
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }

  undoBtn.addEventListener('click', undo);
  nopeBtn.addEventListener('click', () => deck.swipe(false));
  likeBtn.addEventListener('click', () => deck.swipe(true));

  const onKey = (e) => {
    if (e.target.closest('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); deck.swipe(true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); deck.swipe(false); }
    else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); undo(); }
  };
  document.addEventListener('keydown', onKey);

  function update(s) {
    if (s.round !== deckRound) {
      deckRound = s.round;
      pending = 0;
      body.replaceChildren(deckEl, actionsEl);
      resync(s, true);
      return;
    }
    if (pending === 0 && s.cursor !== localCursor) {
      const wasFinished = localCursor >= s.deckSize;
      resync(s, true);
      if (wasFinished && s.cursor < s.deckSize) body.replaceChildren(deckEl, actionsEl);
      return;
    }
    updateChrome(s);
  }

  const el = h('section', { class: 'screen' },
    TopBar(roundPill, counter, LeaveButton()),
    stripWrap,
    body);
  update(ui.room);
  return { el, update, destroy: () => document.removeEventListener('keydown', onKey) };
}

function SpectatorScreen() {
  const strip = h('div');
  const update = (s) => strip.replaceChildren(ProgressStrip(s));
  const el = h('section', { class: 'screen' },
    TopBar(LeaveButton()),
    strip,
    h('div', { class: 'waiting-others' },
      h('div', { class: 'big-emoji' }, '🍿'),
      h('h2', { class: 'title' }, 'Ronda en marcha'),
      h('p', { class: 'subtitle' }, 'Has llegado a mitad de ronda. Entrarás en la siguiente votación.')));
  update(ui.room);
  return { el, update };
}

// ---------------------------------------------------------------------------
// Pantalla: resultados
// ---------------------------------------------------------------------------

function ResultsScreen() {
  const s = ui.room;
  const isHost = s.you.isHost;
  const host = s.players.find((p) => p.isHost);
  const results = s.results;
  const maxVotes = results[0]?.votes ?? 0;
  const candidates = results.filter((r) => r.votes > 0).length;
  const playerByName = new Map(s.players.map((p) => [p.name, p]));
  const medals = ['🥇', '🥈', '🥉'];
  // Ranking denso: los empatados comparten medalla.
  const levels = [...new Set(results.map((r) => r.votes))].sort((a, b) => b - a);
  const rankOf = (votes) => levels.indexOf(votes);

  const pick = (r) => async () => {
    if (!confirm(`¿Elegir «${r.item.name}»?`)) return;
    try {
      await call('results:pick', { itemId: r.item.id });
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  };

  const list = h('div', { class: 'results' }, results.map((r, i) => {
    const tag = isHost ? 'button' : 'div';
    const bar = h('i');
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = `${r.total ? (r.votes / r.total) * 100 : 0}%`; }));
    return h(tag, {
      class: `result ${r.votes > 0 && r.votes === maxVotes ? 'top' : ''} ${r.votes === 0 ? 'zero' : ''}`,
      style: { 'animation-delay': `${i * 45}ms` },
      onclick: isHost ? pick(r) : null,
      type: isHost ? 'button' : null,
    },
      r.votes > 0 && rankOf(r.votes) < 3 ? h('span', { class: 'medal' }, medals[rankOf(r.votes)]) : null,
      h('div', { class: 'result-img' }, photo(r.item.thumb || r.item.image, r.item.emoji)),
      h('div', { class: 'result-main' },
        h('div', { class: 'result-name' }, h('span', { class: 'rn' }, r.item.name), r.unanimous ? h('span', { class: 'match-tag' }, '💘 Match') : null),
        h('div', { class: 'result-cat' }, `${r.item.category.emoji} ${r.item.category.label} · ${r.item.time} min · ${euros(r.item.price)}`),
        h('div', { class: 'bar' }, bar),
        r.likedBy.length ? h('div', { class: 'result-likers' }, r.likedBy.map((n) => avatar(playerByName.get(n) || { name: n, color: '#777' }, 'xs'))) : null),
      h('div', { class: 'result-votes' }, h('strong', null, String(r.votes)), h('span', null, `de ${r.total}`)));
  }));

  let actions;
  if (isHost) {
    const finalBtn = h('button', { class: 'btn btn-primary' }, icon('trophy'),
      candidates > 1 ? `Empezar el torneo (${Math.min(8, candidates)} platos)` : `Elegir «${results[0].item.name}»`);
    finalBtn.addEventListener('click', withLoading(finalBtn, () => call('tournament:start')));
    const randomBtn = h('button', { class: 'btn' }, icon('dice'), 'Al azar');
    randomBtn.addEventListener('click', withLoading(randomBtn, () => call('results:random')));
    const moreBtn = h('button', { class: `btn ${candidates === 0 ? 'btn-primary' : ''}` }, icon('refresh'), 'Más platos');
    moreBtn.addEventListener('click', withLoading(moreBtn, () => call('results:more')));
    actions = h('div', { class: 'sticky-actions host-actions' },
      candidates > 0 ? finalBtn : null,
      candidates > 1 ? h('div', { class: 'row-2' }, randomBtn, moreBtn) : moreBtn);
  } else {
    actions = h('div', { class: 'sticky-actions' }, h('div', { class: 'btn' }, h('span', { class: 'spinner spinner-sm' }), `${host ? host.name : 'El anfitrión'} está decidiendo…`));
  }

  const unanimous = results.filter((r) => r.unanimous).length;
  const title = 'Resultados de la tanda';
  const subtitle = candidates === 0
    ? 'Nadie ha dado «sí» a nada esta tanda. ¡Toca pedir más platos!'
    : [
      unanimous ? `${unanimous === 1 ? 'Un plato gusta' : `${unanimous} platos gustan`} a todos. ` : '',
      candidates > 1
        ? `Los ${Math.min(8, candidates)} con algún «sí» pasan al torneo.`
        : 'Sólo hay un plato con algún «sí».',
      isHost ? ' También puedes tocar uno para elegirlo directamente.' : '',
    ].join('');

  const el = h('section', { class: 'screen' },
    TopBar(h('span', { class: 'round-pill' }, `Tanda ${s.round}`), LeaveButton()),
    h('div', { class: 'stack-lg' },
      h('div', null, h('h1', { class: 'title' }, title), h('p', { class: 'subtitle', style: { 'margin-top': '6px' } }, subtitle)),
      list),
    actions);
  return { el };
}

// ---------------------------------------------------------------------------
// Pantalla: torneo
// ---------------------------------------------------------------------------

function TournamentScreen() {
  const header = h('div');
  const duelWrap = h('div');
  const status = h('div', { class: 'duel-status' });
  const bracket = h('div', { class: 'bracket' });
  const roundPill = h('span', { class: 'round-pill final' });
  let duelKey = null;
  let cards = null;
  let pendingSide = null;

  function DuelCard(entry, side) {
    const d = entry.item;
    const tallyEl = h('div', { class: 'duel-tally' });
    const el = h('button', { type: 'button', class: 'duel-card', 'aria-label': `Votar ${d.name}`, onclick: () => vote(side) },
      h('div', { class: 'duel-photo' }, photo(d.image, d.emoji), h('span', { class: 'seed' }, `#${entry.seed}`), tallyEl),
      h('div', { class: 'duel-body' },
        h('strong', null, d.name),
        h('span', null, `${d.category.emoji} ${d.category.label} · ${d.time}′`)),
      h('span', { class: 'duel-check' }, icon('check')));
    el.tallyEl = tallyEl;
    return el;
  }

  async function vote(side) {
    const t = ui.room.tournament;
    if (!t || t.revealing || !ui.room.you.isParticipant) return;
    pendingSide = side;
    paintSelection(side);
    haptic(12);
    try {
      await call('duel:vote', { side });
    } catch (err) {
      pendingSide = null;
      toast(err.message, { type: 'error' });
    }
  }

  function paintSelection(side) {
    if (!cards) return;
    cards.a.classList.toggle('selected', side === 'a');
    cards.b.classList.toggle('selected', side === 'b');
  }

  function update(s) {
    const t = s.tournament;
    if (!t || !t.pointer) return;
    const round = t.rounds[t.pointer.round];
    const match = round.matches[t.pointer.match];
    const playable = round.matches.filter((m) => !m.bye);
    const duelNo = playable.indexOf(match) + 1;
    roundPill.textContent = `🏆 ${round.label}`;

    header.replaceChildren(
      h('h1', { class: 'title' }, round.label),
      h('p', { class: 'subtitle', style: { 'margin-top': '4px' } },
        playable.length > 1 ? `Duelo ${duelNo} de ${playable.length} · ` : '',
        s.you.isParticipant ? 'Toca el que prefieras' : 'Te unirás en la próxima votación'));

    const key = `${t.pointer.round}:${t.pointer.match}`;
    if (key !== duelKey) {
      duelKey = key;
      pendingSide = null;
      cards = { a: DuelCard(match.a, 'a'), b: DuelCard(match.b, 'b') };
      duelWrap.replaceChildren(h('div', { class: 'duel' }, cards.a, h('div', { class: 'vs' }, 'VS'), cards.b));
    }

    paintSelection(t.myVote || pendingSide);
    for (const side of ['a', 'b']) {
      const card = cards[side];
      card.disabled = t.revealing || !s.you.isParticipant;
      card.classList.toggle('won', t.revealing && match.winner === side);
      card.classList.toggle('lost', t.revealing && match.winner !== side);
      card.tallyEl.textContent = t.revealing && match.tally ? `${match.tally[side]} ${match.tally[side] === 1 ? 'voto' : 'votos'}` : '';
    }

    // Quién ha votado (no qué) o el resultado.
    const voters = s.players.filter((p) => t.voters.includes(p.id));
    if (t.revealing) {
      const w = match[match.winner].item;
      status.replaceChildren(h('p', { class: 'duel-result' }, `¡Pasa ${w.emoji} ${w.name}!`,
        match.tiebreak ? h('small', null, ' (empate: gana el que tuvo más «sí» en la tanda)') : null));
      if (!status.dataset.celebrated || status.dataset.celebrated !== key) {
        status.dataset.celebrated = key;
        haptic([15, 40, 15]);
      }
    } else {
      const missing = voters.filter((p) => !t.voted.includes(p.id));
      status.replaceChildren(
        h('div', { class: 'voters' }, voters.map((p) => h('span', { class: `voter ${t.voted.includes(p.id) ? 'done' : ''}`, title: p.name }, avatar(p, 'sm')))),
        h('p', { class: 'small muted' }, missing.length ? `Faltan: ${missing.map((p) => p.name).join(', ')}` : 'Contando votos…'));
    }

    // Cuadro
    bracket.replaceChildren(...t.rounds.map((r, ri) => h('div', { class: 'bracket-round' },
      h('p', { class: 'label' }, r.label),
      ...r.matches.map((m, mi) => {
        const now = t.pointer.round === ri && t.pointer.match === mi;
        const row = (side) => {
          const e = m[side];
          if (!e) return h('div', { class: 'b-row b-empty' }, 'Pase directo');
          return h('div', { class: `b-row ${m.winner === side ? 'b-win' : m.winner ? 'b-lose' : ''}` },
            h('span', { class: 'b-seed' }, e.seed), `${e.item.emoji} ${e.item.name}`,
            m.tally ? h('span', { class: 'b-score' }, m.tally[side]) : null);
        };
        return h('div', { class: `b-match ${now ? 'b-now' : ''} ${m.bye ? 'b-bye' : ''}` }, row('a'), row('b'));
      }))));
  }

  const el = h('section', { class: 'screen' },
    TopBar(roundPill, LeaveButton()),
    header,
    duelWrap,
    status,
    h('details', { class: 'bracket-wrap' }, h('summary', null, 'Ver el cuadro del torneo'), bracket));
  update(ui.room);
  return { el, update };
}

// ---------------------------------------------------------------------------
// Pantalla: ganador → cocinar / salir / pedir
// ---------------------------------------------------------------------------

function showMatchOverlay(item) {
  haptic([30, 50, 30, 50, 80]);
  confetti();
  const overlay = h('div', { class: 'match-overlay', role: 'alert' },
    h('div', null, h('div', { class: 'match-emoji' }, '🏆'), h('h2', null, '¡Campeón!'), h('p', null, `${item.emoji} ${item.name}`)));
  document.body.append(overlay);
  const close = () => overlay.remove();
  overlay.addEventListener('click', close);
  setTimeout(close, 2200);
}

const fmtNum = (n) => {
  if (Number.isInteger(n)) return String(n);
  const whole = Math.floor(n);
  const frac = n - whole;
  const map = [[0.25, '¼'], [0.5, '½'], [0.75, '¾']];
  const hit = map.find(([v]) => Math.abs(frac - v) < 0.01);
  if (hit) return whole ? `${whole} ${hit[1]}` : hit[1];
  return n.toFixed(1).replace('.', ',');
};

/** Escala una cantidad a las raciones elegidas, redondeando de forma "cocinable". */
function scaleQty(q, unit, factor) {
  if (q == null) return null;
  const v = q * factor;
  if (['g', 'ml'].includes(unit)) return v >= 100 ? Math.round(v / 10) * 10 : Math.round(v / 5) * 5 || 5;
  if (['kg', 'l'].includes(unit)) return Math.round(v * 10) / 10;
  return Math.max(0.25, Math.round(v * 4) / 4);
}

function RecipePanel(item, players) {
  const wrap = h('div', { class: 'stack-lg' }, h('div', { class: 'center' }, h('span', { class: 'spinner' })));
  api(`/api/dishes/${encodeURIComponent(item.id)}`).then(({ recipe }) => {
    let servings = Math.max(1, players);
    const ingList = h('ul', { class: 'ingredients' });
    const servingsValue = h('strong');
    const paint = () => {
      servingsValue.textContent = `${servings} ${servings === 1 ? 'ración' : 'raciones'}`;
      const factor = servings / recipe.servings;
      ingList.replaceChildren(...recipe.ingredients.map(([q, unit, name]) => {
        const qty = scaleQty(q, unit, factor);
        const label = qty == null ? name : `${fmtNum(qty)}${unit ? ` ${unit}` : ''} ${name}`;
        const id = `ing-${Math.random().toString(36).slice(2, 8)}`;
        return h('li', null, h('input', { type: 'checkbox', id }), h('label', { for: id }, label));
      }));
    };
    paint();
    const stepper = h('div', { class: 'stepper' },
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Menos raciones', onclick: () => { if (servings > 1) { servings -= 1; paint(); } } }, '−'),
      servingsValue,
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Más raciones', onclick: () => { if (servings < 20) { servings += 1; paint(); } } }, '+'));

    const more = h('div');
    const moreBtn = h('button', { class: 'btn' }, icon('globe'), 'Más recetas (en inglés)');
    moreBtn.addEventListener('click', withLoading(moreBtn, async () => {
      const meals = await api(`/api/dishes/${encodeURIComponent(item.id)}/more-recipes`);
      if (!meals.length) {
        more.replaceChildren(h('p', { class: 'small muted center' }, 'TheMealDB no tiene más recetas de este plato.'));
        return;
      }
      more.replaceChildren(
        h('p', { class: 'label', style: { margin: '6px 0 10px' } }, 'De TheMealDB'),
        h('div', { class: 'meal-grid' }, meals.map((m) => h('button', { type: 'button', class: 'meal', onclick: () => openMeal(m.id) },
          h('div', { class: 'meal-img' }, m.thumb ? photo(m.thumb, item.emoji) : h('div', { class: 'fallback' }, item.emoji)),
          h('span', null, m.name), h('small', null, [m.area, m.category].filter(Boolean).join(' · '))))));
    }));

    wrap.replaceChildren(
      h('div', { class: 'recipe-meta' },
        h('span', null, icon('clock'), `${recipe.time} min`),
        h('span', null, '📊 ', recipe.difficulty),
        h('span', null, euros(item.price))),
      h('div', null,
        h('div', { class: 'section-head' }, h('h3', null, 'Ingredientes'), stepper),
        ingList),
      h('div', null,
        h('div', { class: 'section-head' }, h('h3', null, 'Paso a paso')),
        h('ol', { class: 'steps' }, recipe.steps.map((st) => h('li', null, st)))),
      recipe.tip ? h('div', { class: 'tip' }, '💡 ', recipe.tip) : null,
      item.diet.length ? h('p', { class: 'tiny faint' }, 'Si hay alergias o intolerancias, revisa siempre las etiquetas de cada ingrediente.') : null,
      h('div', { class: 'stack' }, moreBtn, more));
  }).catch((err) => {
    wrap.replaceChildren(h('p', { class: 'muted center' }, err.message));
  });
  return wrap;
}

async function openMeal(id) {
  const body = h('div', { class: 'center' }, h('span', { class: 'spinner' }));
  const sheet = h('div', { class: 'sheet-backdrop', onclick: (e) => { if (e.target === sheet) close(); } },
    h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
      h('button', { class: 'icon-btn sheet-close', 'aria-label': 'Cerrar', onclick: () => close() }, icon('x')),
      body));
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function close() {
    sheet.remove();
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('no-scroll');
  }
  document.addEventListener('keydown', onKey);
  document.body.classList.add('no-scroll');
  document.body.append(sheet);
  try {
    const m = await api(`/api/mealdb/${encodeURIComponent(id)}`);
    body.replaceChildren(
      m.image ? h('img', { class: 'sheet-img', src: `${m.image}/medium`, alt: '', onerror: (e) => e.currentTarget.remove() }) : null,
      h('h2', { class: 'title' }, m.name),
      h('p', { class: 'small muted' }, [m.area, m.category, 'Receta en inglés · TheMealDB'].filter(Boolean).join(' · ')),
      h('div', { class: 'section-head', style: { 'margin-top': '18px' } }, h('h3', null, 'Ingredients')),
      h('ul', { class: 'ingredients plain' }, m.ingredients.map((i) => h('li', null, h('span', null, `${i.measure} ${i.item}`.trim())))),
      h('div', { class: 'section-head', style: { 'margin-top': '18px' } }, h('h3', null, 'Instructions')),
      h('ol', { class: 'steps' }, m.steps.map((st) => h('li', null, st))),
      h('div', { class: 'winner-links', style: { 'margin-top': '18px' } },
        m.youtube ? h('a', { class: 'btn', href: m.youtube, target: '_blank', rel: 'noopener noreferrer' }, '▶ Vídeo') : null,
        h('a', { class: 'btn', href: m.url, target: '_blank', rel: 'noopener noreferrer' }, icon('external'), 'TheMealDB')));
  } catch (err) {
    body.replaceChildren(h('p', { class: 'muted center' }, err.message));
  }
}

function deliveryApps(item) {
  const term = item.name.split(/ y | con /i)[0];
  return h('div', { class: 'apps' },
    h('p', { class: 'label' }, 'O pídelo en tu app de reparto'),
    h('div', { class: 'apps-row' },
      h('a', { class: 'app-btn app-glovo', href: 'https://glovoapp.com/', target: '_blank', rel: 'noopener noreferrer' }, 'Glovo'),
      h('a', { class: 'app-btn app-uber', href: `https://www.ubereats.com/es/search?q=${encodeURIComponent(term)}`, target: '_blank', rel: 'noopener noreferrer' }, 'Uber Eats'),
      h('a', { class: 'app-btn app-justeat', href: 'https://www.just-eat.es/', target: '_blank', rel: 'noopener noreferrer' }, 'Just Eat')),
    h('p', { class: 'tiny faint' }, `Busca «${term}» en la app para ver quién te lo lleva ahora.`));
}

function PlaceCard(r, mode) {
  const links = mapsLinks(r);
  const meta = [];
  if (r.address) meta.push(h('span', null, icon('pin'), h('span', null, r.address)));
  if (r.openingHours) meta.push(h('span', null, icon('clock'), h('span', null, formatHours(r.openingHours))));
  const badges = [];
  if (r.delivery) badges.push(h('span', { class: 'badge badge-ok' }, '🛵 A domicilio'));
  if (r.takeaway) badges.push(h('span', { class: 'badge' }, '🥡 Para llevar'));
  r.features.filter((f) => !['A domicilio', 'Para llevar'].includes(f)).slice(0, 2).forEach((f) => badges.push(h('span', { class: 'badge' }, f)));
  const btns = [];
  if (mode === 'delivery' && r.phone) btns.push(h('a', { class: 'btn btn-sm btn-primary', href: `tel:${r.phone.replace(/[^\d+]/g, '')}` }, icon('phone'), 'Llamar'));
  if (links) btns.push(h('a', { class: `btn btn-sm ${mode !== 'delivery' ? 'btn-primary' : ''}`, href: links.directions, target: '_blank', rel: 'noopener' }, icon('navigation'), 'Cómo llegar'));
  if (mode !== 'delivery' && r.phone) btns.push(h('a', { class: 'btn btn-sm', href: `tel:${r.phone.replace(/[^\d+]/g, '')}` }, icon('phone'), 'Llamar'));
  if (r.website) btns.push(h('a', { class: 'btn btn-sm', href: r.website, target: '_blank', rel: 'noopener noreferrer' }, icon('globe'), 'Web'));
  if (links) btns.push(h('a', { class: 'btn btn-sm', href: links.search, target: '_blank', rel: 'noopener' }, icon('pin'), 'Mapa'));
  return h('article', { class: 'place' },
    h('div', { class: 'place-head' },
      h('div', { class: 'place-img' }, photo(r.thumb || r.image, r.category.emoji)),
      h('div', { class: 'grow' },
        h('h4', null, r.name),
        h('p', null, [`${r.category.emoji} ${r.cuisines[0] || r.category.label}`, r.fastFood ? 'Comida rápida' : null, formatKm(r.distanceKm)].filter(Boolean).join(' · ')))),
    badges.length ? h('div', { class: 'badges' }, badges) : null,
    meta.length ? h('div', { class: 'place-meta' }, meta) : null,
    btns.length ? h('div', { class: 'place-btns' }, btns) : null);
}

function PlacesPanel(item, mode) {
  const s = ui.room;
  const wrap = h('div', { class: 'stack' });
  const loc = s.settings.location;

  if (!loc) {
    let picked = null;
    let radius = 2;
    const go = h('button', { class: 'btn btn-primary', disabled: true }, 'Buscar restaurantes', icon('arrow-right'));
    go.addEventListener('click', withLoading(go, () => call('room:location', { location: picked, radiusKm: radius })));
    wrap.append(
      h('p', { class: 'small muted' }, mode === 'delivery'
        ? `¿Dónde estáis? Buscaremos sitios cercanos que hagan ${item.name.toLowerCase()} y tengan envío o para llevar.`
        : `¿Dónde estáis? Buscaremos sitios cercanos que sirvan ${item.name.toLowerCase()}.`),
      LocationPicker({ value: null, radius, onChange: (l, r) => { picked = l; radius = r; go.disabled = !picked; } }),
      go);
    if (mode === 'delivery') wrap.append(deliveryApps(item));
    return wrap;
  }

  const list = h('div', { class: 'stack' }, h('div', { class: 'center', style: { padding: '24px' } }, h('span', { class: 'spinner' }), h('p', { class: 'small muted' }, 'Buscando sitios cerca…')));
  const head = h('div', { class: 'row-between' },
    h('p', { class: 'small muted', style: { margin: 0 } }, icon('pin'), ` ${loc.label} · ${formatKm(loc.radiusKm)}`),
    h('button', { class: 'btn btn-ghost btn-sm', onclick: () => changeLocation() }, 'Cambiar zona'));
  wrap.append(head, list);
  if (mode === 'delivery') wrap.append(deliveryApps(item));

  function changeLocation() {
    const picker = LocationPicker({ value: null, radius: loc.radiusKm, onChange: (l, r) => { if (l) call('room:location', { location: l, radiusKm: r }).catch((e) => toast(e.message, { type: 'error' })); } });
    head.replaceWith(h('div', { class: 'panel panel-tight' }, picker));
  }

  const params = new URLSearchParams({ lat: loc.lat, lng: loc.lng, radius: loc.radiusKm, mode });
  api(`/api/dishes/${encodeURIComponent(item.id)}/places?${params}`).then((res) => {
    const items = [];
    if (res.notice) items.push(h('div', { class: 'notice' }, icon('info'), h('span', null, res.notice)));
    if (res.source === 'demo') items.push(h('div', { class: 'notice' }, icon('info'), h('span', null, 'Modo demostración: restaurantes de ejemplo.')));
    if (!res.places.length) {
      items.push(h('div', { class: 'empty' },
        h('div', { class: 'big-emoji' }, '🔍'),
        h('p', { class: 'muted' }, `No hemos encontrado sitios de ${item.name.toLowerCase()} en ${formatKm(res.radiusKm)} a la redonda.`),
        h('p', { class: 'small faint' }, mode === 'delivery' ? 'Prueba en las apps de reparto de abajo.' : 'Prueba a ampliar la zona o mira la receta para hacerlo en casa.')));
    } else {
      items.push(h('p', { class: 'label' }, `${res.total} ${res.total === 1 ? 'sitio' : 'sitios'} · los más afines primero`));
      res.places.forEach((r) => items.push(PlaceCard(r, mode)));
      items.push(h('p', { class: 'tiny faint center' }, 'Datos © colaboradores de OpenStreetMap. Las fotos son orientativas.'));
    }
    list.replaceChildren(...items);
  }).catch((err) => {
    list.replaceChildren(h('div', { class: 'notice' }, icon('info'), h('span', null, err.message)));
  });
  return wrap;
}

function WinnerScreen() {
  const s = ui.room;
  const { item, reason, likedBy } = s.winner;
  const host = s.players.find((p) => p.isHost);
  const plan = s.settings.prefs?.plan || 'any';
  if (!ui.winnerTab) ui.winnerTab = plan === 'any' ? 'cook' : plan;

  const kicker = {
    tournament: '🏆 Campeón del torneo',
    top: '⭐ El único con un «sí»',
    host: `👑 Lo ha elegido ${host ? host.name : 'el anfitrión'}`,
    random: '🎲 Lo ha decidido el azar',
  }[reason];

  const panel = h('div', { class: 'tab-panel' });
  const tabs = [
    { id: 'cook', label: 'Cocinar', emoji: '🍳' },
    { id: 'eat-out', label: 'Salir', emoji: '🍽️' },
    { id: 'delivery', label: 'Pedir', emoji: '🛵' },
  ];
  const tabsEl = h('div', { class: 'tabs', role: 'tablist' });
  const paintTabs = () => {
    tabsEl.replaceChildren(...tabs.map((t) => h('button', {
      type: 'button', role: 'tab', class: 'tab', 'aria-selected': String(ui.winnerTab === t.id),
      onclick: () => { ui.winnerTab = t.id; paintTabs(); paintPanel(); },
    }, h('span', { class: 'tab-emoji' }, t.emoji), t.label)));
  };
  const paintPanel = () => {
    panel.replaceChildren(ui.winnerTab === 'cook'
      ? RecipePanel(item, s.players.length)
      : PlacesPanel(item, ui.winnerTab));
  };
  paintTabs();
  paintPanel();

  let lastLocKey = JSON.stringify(s.settings.location);
  const update = (ns) => {
    // Si alguien fija o cambia la zona, se recarga la lista de restaurantes.
    const key = JSON.stringify(ns.settings.location);
    if (key !== lastLocKey) {
      lastLocKey = key;
      if (ui.winnerTab !== 'cook') paintPanel();
    }
  };

  const sharePlan = async () => {
    const text = `Hoy toca ${item.name.toLowerCase()} ${item.emoji} (decidido con what·eat)`;
    if (navigator.share) {
      try { await navigator.share({ title: 'what·eat', text }); return; } catch (err) { if (err.name === 'AbortError') return; }
    }
    copy(text, 'Plan copiado');
  };

  let again = null;
  if (s.you.isHost) {
    again = h('button', { class: 'btn' }, icon('refresh'), 'Otra ronda');
    again.addEventListener('click', withLoading(again, () => call('results:more')));
  }

  const el = h('section', { class: 'screen winner' },
    TopBar(h('button', { class: 'icon-btn', 'aria-label': 'Compartir', title: 'Compartir', onclick: sharePlan }, icon('share')), LeaveButton()),
    h('span', { class: 'winner-kicker' }, kicker),
    h('h1', { class: 'display' }, 'Hoy toca ', h('em', null, item.name.toLowerCase())),
    h('div', { class: 'winner-card' },
      h('div', { class: 'winner-photo' }, photo(item.image, item.emoji, item.name),
        h('span', { class: 'pill' }, item.category.emoji, ' ', item.category.label)),
      h('div', { class: 'winner-info' },
        h('p', { class: 'muted', style: { margin: '0 0 10px' } }, item.desc),
        h('div', { class: 'card-tags light' }, dishTags(item).map((t) => h('span', null, t))),
        likedBy.length ? h('p', { class: 'small muted', style: { margin: '12px 0 0' } }, icon('heart'), ` Le apetece a ${likedBy.join(', ')}`) : null,
        photoCredit(item.credit))),
    h('h2', { class: 'how-title' }, '¿Cómo lo hacemos?'),
    tabsEl,
    panel,
    h('div', { class: 'end-actions stack' },
      again,
      h('button', { class: 'btn btn-ghost', onclick: leaveRoom }, 'Salir de la sala')));
  return { el, update };
}

// ---------------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------------

function codeFromUrl() {
  const m = location.pathname.match(/^\/r\/([A-Za-z0-9]{4,8})\/?$/);
  if (m) return m[1].toUpperCase();
  const q = new URLSearchParams(location.search).get('room') || new URLSearchParams(location.search).get('sala');
  return q ? q.toUpperCase() : null;
}

async function boot() {
  const urlCode = codeFromUrl();
  loadCategories();

  if (ui.session && (!urlCode || urlCode === ui.session.code)) {
    ui.view = 'creating';
    mount('resuming', () => ({ el: h('section', { class: 'screen' }, h('div', { class: 'boot' }, h('div', { class: 'brand-mark brand-mark-lg' }))) }));
    socket.connect();
    return;
  }
  if (ui.session) clearSession();
  socket.connect();
  if (urlCode) await openJoin(urlCode);
  else setView('home');
}

boot();
