'use strict';
// ============ Données sauvegardées ============
const STORE = 'anglais-v1';
const uid = () => Math.random().toString(36).slice(2, 10);
const DAY = 86400000;
const now = () => Date.now();

function fresh() {
  return {
    settings: { key: '', model: '', accent: 'en-US', voice: '', rate: 1, autoplay: true },
    cards: SEED_VOCAB.map(([fr, en, ex], i) => ({ id: uid(), kind: 'word', fr, en, ex, src: 'seed', order: i, reps: 0, interval: 0, ease: 2.5, due: 0, lapses: 0 })),
    errors: [],     // {t, topic, wrong, right}
    sessions: [],   // {t, type, secs, spoken, turns, errors, level, score, n}
    convs: [],      // dernières conversations
    grammar: {},    // id -> {best, t}
    introduced: {}, // jour -> nb de nouvelles cartes vues
    dictIdx: 0, pronIdx: 0,
    lvl: { conv: 1, vocab: 1, gram: 1, dict: 1, pron: 1 }, // niveau de difficulté par partie
    hist: {},       // derniers résultats par partie
    pool: {},       // phrases générées par l'IA, par partie
  };
}
let S;
try { S = JSON.parse(localStorage.getItem(STORE)) || fresh(); } catch { S = fresh(); }
S = Object.assign(fresh(), S);
S.settings = Object.assign(fresh().settings, S.settings);
const save = () => localStorage.setItem(STORE, JSON.stringify(S));

// ============ Petits outils ============
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const mins = s => Math.round((s || 0) / 60);
function toast(msg, ms = 2600) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  document.body.appendChild(el); setTimeout(() => el.remove(), ms);
}
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ============ Voix (synthèse vocale de l'iPhone) ============
let voices = [];
function loadVoices() { voices = speechSynthesis.getVoices(); }
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function accentVoices() {
  const acc = S.settings.accent;
  return voices.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(acc.toLowerCase()));
}
function pickVoice() {
  const list = accentVoices();
  return list.find(v => v.voiceURI === S.settings.voice)
    || list.find(v => /premium|enhanced|amélioré/i.test(v.name))
    || list.find(v => /samantha|daniel|ava|serena|alex/i.test(v.name))
    || list[0];
}
// Sur iPhone, la lecture vocale échoue parfois en silence : juste après un « cancel »,
// avec certaines voix, ou après l'utilisation du micro. On contourne chacun de ces cas.
let lastUtter = null, voiceWarned = false;
function utter(text, rate, withVoice) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = S.settings.accent;
  if (withVoice) { const v = pickVoice(); if (v) u.voice = v; }
  u.rate = rate || S.settings.rate;
  return u;
}
function speak(text, rate) {
  const synth = window.speechSynthesis;
  if (!synth || !text) { if (!synth) toast('La lecture vocale n\'est pas disponible sur ce navigateur.'); return; }
  // iPhone en mode silencieux = voix coupée, sans aucune erreur visible : on le rappelle une fois.
  if (!S.settings.soundTip) { S.settings.soundTip = true; save(); toast('🔔 Pas de son ? Enlève le mode silencieux de l\'iPhone.', 5000); }
  const busy = synth.speaking || synth.pending;
  if (busy) synth.cancel();
  synth.resume?.();
  const go = (withVoice, isRetry) => {
    const u = utter(text, rate, withVoice);
    let started = false;
    u.onstart = () => { started = true; };
    lastUtter = u; // garde une référence, sinon Safari peut l'oublier en route
    synth.speak(u);
    setTimeout(() => {
      if (started || lastUtter !== u) return;
      synth.cancel();
      if (!isRetry) return go(false, true); // 2e essai avec la voix par défaut
      if (!voiceWarned) { voiceWarned = true; toast('Pas de son ? Vérifie que l\'iPhone n\'est pas en mode silencieux et monte le volume.', 5000); }
    }, 1500);
  };
  // Après un « cancel », Safari ignore souvent la phrase suivante : on attend un instant.
  if (busy) setTimeout(() => go(true, false), 150); else go(true, false);
}

// ============ Micro → fichier WAV ============
class Recorder {
  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    await this.ctx.resume();
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.proc = this.ctx.createScriptProcessor(4096, 1, 1);
    this.chunks = [];
    this.proc.onaudioprocess = e => this.chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    this.src.connect(this.proc); this.proc.connect(this.ctx.destination);
    this.t0 = now();
  }
  async stop() {
    this.proc.disconnect(); this.src.disconnect();
    this.stream.getTracks().forEach(t => t.stop());
    const rate = this.ctx.sampleRate; await this.ctx.close();
    const len = this.chunks.reduce((n, c) => n + c.length, 0);
    const all = new Float32Array(len); let o = 0;
    for (const c of this.chunks) { all.set(c, o); o += c.length; }
    const secs = len / rate;
    // On réduit à 16 kHz : assez pour la voix, fichier 3× plus léger.
    const target = 16000, ratio = rate / target, n = Math.floor(len / ratio);
    const pcm = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * ratio), b = Math.min(len, Math.floor((i + 1) * ratio));
      let sum = 0; for (let j = a; j < b; j++) sum += all[j];
      const v = Math.max(-1, Math.min(1, sum / Math.max(1, b - a)));
      pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
    }
    const buf = new ArrayBuffer(44 + pcm.length * 2), dv = new DataView(buf);
    const w = (p, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(p + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, target, true); dv.setUint32(28, target * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    w(36, 'data'); dv.setUint32(40, pcm.length * 2, true);
    new Int16Array(buf, 44).set(pcm);
    const bytes = new Uint8Array(buf); let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return { data: btoa(bin), secs };
  }
}
let recorder = null, recTimer = null;
async function startRec(onAutoStop) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Le micro n\'est pas disponible ici. Ouvre l\'appli depuis son adresse en https.');
  speechSynthesis?.cancel();
  recorder = new Recorder();
  await recorder.start();
  recTimer = setTimeout(onAutoStop, 90000); // 1 min 30 au maximum par message
}
async function stopRec() {
  clearTimeout(recTimer);
  const r = recorder; recorder = null;
  return r ? r.stop() : null;
}

// ============ Gemini (IA gratuite de Google) ============
const API = 'https://generativelanguage.googleapis.com/v1beta';
// Liste des modèles à essayer, du meilleur au secours. Chaque modèle a son propre quota gratuit.
async function pickModels(key) {
  const r = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
  if (!r.ok) throw new Error(r.status === 400 || r.status === 403 ? 'Cette clé ne marche pas. Vérifie que tu l\'as copiée en entier.' : `Erreur Google (${r.status}).`);
  const { models = [] } = await r.json();
  const ok = models.filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', ''));
  const byVersion = re => ok.map(n => ({ n, v: +((n.match(re) || [])[1]) })).filter(x => x.v).sort((a, b) => b.v - a.v).map(x => x.n);
  const list = [
    ...byVersion(/^gemini-(\d+(?:\.\d+)?)-flash$/).slice(0, 2),      // « flash » stables les plus récents
    ...ok.filter(n => n === 'gemini-flash-latest'),
    ...byVersion(/^gemini-(\d+(?:\.\d+)?)-flash-lite$/).slice(0, 1), // plus léger, souvent moins chargé
    ...ok.filter(n => n === 'gemini-flash-lite-latest'),
  ];
  const uniq = [...new Set(list)];
  return uniq.length ? uniq : [ok.find(n => /flash/.test(n) && !/image|tts|live|audio/.test(n)) || 'gemini-2.5-flash'];
}
async function ensureModels() {
  if (!S.settings.models?.length) { S.settings.models = await pickModels(S.settings.key); S.settings.model = S.settings.models[0]; save(); }
  return S.settings.models;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
let busyWarned = 0;
// La « réflexion » de l'IA rallonge beaucoup l'attente : on demande le minimum que chaque modèle accepte.
const THINK_STEPS = { g25: [{ thinkingBudget: 0 }, null], g3: [{ thinkingLevel: 'minimal' }, { thinkingLevel: 'low' }, null] };
const thinkFamily = m => /gemini-2\.5/.test(m) ? 'g25' : 'g3';
// Un seul appel à un modèle. Renvoie le JSON, ou lance une erreur avec .status.
async function callModel(model, { system, contents, schema, temperature, onText }) {
  const gen = { responseMimeType: 'application/json', responseSchema: schema, temperature };
  S.settings.think ??= {};
  const steps = THINK_STEPS[thinkFamily(model)], step = S.settings.think[model] || 0;
  if (steps[step]) gen.thinkingConfig = steps[step];
  const body = { contents, generationConfig: gen };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  let r;
  try {
    // En flux (stream) quand on veut afficher la réponse pendant qu'elle s'écrit.
    const url = onText ? `${API}/models/${model}:streamGenerateContent?alt=sse` : `${API}/models/${model}:generateContent`;
    r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': S.settings.key }, body: JSON.stringify(body) });
  } catch { throw Object.assign(new Error('Pas de connexion internet.'), { status: 0 }); }
  if (!r.ok) {
    const txt = await r.text();
    if (r.status === 400 && /thinking/i.test(txt) && step < steps.length - 1) { S.settings.think[model] = step + 1; save(); return callModel(model, { system, contents, schema, temperature, onText }); }
    throw Object.assign(new Error(txt), { status: r.status, txt });
  }
  let text = '';
  const partsText = j => (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  if (onText && r.body) {
    const reader = r.body.getReader(), dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const events = buf.split(/\r?\n\r?\n/); buf = events.pop();
      for (const ev of events) for (const line of ev.split(/\r?\n/)) {
        if (!line.startsWith('data:')) continue;
        try { text += partsText(JSON.parse(line.slice(5))); onText(text); } catch { /* morceau incomplet */ }
      }
    }
  } else text = partsText(await r.json());
  try { return JSON.parse(text); } catch { throw Object.assign(new Error('Réponse illisible de l\'IA. Réessaie.'), { status: 'json' }); }
}
async function gemini(req) {
  if (!S.settings.key) throw new Error('Ajoute d\'abord ta clé Gemini dans Réglages.');
  const models = await ensureModels();
  const today = dayKey(now());
  S.settings.spent ??= {};
  // Les modèles dont le quota du jour est épuisé passent en dernier.
  const order = [...models].sort((a, b) => (S.settings.spent[a] === today) - (S.settings.spent[b] === today));
  let last = null, quota = false;
  for (const model of order) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try { return await callModel(model, req); }
      catch (e) {
        last = e;
        if (e.status === 0) throw e; // pas d'internet : inutile d'insister
        if (e.status === 400 || e.status === 403) throw new Error(/API key/i.test(e.txt || '') ? 'Ta clé Gemini n\'est pas valide. Vérifie-la dans Réglages.' : 'Google a refusé la demande. Réessaie.');
        if (e.status === 404) { S.settings.models = null; save(); break; } // modèle retiré : on passe au suivant
        if (e.status === 429) { quota = true; if (/per ?day|PerDay/i.test(e.txt || '')) { S.settings.spent[model] = today; save(); } break; }
        // 500, 503, 504 : Google surchargé. On attend un peu, puis on réessaie ou on change de modèle.
        if (Date.now() - busyWarned > 20000) { busyWarned = Date.now(); toast('Google est surchargé, je réessaie…'); }
        await wait(attempt ? 2500 : 1200);
      }
    }
  }
  if (quota) throw new Error('Limite gratuite atteinte sur tous les modèles. Attends une minute et réessaie (si ça continue, c\'est la limite du jour).');
  if (last?.status === 'json') throw last;
  throw new Error('Google est surchargé en ce moment. Réessaie dans une minute.');
}
const T = { S: 'STRING', O: 'OBJECT', A: 'ARRAY', B: 'BOOLEAN', I: 'INTEGER' };
const obj = (props, req) => ({ type: T.O, properties: props, required: req || Object.keys(props) });
const str = (description, extra) => ({ type: T.S, description, ...(extra?.enum ? { format: 'enum' } : {}), ...extra });

// ============ Cartes : répétition espacée ============
const NEW_PER_DAY = 10;
function dueCards() {
  const t = now();
  const due = S.cards.filter(c => c.reps > 0 && c.due <= t).sort((a, b) => a.due - b.due);
  const left = Math.max(0, NEW_PER_DAY - (S.introduced[dayKey(t)] || 0));
  // Les cartes nées de tes conversations passent avant celles de départ.
  const rank = c => ({ conv: 0, ai: 1 }[c.src] ?? 2);
  const fresh = S.cards.filter(c => c.reps === 0).sort((a, b) => rank(a) - rank(b) || (a.order ?? 0) - (b.order ?? 0)).slice(0, left);
  return [...due, ...fresh];
}
function grade(card, g) { // 0 oublié, 1 difficile, 2 bien, 3 facile
  if (card.reps === 0) S.introduced[dayKey(now())] = (S.introduced[dayKey(now())] || 0) + 1;
  if (g === 0) { card.lapses++; card.ease = Math.max(1.3, card.ease - 0.2); card.interval = 0; card.due = now() + 60000; }
  else {
    if (g === 1) { card.interval = Math.max(1, card.interval * 1.2); card.ease = Math.max(1.3, card.ease - 0.15); }
    else if (g === 2) card.interval = card.reps === 0 || card.interval < 1 ? 1 : card.interval < 3 ? 3 : card.interval * card.ease;
    else { card.interval = card.reps === 0 || card.interval < 1 ? 4 : card.interval * card.ease * 1.3; card.ease += 0.15; }
    card.interval = Math.round(card.interval * 10) / 10;
    card.due = startOfDay(now()) + Math.round(card.interval) * DAY + 4 * 3600000;
  }
  card.reps++;
  save();
}
function addCard(c) {
  const key = x => (x.kind === 'fix' ? 'fix:' + x.wrong + '→' + x.right : (x.kind || 'word') + ':' + x.en).trim().toLowerCase();
  const k = key(c);
  if (S.cards.some(x => key(x) === k)) return false;
  S.cards.push({ id: uid(), reps: 0, interval: 0, ease: 2.5, due: 0, lapses: 0, src: 'conv', created: now(), ...c });
  return true;
}


// ============ Difficulté qui s'adapte ============
// Chaque partie a son niveau. Il monte quand tu réussis souvent, il baisse quand c'est trop dur.
const LEVELS = ['B1', 'B1+', 'B2', 'B2+', 'C1', 'C1+'];
const SKILLS = { conv: 'Conversation', vocab: 'Vocabulaire', gram: 'Grammaire', dict: 'Dictée', pron: 'Prononciation' };
const LEVEL_DESC = [
  'B1: simple everyday words, short and clear sentences, no idioms',
  'B1+: everyday English with a few very common phrasal verbs, short sentences',
  'B2: natural everyday and business English, common idioms and phrasal verbs, normal sentence length',
  'B2+: rich and natural English, idioms, nuanced opinions, natural fast phrasing',
  'C1: sophisticated idiomatic English as natives use among themselves, complex structures, abstract topics',
  'C1+: fully native-like English with slang, humour, subtle nuances and cultural references',
];
S.lvl = Object.assign({ conv: 1, vocab: 1, gram: 1, dict: 1, pron: 1 }, S.lvl);
if (typeof S.pool.dict?.items?.[0] === 'string') delete S.pool.dict; // ancienne version, sans traduction
const lv = k => S.lvl[k];
const lvName = k => LEVELS[lv(k)];
function shiftLevel(k, d) {
  S.hist[k] = []; // on repart sur une nouvelle série de résultats
  const after = Math.max(0, Math.min(LEVELS.length - 1, lv(k) + d));
  if (after === lv(k)) { save(); return; }
  S.lvl[k] = after; save();
  toast(d > 0 ? `📈 ${SKILLS[k]} : tu passes au niveau ${LEVELS[after]} !` : `${SKILLS[k]} : retour au niveau ${LEVELS[after]} pour consolider`, 4000);
  if (k === 'vocab' && d > 0) ensureVocab(true);
}
// value : 0 = trop dur … 1 = trop facile. On décide après n résultats.
function track(k, value, n, up, down) {
  const h = S.hist[k] = [...(S.hist[k] || []), value].slice(-n);
  save();
  if (h.length < n) return 0;
  const avg = h.reduce((a, b) => a + b, 0) / n;
  const d = avg >= up ? 1 : avg <= down ? -1 : 0;
  if (d) shiftLevel(k, d);
  return d;
}

// Nouveaux mots au bon niveau, quand il n'en reste plus beaucoup à découvrir.
let vocabBusy = false;
async function ensureVocab(force) {
  if (!S.settings.key || vocabBusy) return;
  if (!force && S.cards.filter(c => c.reps === 0).length >= 8) return;
  vocabBusy = true;
  try {
    const known = S.cards.filter(c => c.en).map(c => c.en).slice(-200).join(', ');
    const r = await gemini({
      system: 'You choose English vocabulary for a French speaker. French translations must be natural.',
      contents: [{ role: 'user', parts: [{ text: `Give 15 English words or expressions to learn, level ${lvName('vocab')} (${LEVEL_DESC[lv('vocab')]}). Mix: business and selling to clients (web design for restaurants and shops), sport and training, health and mental health, everyday conversation (phrasal verbs, idioms). Not already known: ${known}.` }] }],
      schema: obj({ words: { type: T.A, items: obj({ fr: str('French translation'), en: str('English word or expression'), example: str('Short natural example sentence') }) } }),
      temperature: 0.9,
    });
    let n = 0;
    (r.words || []).forEach(w => { if (w.en && w.fr && addCard({ kind: 'word', fr: w.fr, en: w.en, ex: w.example, src: 'ai', level: lvName('vocab') })) n++; });
    if (n) { save(); if (force) toast(`+${n} nouveaux mots niveau ${lvName('vocab')}`); }
  } catch { /* on réessaiera plus tard */ }
  vocabBusy = false;
}

// Phrases de dictée et de prononciation : celles de départ jusqu'à B1+, puis générées par l'IA.
const poolBusy = {};
function nextItem(k) {
  const d = DICTATION[S.dictIdx % DICTATION.length];
  const builtin = k === 'dict' ? { s: d[0], fr: d[1] } : { ...PRONUNCIATION[S.pronIdx % PRONUNCIATION.length] };
  if (lv(k) < 2 || !S.settings.key || poolBusy[k] === 'fail') return builtin;
  const p = S.pool[k];
  if (p && p.lvl === lv(k) && p.items.length) {
    const it = p.items.shift(); save();
    if (p.items.length < 3) fillPool(k);
    return { ...(typeof it === 'string' ? { s: it } : it), ai: true };
  }
  fillPool(k, true);
  return { loading: true };
}
async function fillPool(k, rerender) {
  if (poolBusy[k] === true) return;
  poolBusy[k] = true;
  const level = lv(k), name = LEVELS[level], desc = LEVEL_DESC[level];
  try {
    if (k === 'dict') {
      const r = await gemini({
        system: 'You write sentences for an English listening (dictation) exercise.',
        contents: [{ role: 'user', parts: [{ text: `Write 10 varied English sentences, level ${name} (${desc}). Topics: talking with clients, sport, health, mental health, everyday life, travel. ${level >= 3 ? 'Use contractions, idioms and natural spoken phrasing; 15 to 25 words.' : '12 to 18 words.'} Avoid proper names that are hard to spell.` }] }],
        schema: obj({ sentences: { type: T.A, items: obj({ s: str('English sentence'), fr: str('Natural French translation') }) } }), temperature: 1,
      });
      const items = (r.sentences || []).filter(x => x.s);
      if (!items.length) throw new Error();
      S.pool.dict = { lvl: level, items: [...(S.pool.dict?.lvl === level ? S.pool.dict.items : []), ...items] };
    } else {
      const r = await gemini({
        system: 'You are a pronunciation coach for French speakers learning English.',
        contents: [{ role: 'user', parts: [{ text: `Write 10 sentences to practise English pronunciation, level ${name} (${desc}). Each one targets a sound or feature that is hard for French speakers (th, h, r, short/long vowels, -ed endings, word stress, connected speech, weak forms). ${level >= 3 ? 'Make them challenging: longer, tongue-twister-like, fast connected speech.' : ''} "f" is the feature worked on, in French, 2 to 5 words.` }] }],
        schema: obj({ items: { type: T.A, items: obj({ s: str('Sentence'), f: str('Son travaillé, en français') }) } }), temperature: 1,
      });
      const items = (r.items || []).filter(x => x.s);
      if (!items.length) throw new Error();
      S.pool.pron = { lvl: level, items: [...(S.pool.pron?.lvl === level ? S.pool.pron.items : []), ...items] };
    }
    save(); poolBusy[k] = false;
  } catch (e) {
    poolBusy[k] = 'fail'; // on reprend les phrases de départ pour cette fois
    if (rerender) toast('Phrases de départ utilisées : ' + (e.message || 'l\'IA n\'a pas répondu.'), 4000);
  }
  if (rerender && V.name === k) { if (k === 'dict') dict = null; else pron = null; render(); }
}

// ============ Navigation ============
let V = { name: 'home' };
const TABS = [['home', '🏠', 'Accueil'], ['talk', '💬', 'Parler'], ['learn', '📚', 'Apprendre'], ['stats', '📈', 'Progrès'], ['settings', '⚙️', 'Réglages']];
function go(name, params = {}) {
  if (recorder) stopRec();
  speechSynthesis?.cancel();
  sheet = null;
  V = { name, ...params }; render(); window.scrollTo(0, 0);
}
function render() {
  const tab = { chat: 'talk', summary: 'talk', review: 'learn', cards: 'learn', grammar: 'learn', lesson: 'learn', dict: 'learn', pron: 'learn' }[V.name] || V.name;
  $('#nav').style.display = V.name === 'chat' ? 'none' : '';
  $('#nav').innerHTML = TABS.map(([id, ic, lb]) => `<button class="${tab === id ? 'on' : ''}" onclick="go('${id}')"><b>${ic}</b>${lb}</button>`).join('');
  $('#app').innerHTML = (VIEWS[V.name] || VIEWS.home)();
  VIEWS[V.name + 'After']?.();
}

// ============ Accueil ============
const VIEWS = {};
VIEWS.home = () => {
  const due = dueCards().length;
  const today = S.sessions.filter(s => s.t >= startOfDay(now()));
  const spoken = today.reduce((n, s) => n + (s.spoken || 0), 0);
  const h = new Date().getHours();
  return `
  <h1>${h < 18 ? 'Hello' : 'Good evening'} 👋</h1>
  <p class="sub">Aujourd'hui : ${mins(spoken)} min parlées · ${due} carte${due > 1 ? 's' : ''} à réviser</p>
  ${S.settings.key ? '' : `<div class="card err"><h3>Une étape avant de parler</h3><p class="mut">Pour la conversation, l'appli a besoin de ta clé Gemini gratuite (2 minutes).</p><button class="primary wide" onclick="go('settings')">La configurer</button></div>`}
  <button class="card tap hero big" onclick="startExpress()">
    <div class="row"><div class="icon">⚡</div><div class="grow"><h3>Session express · 5 min</h3><div class="mut">Quelques cartes puis une mini-conversation</div></div></div>
  </button>
  <button class="card tap" onclick="go('talk')">
    <div class="row"><div class="icon">🎙️</div><div class="grow"><h3>Grande conversation</h3><div class="mut">Discussion libre ou mise en situation, sans limite</div></div></div>
  </button>
  <button class="card tap" onclick="go('review')">
    <div class="row"><div class="icon">🃏</div><div class="grow"><h3>Réviser mes cartes</h3><div class="mut">${due ? `${due} à revoir maintenant` : 'Tout est à jour'}</div></div>${due ? `<span class="badge">${due}</span>` : ''}</div>
  </button>
  ${weakTopics().length ? `<h2>À travailler en ce moment</h2>${weakTopics().slice(0, 2).map(([id, n]) => `
  <button class="card tap" onclick="go('lesson',{id:'${id}'})"><div class="row"><div class="grow"><h3>${esc(TOPICS[id])}</h3><div class="mut">${n} faute${n > 1 ? 's' : ''} en conversation ces 30 derniers jours</div></div><span class="ghost">›</span></div></button>`).join('')}` : ''}`;
};
function weakTopics() {
  const since = now() - 30 * DAY, c = {};
  S.errors.filter(e => e.t > since && LESSONS.some(l => l.id === e.topic)).forEach(e => c[e.topic] = (c[e.topic] || 0) + 1);
  return Object.entries(c).sort((a, b) => b[1] - a[1]);
}
let express = false;
function startExpress() { express = true; reviewQueue = null; go('review', { express: true }); }

// ============ Parler : choix du sujet ============
VIEWS.talk = () => `
  <h1>Parler</h1>
  <p class="sub">Choisis un sujet. Tu parles, l'IA répond à voix haute et note tes fautes sans couper la discussion.</p>
  <div class="card small" style="background:var(--soft);border:0">💡 Touche un mot de l'IA pour le traduire. Le bouton FR traduit toute la phrase et ajoute ses mots difficiles à tes cartes.</div>
  ${SCENARIOS.map(s => `<button class="card tap" onclick="startChat('${s.id}')"><div class="row"><div class="icon">${s.icon}</div><div class="grow"><h3>${esc(s.title)}</h3><div class="mut">${esc(s.fr)}</div></div></div></button>`).join('')}
  <p class="mut small">🔒 Ne donne pas de vrais noms de clients ni d'infos privées : ce que tu dis est envoyé à Google (Gemini).</p>`;

// ============ Conversation ============
let chat = null;
function systemPrompt() {
  const sc = SCENARIOS.find(s => s.id === chat.scenario);
  return `You are a warm, natural English conversation partner for Matteo, a French speaker (current level ${lvName('conv')}) who wants to speak English fluently, mostly for everyday life and for his business (he builds websites for restaurants and small shops, and creates Instagram content about physical and mental health; he plays futsal and goes to the gym).

Situation: ${sc.prompt}

Rules for "reply" (spoken aloud by a voice):
- Sound like a real person, not a teacher. 1 to 3 short sentences, usually ending with a question to keep the conversation going.
- Adapt your English to level ${lvName('conv')}: ${LEVEL_DESC[lv('conv')]}. Stay slightly above his level so he keeps learning, but stay understandable.${lv('conv') >= 3 ? '\n- He is doing well: ask deeper follow-up questions, challenge his opinions, and use richer vocabulary.' : ''}
- Never mention his mistakes in "reply". Corrections go only in "corrections".
- If he speaks French or asks how to say something, help him briefly in English, then continue.
- No emojis, no lists, no markdown.
${chat.max ? `- This is a short session of ${chat.max} exchanges. On exchange ${chat.max}, wrap up warmly in one or two sentences without asking a new question.` : ''}

Rules for "corrections":
- Only real mistakes (grammar, wrong word, French-style phrasing, wrong tense)${lv('conv') >= 3 ? ', and also phrasing that is correct but clearly unnatural for a native speaker' : ''}. Ignore punctuation, capital letters and small hesitations: his message is spoken.
- At most 3, the most useful first. Empty list if the sentence is correct.
- "why" is a very short explanation in French (one sentence).
- "topic" is the grammar point concerned.

"better": a more natural way a native speaker would say his whole message, or "" if it was already natural.
"new_words": 0 to 2 useful words or expressions he was missing or that would upgrade his English (not basic words), with French translation and a short example.
"reply_fr": French translation of "reply".`;
}
const TURN_SCHEMA = obj({
  transcript: str('Exactly what the user said, word for word, including mistakes. If audio is silent or unintelligible, "".'),
  corrections: { type: T.A, items: obj({ wrong: str('The wrong part, as said'), right: str('Corrected version'), why: str('Short explanation in French'), topic: str('Grammar point', { enum: Object.keys(TOPICS) }) }) },
  better: str('More natural version of the whole message, or ""'),
  reply: str('Your spoken reply in English'),
  reply_fr: str('French translation of reply'),
  new_words: { type: T.A, items: obj({ en: str('English word or expression'), fr: str('French translation'), example: str('Short example sentence') }) },
  hard_words: { type: T.A, description: '0 to 2 words or expressions from YOUR reply that may be hard to understand for him at his level (not basic words)', items: obj({ en: str('Word or expression as in the reply, dictionary form'), fr: str('French translation in this context'), example: str('Short example sentence') }) },
});
// Ordre d'écriture : ce que tu as dit, puis la réponse (lue tout de suite), puis les corrections.
TURN_SCHEMA.propertyOrdering = ['transcript', 'reply', 'corrections', 'better', 'reply_fr', 'new_words', 'hard_words'];
// Lit un champ texte dès qu'il est complet dans une réponse encore en cours d'écriture.
function partialField(txt, name) {
  const m = txt.match(new RegExp(`"${name}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
  if (!m) return null;
  try { return JSON.parse(`"${m[1]}"`); } catch { return null; }
}
// Affiche et lit la réponse de l'IA dès qu'elle est écrite, sans attendre les corrections.
function streamReply(onTranscript) {
  const st = { ai: null };
  st.onText = txt => {
    if (onTranscript && !st.heard) { const t = partialField(txt, 'transcript'); if (t !== null) { st.heard = true; onTranscript(t); render(); scrollEnd(); } }
    if (st.ai) return;
    const reply = partialField(txt, 'reply');
    if (!reply) return;
    st.ai = { role: 'ai', text: reply, fr: '', hard: [] };
    chat.msgs.push(st.ai);
    if (S.settings.autoplay) speak(reply);
    render(); scrollEnd();
  };
  return st;
}
async function startChat(id, max = 0) {
  if (!S.settings.key) { toast('Ajoute d\'abord ta clé Gemini.'); return go('settings'); }
  chat = { id: uid(), scenario: id, msgs: [], t: now(), spoken: 0, turns: 0, errors: 0, max, busy: true };
  go('chat');
  try {
    const st = streamReply();
    const r = await gemini({
      system: systemPrompt(),
      contents: [{ role: 'user', parts: [{ text: '(The conversation starts now. Open it with your first line. Return transcript "" and empty lists.)' }] }],
      schema: TURN_SCHEMA, temperature: 0.9, onText: st.onText,
    });
    if (st.ai) Object.assign(st.ai, { fr: r.reply_fr, hard: r.hard_words || [] });
    else { chat.msgs.push({ role: 'ai', text: r.reply, fr: r.reply_fr, hard: r.hard_words || [] }); if (S.settings.autoplay) speak(r.reply); }
  } catch (e) { if (!chat.msgs.length) chat.error = e.message; }
  chat.busy = false; render();
}
function history() {
  const c = [{ role: 'user', parts: [{ text: '(The conversation starts now. Open it with your first line.)' }] }];
  for (const m of chat.msgs) if (!m.pending) c.push({ role: m.role === 'ai' ? 'model' : 'user', parts: [{ text: m.text }] });
  return c;
}
async function sendTurn(input) { // input = {audio, secs} ou {text}
  chat.error = null; chat.last = input; chat.busy = true;
  const me = { role: 'me', text: input.text || '', pending: true };
  chat.msgs.push(me); render(); scrollEnd();
  const parts = input.audio
    ? [{ inlineData: { mimeType: 'audio/wav', data: input.audio } }, { text: '(My spoken message is the audio above. Transcribe it in "transcript", then answer.)' }]
    : [{ text: input.text + '\n(typed message)' }];
  const contents = history(); contents.push({ role: 'user', parts });
  chat.turns++;
  const st = streamReply(t => { if (!input.text) me.text = t || '…'; });
  try {
    const r = await gemini({ system: systemPrompt(), contents, schema: TURN_SCHEMA, onText: st.onText });
    me.pending = false;
    me.text = input.text || r.transcript || '(je n\'ai rien entendu)';
    me.fixes = (r.corrections || []).filter(c => c.wrong && c.right && c.wrong.trim().toLowerCase() !== c.right.trim().toLowerCase());
    me.better = r.better && r.better.trim().toLowerCase() !== me.text.trim().toLowerCase() ? r.better : '';
    chat.spoken += input.secs || 0;
    chat.errors += me.fixes.length;
    // Fautes et mots nouveaux → cartes à réviser + suivi des points de grammaire.
    let added = 0;
    me.fixes.forEach(f => {
      S.errors.push({ t: now(), topic: f.topic || 'other', wrong: f.wrong, right: f.right });
      if (addCard({ kind: 'fix', wrong: f.wrong, right: f.right, why: f.why, topic: f.topic })) added++;
    });
    (r.new_words || []).slice(0, 2).forEach(w => { if (w.en && w.fr && addCard({ kind: 'word', en: w.en, fr: w.fr, ex: w.example })) added++; });
    if (added) { save(); toast(`+${added} carte${added > 1 ? 's' : ''} à réviser`); }
    if (st.ai) Object.assign(st.ai, { fr: r.reply_fr, hard: r.hard_words || [] });
    else { chat.msgs.push({ role: 'ai', text: r.reply, fr: r.reply_fr, hard: r.hard_words || [] }); if (S.settings.autoplay) speak(r.reply); }
    if (chat.max && chat.turns >= chat.max) chat.done = true;
  } catch (e) {
    if (st.ai) { // la réponse est déjà là : on garde la conversation, seules les corrections manquent
      me.pending = false; if (!me.text || me.text === '…') me.text = '(message envoyé)';
      chat.spoken += input.secs || 0;
    } else {
      chat.msgs = chat.msgs.filter(m => m !== me); chat.turns--;
      chat.error = e.message;
    }
  }
  chat.busy = false; render(); scrollEnd();
}
const scrollEnd = () => setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 50);
async function micTap() {
  if (chat.busy) return;
  if (!recorder) {
    try { await startRec(micTap); chat.rec = true; render(); }
    catch (e) { chat.error = e.name === 'NotAllowedError' ? 'L\'accès au micro a été refusé. Autorise-le dans Réglages de l\'iPhone > Safari > Micro.' : e.message; render(); }
  } else {
    chat.rec = false;
    const r = await stopRec();
    if (!r || r.secs < 0.6) { toast('Trop court : appuie, parle, puis appuie de nouveau.'); render(); return; }
    sendTurn({ audio: r.data, secs: r.secs });
  }
}
function sendTyped(e) {
  e.preventDefault();
  const v = $('#typed').value.trim(); if (!v || chat.busy) return;
  chat.typing = false; sendTurn({ text: v });
}
VIEWS.chat = () => {
  const sc = SCENARIOS.find(s => s.id === chat.scenario);
  const msgs = chat.msgs.map((m, i) => m.role === 'ai'
    ? `<div class="msg">${tapWords(m.text, i)}${m.showFr ? `<div class="fr">${esc(m.fr)}</div>` : ''}<div class="acts"><button onclick="speak(chat.msgs[${i}].text)">🔊</button><button onclick="speak(chat.msgs[${i}].text,0.75)">🐢</button><button onclick="toggleFr(${i})">FR</button></div></div>`
    : `<div class="msg me">${m.pending ? `<span class="dots">${esc(m.text) || 'J\'écoute ce que tu as dit'}</span>` : esc(m.text)}</div>
       ${(m.fixes || []).map(f => `<div class="fix"><s>${esc(f.wrong)}</s> → <b>${esc(f.right)}</b><div class="mut small">${esc(f.why)}</div></div>`).join('')}
       ${m.better ? `<div class="fix" style="border-left-color:var(--acc)"><span class="mut small">Plus naturel :</span> ${esc(m.better)} <button class="ghost" onclick="speak(chat.msgs[${i}].better)">🔊</button></div>` : ''}`).join('');
  const status = chat.busy ? '<span class="dots">L\'IA réfléchit</span>' : chat.rec ? 'Je t\'écoute… appuie pour envoyer' : chat.done ? '' : 'Appuie sur le micro et parle';
  return `
  <div class="row"><button class="back" onclick="endChat()">‹ Terminer</button><div class="grow"></div><span class="mut small">${sc.icon} ${esc(sc.title)}${chat.max ? ` · ${Math.min(chat.turns, chat.max)}/${chat.max}` : ''}</span></div>
  <div class="chat">${msgs}
    ${chat.error ? `<div class="card err"><p>${esc(chat.error)}</p>${chat.last ? '<button class="wide" onclick="sendTurn(chat.last)">Réessayer</button>' : chat.msgs.length ? '' : `<button class="wide" onclick="startChat('${chat.scenario}',${chat.max})">Réessayer</button>`}</div>` : ''}
  </div>
  ${wordSheet()}
  <div class="dock"><div class="status">${status}</div>
    ${chat.done ? `<div class="in"><button class="primary big wide" onclick="endChat()">Voir mon bilan</button></div>`
    : chat.typing ? `<form class="in" onsubmit="sendTyped(event)"><input id="typed" placeholder="Écris en anglais…" autocomplete="off"><button class="primary">↑</button><button type="button" onclick="chat.typing=false;render()">🎙️</button></form>`
    : `<div class="in"><button style="width:44px;padding:0" onclick="chat.typing=true;render();$('#typed').focus()" title="Écrire">⌨️</button><button class="mic ${chat.rec ? 'rec' : ''}" onclick="micTap()" ${chat.busy ? 'disabled' : ''}>${chat.rec ? '■' : '🎙️'}</button><div style="width:44px"></div></div>`}
  </div>`;
};
// Chaque mot de l'IA se touche pour voir sa traduction.
function tapWords(text, i) {
  return text.split(/(\s+)/).map((t, j) => /[a-z]/i.test(t) ? `<span class="w" onclick="wordTap(${i},${j})">${esc(t)}</span>` : esc(t)).join('');
}
let sheet = null; const wordCache = {};
async function wordTap(i, j) {
  const ctx = chat.msgs[i].text, word = ctx.split(/(\s+)/)[j].replace(/^[^a-z']+|[^a-z']+$/gi, '');
  if (!word) return;
  speak(word);
  const ck = word.toLowerCase() + '|' + ctx;
  sheet = { word, res: wordCache[ck], loading: !wordCache[ck] }; render();
  if (wordCache[ck]) return;
  try {
    const r = await gemini({
      system: 'You are a bilingual English-French dictionary for a French learner.',
      contents: [{ role: 'user', parts: [{ text: `Sentence: "${ctx}"\nWord: "${word}"\nGive the meaning of this word in this sentence. If it is part of an expression or phrasal verb in the sentence, give the whole expression.` }] }],
      schema: obj({ en: str('The word, or the whole expression it belongs to, in dictionary form'), fr: str('French translation in this context'), example: str('Another short example sentence'), note: str('Very short usage note in French, or ""') }),
      temperature: 0.2,
    });
    wordCache[ck] = r;
    if (sheet?.word === word) { sheet.res = r; sheet.loading = false; render(); }
  } catch (e) { if (sheet?.word === word) { sheet.error = e.message; sheet.loading = false; render(); } }
}
function wordSheet() {
  if (!sheet) return '';
  const r = sheet.res;
  return `<div class="sheet-bg" onclick="sheet=null;render()"></div><div class="sheet">
    <div class="row"><h3 class="grow">${esc(r?.en || sheet.word)}</h3><button class="ghost" onclick="speak(${esc(JSON.stringify(r?.en || sheet.word))})">🔊</button><button class="ghost" onclick="sheet=null;render()">✕</button></div>
    ${sheet.loading ? '<p class="dots mut">Traduction</p>' : sheet.error ? `<p class="mut">${esc(sheet.error)}</p>` : `
    <p style="font-size:19px;font-weight:650;color:var(--acc)">${esc(r.fr)}</p>
    ${r.note ? `<p class="mut small">${esc(r.note)}</p>` : ''}<p class="mut">${esc(r.example)}</p>
    ${sheet.added ? '<p class="mut">✅ Ajouté à tes cartes</p>' : `<button class="primary wide" onclick="addFromSheet()">➕ À apprendre</button>`}`}
  </div>`;
}
function addFromSheet() {
  const r = sheet.res;
  if (addCard({ kind: 'word', en: r.en, fr: r.fr, ex: r.example })) { save(); toast('Ajouté à tes cartes'); } else toast('Déjà dans tes cartes');
  sheet.added = true; render();
}
// Le bouton FR = « je n'ai pas compris » : les mots difficiles de la phrase vont dans tes cartes.
function toggleFr(i) {
  const m = chat.msgs[i];
  m.showFr = !m.showFr;
  if (m.showFr && !m.hardAdded) {
    m.hardAdded = true;
    const n = (m.hard || []).filter(w => w.en && w.fr && addCard({ kind: 'word', en: w.en, fr: w.fr, ex: w.example })).length;
    if (n) { save(); toast(`+${n} mot${n > 1 ? 's' : ''} de cette phrase dans tes cartes`); }
  }
  render();
}
VIEWS.chatAfter = () => { if (chat?.typing) $('#typed')?.focus(); };

async function endChat() {
  if (recorder) { await stopRec(); chat.rec = false; }
  speechSynthesis?.cancel();
  const said = chat.msgs.filter(m => m.role === 'me' && !m.pending);
  const sess = { t: chat.t, type: 'conv', scenario: chat.scenario, secs: Math.round((now() - chat.t) / 1000), spoken: Math.round(chat.spoken), turns: said.length, errors: chat.errors };
  if (!said.length) { express = false; return go(chat.max ? 'home' : 'talk'); }
  S.sessions.push(sess);
  S.convs.unshift({ id: chat.id, t: chat.t, scenario: chat.scenario, msgs: chat.msgs.map(({ role, text, fixes, better }) => ({ role, text, fixes, better })) });
  S.convs = S.convs.slice(0, 20);
  save();
  V = { name: 'summary', sess, loading: true }; render();
  try {
    const dialogue = chat.msgs.map(m => (m.role === 'ai' ? 'Partner: ' : 'Matteo: ') + m.text + (m.fixes?.length ? `   [mistakes: ${m.fixes.map(f => `"${f.wrong}" → "${f.right}"`).join('; ')}]` : '')).join('\n');
    const r = await gemini({
      system: 'You are an encouraging but honest English teacher. Write everything in French, tutoiement, short and concrete.',
      contents: [{ role: 'user', parts: [{ text: `Voici une conversation d'entraînement en anglais (Matteo est francophone ; la conversation était réglée au niveau ${lvName('conv')}).\n\n${dialogue}\n\nFais le bilan.` }] }],
      schema: obj({
        level: str('Estimated CEFR level from this conversation', { enum: ['A2', 'B1', 'B1+', 'B2', 'B2+', 'C1'] }),
        summary: str('Une ou deux phrases de bilan général'),
        strengths: { type: T.A, items: str('Un point fort précis') },
        work_on: { type: T.A, items: str('Un point précis à travailler, avec un exemple tiré de la conversation') },
        tip: str('Un conseil ou une expression à réutiliser la prochaine fois'),
        difficulty: str('Was this conversation level too easy for him (few mistakes, at ease, could handle harder), right, or too hard (many mistakes, struggling)?', { enum: ['too_easy', 'right', 'too_hard'] }),
      }),
      temperature: 0.4,
    });
    sess.level = r.level; sess.report = r; save();
    if (said.length >= 3 && !sess.fb) {
      // Moyenne entre l'avis de l'IA et ton taux de fautes (0,3 faute par phrase ou moins = facile).
      const ai = { too_easy: 1, right: 0.5, too_hard: 0 }[r.difficulty] ?? 0.5;
      const rateErr = sess.errors / sess.turns, mine = Math.max(0, Math.min(1, (1.2 - rateErr) / 0.9));
      sess.auto = track('conv', (ai + mine) / 2, 2, 0.75, 0.25); save(); render();
    }
  } catch (e) { sess.reportError = e.message; }
  express = false;
  V.loading = false; if (V.name === 'summary') render();
}
VIEWS.summary = () => {
  const s = V.sess, r = s.report;
  return `
  <h1>Bilan</h1>
  <p class="sub">${mins(s.secs) || '< 1'} min · ${s.turns} phrase${s.turns > 1 ? 's' : ''} · ${s.errors} correction${s.errors > 1 ? 's' : ''}</p>
  ${V.loading ? '<div class="card"><p class="dots">Je prépare ton bilan</p></div>' : r ? `
  <div class="card"><div class="row"><div class="grow"><h3>Niveau estimé</h3><div class="mut small">Sur cette conversation seulement</div></div><div class="stat">${esc(r.level)}</div></div><p>${esc(r.summary)}</p></div>
  <div class="card"><h3>👍 Tes points forts</h3><ul>${r.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
  <div class="card"><h3>🎯 À travailler</h3><ul>${r.work_on.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
  <div class="card"><h3>💡 Pour la prochaine fois</h3><p>${esc(r.tip)}</p></div>` : `<div class="card err"><p>Bilan indisponible : ${esc(s.reportError)}</p></div>`}
  <div class="card"><h3>Le niveau (${lvName('conv')}) était…</h3>${s.fb ? `<p class="mut">Merci, c'est noté : niveau ${lvName('conv')} pour la suite.</p>` : `<div class="grid2" style="grid-template-columns:repeat(3,1fr)"><button onclick="convFeedback(1)">😴<br>Trop facile</button><button onclick="convFeedback(0)">👌<br>Parfait</button><button onclick="convFeedback(-1)">🥵<br>Trop dur</button></div>`}</div>
  <p class="mut small">Tes fautes et les nouveaux mots sont devenus des cartes à réviser.</p>
  <button class="primary wide big" onclick="go('home')">Terminé</button>
  <button class="wide" onclick="startChat('${s.scenario}')">Refaire une conversation</button>`;
};

function convFeedback(d) {
  V.sess.fb = d || 'ok'; // ton avis passe avant le calcul automatique
  if (d && d !== V.sess.auto) shiftLevel('conv', d); else save(); // pas deux fois le même changement
  render();
}

// ============ Apprendre ============
VIEWS.learn = () => {
  const due = dueCards().length, known = S.cards.filter(c => c.reps > 0).length;
  return `
  <h1>Apprendre</h1>
  <p class="sub">Vocabulaire, grammaire, écoute et prononciation.</p>
  <button class="card tap" onclick="go('review')"><div class="row"><div class="icon">🃏</div><div class="grow"><h3>Réviser les cartes</h3><div class="mut">${due} à revoir · ${known} déjà vues</div></div>${due ? `<span class="badge">${due}</span>` : ''}</div></button>
  <button class="card tap" onclick="go('cards')"><div class="row"><div class="icon">📇</div><div class="grow"><h3>Mes cartes</h3><div class="mut">${S.cards.length} cartes · ajouter un mot</div></div></div></button>
  <button class="card tap" onclick="go('grammar')"><div class="row"><div class="icon">✏️</div><div class="grow"><h3>Grammaire</h3><div class="mut">${LESSONS.length} leçons courtes, triées selon tes fautes</div></div></div></button>
  <button class="card tap" onclick="go('dict')"><div class="row"><div class="icon">🎧</div><div class="grow"><h3>Écoute : dictée</h3><div class="mut">Écoute une phrase, écris-la</div></div></div></button>
  <button class="card tap" onclick="go('pron')"><div class="row"><div class="icon">🗣️</div><div class="grow"><h3>Prononciation</h3><div class="mut">Lis une phrase à voix haute, l'IA te note</div></div></div></button>`;
};

// --- Révision des cartes
let reviewQueue = null, reviewIdx = 0, reviewShown = false, reviewDone = 0;
VIEWS.review = () => {
  if (!reviewQueue) { reviewQueue = dueCards(); if (V.express) reviewQueue = reviewQueue.slice(0, 8); reviewIdx = 0; reviewShown = false; reviewDone = 0; }
  const c = reviewQueue[reviewIdx];
  if (!c) {
    const n = reviewDone; reviewQueue = null;
    if (n) { S.sessions.push({ t: now(), type: 'vocab', n }); save(); }
    ensureVocab();
    if (V.express) return `<h1>Cartes faites ✅</h1><p class="sub">${n} carte${n > 1 ? 's' : ''} révisée${n > 1 ? 's' : ''}. Place à une mini-conversation de 3 échanges.</p><button class="primary big wide" onclick="startChat('surprise',3)">Commencer à parler</button><button class="wide" onclick="express=false;go('home')">Plus tard</button>`;
    return `<h1>C'est tout pour maintenant ✅</h1><p class="sub">${n ? `${n} carte${n > 1 ? 's' : ''} révisée${n > 1 ? 's' : ''}. ` : ''}Les cartes reviennent au bon moment pour que tu les retiennes.</p><button class="primary wide" onclick="go('talk')">Aller parler</button><button class="wide" onclick="go('learn')">Retour</button>`;
  }
  const say = t => esc(JSON.stringify(t));
  const front = c.kind === 'fix'
    ? `<div class="mut small">Corrige cette phrase</div><div class="q">${esc(c.wrong)}</div>`
    : c.kind === 'listen'
    ? `<div class="mut small">🎧 Écoute : qu'est-ce qui est dit, et ça veut dire quoi ?</div><div><button class="primary big" onclick="speak(${say(c.en)})">🔊 Écouter</button> <button class="big" onclick="speak(${say(c.en)},0.65)">🐢</button></div>`
    : c.kind === 'say'
    ? `<div class="mut small">🗣️ Dis ce mot à voix haute</div><div class="q">${esc(c.en)}</div>${c.tip ? `<p class="mut small">${esc(c.tip)}</p>` : ''}`
    : `<div class="mut small">Comment dit-on en anglais ?</div><div class="q">${esc(c.fr)}</div>`;
  const backTxt = c.kind === 'fix' ? c.right : c.en;
  const back = c.kind === 'listen'
    ? `<div class="a" style="font-size:19px">${esc(c.en)}</div><p class="mut">🇫🇷 ${esc(c.fr || '')}</p>`
    : c.kind === 'say'
    ? `<p class="mut" style="margin-top:14px">Écoute le modèle et compare :</p><div><button class="ghost" onclick="speak(${say(c.en)})">🔊 Normal</button> <button class="ghost" onclick="speak(${say(c.en)},0.6)">🐢 Lent</button></div>`
    : `<div class="a">${esc(backTxt)}</div>${c.kind === 'fix' ? `<p class="mut">${esc(c.why || '')}</p>` : c.ex ? `<p class="mut">${esc(c.ex)}</p>` : ''}
    <div><button class="ghost" onclick="speak(${say(c.kind === 'fix' ? c.right : (c.ex || c.en))})">🔊 Écouter</button></div>`;
  return `
  <div class="row"><button class="back" onclick="reviewQueue=null;express=false;go('${V.express ? 'home' : 'learn'}')">‹ Arrêter</button><div class="grow"></div><span class="mut small">${reviewIdx + 1} / ${reviewQueue.length}</span></div>
  <div class="progress"><i style="width:${reviewIdx / reviewQueue.length * 100}%"></i></div>
  <div class="card flash">${front}${reviewShown ? back : ''}${c.reps === 0 && !reviewShown ? '<div style="margin-top:10px"><span class="badge">Nouvelle</span></div>' : ''}</div>
  ${reviewShown ? `<p class="mut small" style="text-align:center">Tu l'avais trouvée ?</p><div class="grades">
    <button onclick="rate(0)">😵<br>Oublié</button><button onclick="rate(1)">😬<br>Difficile</button><button onclick="rate(2)">🙂<br>Bien</button><button onclick="rate(3)">😎<br>Facile</button></div>`
    : `<button class="primary big wide" onclick="reviewShown=true;render();${c.kind === 'listen' ? '' : `speak(${say(backTxt)})`}">Voir la réponse</button><p class="mut small" style="text-align:center">${c.kind === 'listen' ? 'Essaie de comprendre avant de regarder.' : 'Dis la réponse à voix haute avant de la voir.'}</p>`}`;
}; VIEWS.reviewAfter = () => { const c = reviewQueue?.[reviewIdx]; if (c?.kind === 'listen' && !reviewShown) speak(c.en);
};
function rate(g) {
  const c = reviewQueue[reviewIdx]; grade(c, g); reviewDone++;
  track('vocab', [0, 0.3, 0.6, 1][g], 30, 0.8, 0.3);
  if (g === 0) reviewQueue.push(c); // on la revoit à la fin de la session
  reviewIdx++; reviewShown = false; render();
}

// --- Liste des cartes
VIEWS.cards = () => {
  const q = (V.q || '').toLowerCase();
  const list = S.cards.filter(c => !q || [c.fr, c.en, c.wrong, c.right].some(x => x && x.toLowerCase().includes(q)))
    .sort((a, b) => (b.created || 0) - (a.created || 0)).slice(0, 150);
  const st = c => c.reps === 0 ? 'Nouvelle' : c.interval >= 21 ? 'Maîtrisée' : 'En cours';
  return `
  <button class="back" onclick="go('learn')">‹ Apprendre</button><h1>Mes cartes</h1>
  <details class="card"><summary>➕ Ajouter un mot</summary>
    <form onsubmit="addManual(event)"><label>En français</label><input id="nfr" required><label>En anglais</label><input id="nen" required><label>Exemple (facultatif)</label><input id="nex"><button class="primary wide">Ajouter</button></form>
  </details>
  <input placeholder="Chercher…" value="${esc(V.q || '')}" oninput="V.q=this.value;clearTimeout(window._sq);window._sq=setTimeout(()=>{render();const i=$('main input[placeholder]');i.focus();i.setSelectionRange(i.value.length,i.value.length)},250)">
  <p class="mut small">${S.cards.length} cartes · ${S.cards.filter(c => c.interval >= 21).length} maîtrisées</p>
  ${list.map(c => `<div class="card"><div class="row"><div class="grow">${c.kind === 'fix' ? `<s class="mut">${esc(c.wrong)}</s> → <b>${esc(c.right)}</b>` : c.kind === 'listen' ? `🎧 ${esc(c.en)}` : c.kind === 'say' ? `🗣️ <b>${esc(c.en)}</b> <span class="mut">· à prononcer</span>` : `<b>${esc(c.en)}</b> <span class="mut">· ${esc(c.fr)}</span>`}<div class="mut small">${st(c)}${c.src === 'conv' ? ' · vue en conversation' : ''}</div></div><button class="ghost" onclick="delCard('${c.id}')" title="Supprimer">✕</button></div></div>`).join('')}`;
};
function addManual(e) {
  e.preventDefault();
  if (addCard({ kind: 'word', fr: $('#nfr').value.trim(), en: $('#nen').value.trim(), ex: $('#nex').value.trim() })) { save(); toast('Carte ajoutée'); } else toast('Cette carte existe déjà');
  render();
}
function delCard(id) { if (confirm('Supprimer cette carte ?')) { S.cards = S.cards.filter(c => c.id !== id); save(); render(); } }

// --- Grammaire
VIEWS.grammar = () => {
  const weak = Object.fromEntries(weakTopics());
  const list = [...LESSONS].sort((a, b) => (weak[b.id] || 0) - (weak[a.id] || 0));
  return `<button class="back" onclick="go('learn')">‹ Apprendre</button><h1>Grammaire</h1><p class="sub">Les points où tu fais le plus de fautes en conversation sont en haut.</p>
  ${list.map(l => { const g = S.grammar[l.id]; return `<button class="card tap" onclick="go('lesson',{id:'${l.id}'})"><div class="row"><div class="grow"><h3>${esc(l.title)}</h3><div class="mut small">${g ? `Meilleur score : ${g.best}/${l.ex.length}` : 'Pas encore fait'}</div></div>${weak[l.id] ? `<span class="badge" style="color:var(--bad)">${weak[l.id]} faute${weak[l.id] > 1 ? 's' : ''}</span>` : ''}</div></button>`; }).join('')}`;
};
let quiz = null;
VIEWS.lesson = () => {
  const l = LESSONS.find(x => x.id === V.id);
  if (!quiz || quiz.id !== l.id) quiz = { id: l.id, items: l.ex, answers: {}, ai: false };
  const mine = S.errors.filter(e => e.topic === l.id).slice(-3).reverse();
  const done = Object.keys(quiz.answers).length, good = quiz.items.filter((x, i) => quiz.answers[i] === x.a).length;
  return `<button class="back" onclick="quiz=null;go('grammar')">‹ Grammaire</button><h1 style="font-size:24px">${esc(l.title)}</h1>
  <div class="card lesson">${l.body}</div>
  ${mine.length ? `<div class="card"><h3>Tes fautes récentes sur ce point</h3>${mine.map(e => `<p><s class="mut">${esc(e.wrong)}</s> → <b>${esc(e.right)}</b></p>`).join('')}</div>` : ''}
  <h2>${quiz.ai ? 'Nouveaux exercices' : 'Exercices'}</h2>
  ${quiz.items.map((x, i) => { const a = quiz.answers[i]; return `<div class="card"><p><b>${i + 1}.</b> ${esc(x.q)}</p>
    ${x.c.map((c, j) => `<button class="choice ${a !== undefined ? (j === x.a ? 'good' : j === a ? 'wrong' : '') : ''}" ${a !== undefined ? 'disabled' : ''} onclick="answer(${i},${j})">${esc(c)}</button>`).join('')}
    ${a !== undefined ? `<p class="mut small" style="margin-top:8px">${a === x.a ? '✅' : '❌'} ${esc(x.e)}</p>` : ''}</div>`; }).join('')}
  ${done === quiz.items.length ? `<div class="card"><div class="score">${good}/${quiz.items.length}</div><p class="mut small" style="text-align:center">Exercices IA au niveau ${lvName('gram')}</p><button class="primary wide" onclick="moreExercises()" ${quiz.loading ? 'disabled' : ''}>${quiz.loading ? 'Création des exercices…' : '✨ 5 nouveaux exercices (IA)'}</button><button class="wide" onclick="quiz=null;render()">Recommencer</button></div>` : ''}`;
};
function answer(i, j) {
  quiz.answers[i] = j;
  const l = LESSONS.find(x => x.id === quiz.id);
  if (Object.keys(quiz.answers).length === quiz.items.length) {
    const good = quiz.items.filter((x, k) => quiz.answers[k] === x.a).length;
    S.grammar[l.id] = { best: Math.max(good, S.grammar[l.id]?.best || 0), t: now() };
    S.sessions.push({ t: now(), type: 'grammar', topic: l.id, score: good, n: quiz.items.length }); save();
    track('gram', good / quiz.items.length, 2, 0.9, 0.45);
  }
  render();
}
async function moreExercises() {
  const l = LESSONS.find(x => x.id === quiz.id);
  const mine = S.errors.filter(e => e.topic === l.id).slice(-5).map(e => `"${e.wrong}" → "${e.right}"`).join('; ');
  quiz.loading = true; render();
  try {
    const r = await gemini({
      system: 'You create English grammar exercises for a French-speaking B1-B2 learner. Explanations in French, very short.',
      contents: [{ role: 'user', parts: [{ text: `Crée 5 exercices à choix multiple (3 choix, une seule bonne réponse) sur : ${l.title}. Niveau de difficulté : ${lvName('gram')} (${LEVEL_DESC[lv('gram')]})${lv('gram') >= 3 ? ', avec des pièges subtils et des phrases plus longues' : ''}. Varie les situations (business, sport, santé, vie quotidienne).${mine ? ` Inspire-toi de ses vraies fautes : ${mine}.` : ''} Utilise ___ pour le trou.` }] }],
      schema: obj({ exercises: { type: T.A, items: obj({ q: str('Sentence with ___'), c: { type: T.A, items: { type: T.S } }, a: { type: T.I, description: 'Index of the correct choice (0-2)' }, e: str('Explication courte en français') }) } }),
      temperature: 0.9,
    });
    const items = (r.exercises || []).filter(x => x.c?.length >= 2 && x.a >= 0 && x.a < x.c.length).map(x => { const order = shuffle(x.c.map((_, k) => k)); return { q: x.q, c: order.map(k => x.c[k]), a: order.indexOf(x.a), e: x.e }; });
    if (!items.length) throw new Error('Pas d\'exercice reçu. Réessaie.');
    quiz = { id: l.id, items, answers: {}, ai: true };
  } catch (e) { toast(e.message, 4000); quiz.loading = false; }
  render(); document.querySelector('h2')?.scrollIntoView({ behavior: 'smooth' });
}

// --- Dictée
let dict = null;
const words = s => s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
function diffWords(target, typed) {
  const a = words(target), b = words(typed);
  const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < a.length) {
    if (j < b.length && a[i] === b[j]) { out.push({ w: a[i], ok: true }); i++; j++; }
    else if (j < b.length && L[i][j + 1] >= L[i + 1][j]) j++;
    else { out.push({ w: a[i], ok: false }); i++; }
  }
  return { out, score: Math.round(L[0][0] / a.length * 100) };
}
VIEWS.dict = () => {
  if (!dict) dict = { ...nextItem('dict'), res: null, plays: 0 };
  const head = `<button class="back" onclick="dict=null;go('learn')">‹ Apprendre</button><h1>Dictée</h1><p class="sub">Écoute autant de fois que tu veux, puis écris ce que tu entends. <span class="badge">Niveau ${lvName('dict')}</span></p>`;
  if (dict.loading) return head + `<div class="card"><p class="dots">Je prépare des phrases de niveau ${lvName('dict')}</p></div>`;
  return head + `
  <div class="card" style="text-align:center"><button class="primary big" onclick="dict.plays++;speak(dict.s,dictRate())">🔊 Écouter</button> <button class="big" onclick="dict.plays++;speak(dict.s,0.65)">🐢 Lentement</button></div>
  ${dict.res ? `<div class="card"><div class="score">${dict.res.score}%</div><p style="font-size:18px">${dict.res.out.map(x => `<span class="${x.ok ? 'w-ok' : 'w-bad'}">${esc(x.w)}</span>`).join(' ')}</p><p class="mut small">Phrase exacte : ${esc(dict.s)}</p>${dict.fr ? (dict.showFr ? `<p>🇫🇷 ${esc(dict.fr)}</p>` : `<button class="ghost" onclick="dict.showFr=true;render()">🇫🇷 Voir en français</button>`) : ''}${dict.card ? '<p class="mut small">🃏 Phrase ajoutée à tes cartes d\'écoute.</p>' : ''}<p class="mut small">En vert les mots trouvés, en rouge ceux qui manquent ou sont faux.</p></div>
  <button class="primary wide big" onclick="if(!dict.ai)S.dictIdx++;save();dict=null;render()">Phrase suivante</button>`
  : `<form onsubmit="checkDict(event)"><textarea id="dtxt" rows="3" placeholder="Écris la phrase en anglais…" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><button class="primary wide big">Vérifier</button></form>`}
  <p class="mut small" style="text-align:center">${dict.ai ? 'Phrase créée par l\'IA pour ton niveau' : `Phrase ${S.dictIdx % DICTATION.length + 1} sur ${DICTATION.length}`}</p>`;
};
function checkDict(e) {
  e.preventDefault();
  const v = $('#dtxt').value.trim(); if (!v) return;
  dict.res = diffWords(dict.s, v);
  S.sessions.push({ t: now(), type: 'dict', score: dict.res.score }); save();
  track('dict', dict.res.score / 100, 5, 0.9, 0.55);
  if (dict.res.score < 80 && addCard({ kind: 'listen', en: dict.s, fr: dict.fr })) { dict.card = true; save(); }
  render();
}
// La voix de la dictée accélère un peu avec le niveau.
const dictRate = () => S.settings.rate * [0.85, 0.95, 1, 1.05, 1.1, 1.15][lv('dict')];

// --- Prononciation
let pron = null;
VIEWS.pron = () => {
  if (!pron) pron = { ...nextItem('pron'), res: null };
  const r = pron.res;
  const head = `<button class="back" onclick="if(recorder)stopRec();pron=null;go('learn')">‹ Apprendre</button><h1>Prononciation</h1><p class="sub">Écoute le modèle, puis lis la phrase à voix haute. <span class="badge">Niveau ${lvName('pron')}</span></p>`;
  if (pron.loading) return head + `<div class="card"><p class="dots">Je prépare des phrases de niveau ${lvName('pron')}</p></div>`;
  return head + `
  <div class="card"><span class="badge">${esc(pron.f)}</span><p style="font-size:22px;font-weight:650;margin-top:10px">${esc(pron.s)}</p><button class="ghost" onclick="speak(pron.s)">🔊 Modèle</button> <button class="ghost" onclick="speak(pron.s,0.65)">🐢 Lentement</button></div>
  ${r ? `<div class="card"><div class="score">${r.score}<span class="mut" style="font-size:20px">/100</span></div>
    <p style="font-size:18px;text-align:center">${(r.words || []).map(w => `<span class="${w.ok ? 'w-ok' : 'w-bad'}">${esc(w.word)}</span>`).join(' ')}</p>
    ${(r.words || []).filter(w => !w.ok && w.tip).map(w => `<p><b>${esc(w.word)}</b> : ${esc(w.tip)}</p>`).join('')}
    <p class="mut">${esc(r.tip)}</p><p class="mut small">L'IA entend : « ${esc(r.heard)} »</p></div>` : ''}
  ${pron.error ? `<div class="card err">${esc(pron.error)}</div>` : ''}
  <div style="text-align:center;margin:16px 0"><button class="mic ${pron.rec ? 'rec' : ''}" onclick="pronTap()" ${pron.busy ? 'disabled' : ''}>${pron.rec ? '■' : '🎙️'}</button>
  <div class="status" style="margin-top:8px">${pron.busy ? '<span class="dots">J\'analyse</span>' : pron.rec ? 'Lis la phrase… appuie pour terminer' : r ? 'Appuie pour réessayer' : 'Appuie et lis la phrase'}</div></div>
  ${r ? `<button class="primary wide big" onclick="if(!pron.ai)S.pronIdx++;save();pron=null;render()">Phrase suivante</button>` : ''}
  <p class="mut small">La note de l'IA est une estimation : elle aide à repérer les sons à travailler, ce n'est pas un examen officiel.</p>`;
};
async function pronTap() {
  if (pron.busy) return;
  if (!S.settings.key) { toast('Ajoute d\'abord ta clé Gemini.'); return go('settings'); }
  if (!recorder) {
    try { await startRec(pronTap); pron.rec = true; pron.error = null; render(); }
    catch (e) { pron.error = e.name === 'NotAllowedError' ? 'L\'accès au micro a été refusé.' : e.message; render(); }
    return;
  }
  pron.rec = false; const a = await stopRec();
  if (!a || a.secs < 0.6) { toast('Trop court.'); render(); return; }
  pron.busy = true; render();
  try {
    const r = await gemini({
      system: 'You are a strict but kind English pronunciation coach for French speakers. Listen carefully to the audio. Be honest: a strong French accent must not get a high score. Tips in French, concrete (how to place the tongue, which syllable to stress…).',
      contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: a.data } }, { text: `Target sentence (${S.settings.accent}): "${pron.s}"\nFocus: ${pron.f}\nEvaluate my pronunciation of each word of the target sentence.` }] }],
      schema: obj({
        heard: str('What you actually heard'),
        score: { type: T.I, description: '0-100, how understandable and native-like' },
        words: { type: T.A, items: obj({ word: str('Word of the target sentence, in order'), ok: { type: T.B }, tip: str('Conseil court en français si mal prononcé, sinon ""') }) },
        tip: str('Conseil général en français, une phrase'),
      }),
      temperature: 0.2,
    });
    pron.res = r;
    S.sessions.push({ t: now(), type: 'pron', score: r.score, spoken: Math.round(a.secs) }); save();
    if (!pron.tracked) { pron.tracked = true; track('pron', r.score / 100, 4, 0.85, 0.5); } // seulement le 1er essai de chaque phrase
    const bad = (r.words || []).filter(w => !w.ok && w.word).slice(0, 3);
    const n = bad.filter(w => addCard({ kind: 'say', en: w.word.replace(/^[^a-z']+|[^a-z']+$/gi, ''), tip: w.tip })).length;
    if (n) { save(); toast(`+${n} mot${n > 1 ? 's' : ''} à prononcer dans tes cartes`); }
  } catch (e) { pron.error = e.message; }
  pron.busy = false; render();
}

// ============ Progrès ============
function weekStart(t) { const d = new Date(startOfDay(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }
function bars(values, labels, fmt = v => v) {
  const W = 320, H = 130, max = Math.max(1, ...values), bw = W / values.length;
  return `<svg viewBox="0 0 ${W} ${H + 20}">${values.map((v, i) => { const h = v / max * H; return `<rect x="${i * bw + 5}" y="${H - h}" width="${bw - 10}" height="${Math.max(h, 1.5)}" rx="4" fill="var(--acc)" opacity="${i === values.length - 1 ? 1 : .55}"/>${v ? `<text x="${i * bw + bw / 2}" y="${H - h - 4}" text-anchor="middle">${fmt(v)}</text>` : ''}<text x="${i * bw + bw / 2}" y="${H + 15}" text-anchor="middle">${labels[i]}</text>`; }).join('')}</svg>`;
}
VIEWS.stats = () => {
  const conv = S.sessions.filter(s => s.type === 'conv');
  const spoken = S.sessions.reduce((n, s) => n + (s.spoken || 0), 0);
  const seen = S.cards.filter(c => c.reps > 0).length, master = S.cards.filter(c => c.interval >= 21).length;
  const weeks = [...Array(8)].map((_, i) => weekStart(now()) - (7 - i) * 7 * DAY);
  const lab = weeks.map(w => { const d = new Date(w); return `${d.getDate()}/${d.getMonth() + 1}`; });
  const inW = (s, w) => s.t >= w && s.t < w + 7 * DAY;
  const minW = weeks.map(w => mins(S.sessions.filter(s => inW(s, w)).reduce((n, s) => n + (s.spoken || 0), 0)));
  const errW = weeks.map(w => { const c = conv.filter(s => inW(s, w)); const t = c.reduce((n, s) => n + s.turns, 0); return t ? Math.round(c.reduce((n, s) => n + s.errors, 0) / t * 10 * 10) / 10 : 0; });
  const levels = conv.filter(s => s.level).slice(-6);
  const weak = weakTopics().slice(0, 4);
  const dict = S.sessions.filter(s => s.type === 'dict').slice(-10), pr = S.sessions.filter(s => s.type === 'pron').slice(-10);
  const avg = a => a.length ? Math.round(a.reduce((n, s) => n + s.score, 0) / a.length) : '–';
  return `
  <h1>Progrès</h1><p class="sub">Tout est enregistré sur ton iPhone.</p>
  <div class="grid2">
    <div class="card"><div class="stat">${mins(spoken)}</div><div class="mut small">minutes parlées</div></div>
    <div class="card"><div class="stat">${conv.length}</div><div class="mut small">conversations</div></div>
    <div class="card"><div class="stat">${seen}</div><div class="mut small">cartes apprises</div></div>
    <div class="card"><div class="stat">${master}</div><div class="mut small">cartes maîtrisées (3 sem.+)</div></div>
  </div>
  <div class="card"><h3>Niveau de difficulté</h3><p class="mut small">Il monte quand tu réussis souvent et baisse si c'est trop dur.</p>
    ${Object.entries(SKILLS).map(([k, name]) => `<div class="row" style="margin-top:10px"><div style="width:120px">${name}</div><div class="grow progress" style="margin:0"><i style="width:${(lv(k) + 1) / LEVELS.length * 100}%"></i></div><b style="width:42px;text-align:right">${LEVELS[lv(k)]}</b></div>`).join('')}</div>
  <div class="card"><h3>Minutes parlées par semaine</h3>${bars(minW, lab)}</div>
  <div class="card"><h3>Fautes pour 10 phrases</h3><p class="mut small">Plus la barre baisse, mieux c'est.</p>${bars(errW, lab)}</div>
  <div class="card"><h3>Niveau estimé</h3>${levels.length ? `<div class="row" style="flex-wrap:wrap">${levels.map(s => `<div style="text-align:center"><div class="stat" style="font-size:20px">${esc(s.level)}</div><div class="mut small">${new Date(s.t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</div></div>`).join('<span class="mut">›</span>')}</div>` : '<p class="mut">Après ta première conversation.</p>'}</div>
  <div class="grid2"><div class="card"><div class="stat">${avg(dict)}${dict.length ? '%' : ''}</div><div class="mut small">dictée (10 dernières)</div></div><div class="card"><div class="stat">${avg(pr)}</div><div class="mut small">prononciation /100</div></div></div>
  ${weak.length ? `<div class="card"><h3>Tes fautes les plus fréquentes (30 jours)</h3>${weak.map(([id, n]) => `<div class="row" style="margin:8px 0"><div class="grow">${esc(TOPICS[id])}</div><b>${n}</b></div>`).join('')}<button class="wide" onclick="go('grammar')">Travailler la grammaire</button></div>` : ''}`;
};

// ============ Réglages ============
VIEWS.settings = () => {
  const st = S.settings, vs = accentVoices();
  return `
  <h1>Réglages</h1><p class="sub">Tout reste sur ton téléphone.</p>
  <div class="card"><h3>🔑 Clé Gemini (gratuite)</h3>
    ${st.key ? `<p class="mut">Clé enregistrée ✅${st.model ? ` · modèle ${esc(st.model)}` : ''}</p>` : `<p class="mut">Elle permet la conversation, les corrections et la note de prononciation. Gratuite, sans carte bancaire.</p>
    <ol class="small"><li>Ouvre <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a></li><li>Connecte-toi avec ton compte Google et accepte les conditions</li><li>Appuie sur <b>Create API key</b> (Créer une clé API)</li><li>Copie la clé et colle-la ici</li></ol>`}
    <label>Clé API</label><input id="key" type="password" value="${esc(st.key)}" placeholder="AIza…" autocomplete="off" autocapitalize="off">
    <button class="primary wide" onclick="saveKey()">${st.key ? 'Mettre à jour et tester' : 'Enregistrer et tester'}</button>
    <p class="mut small">🔒 Ce que tu dis à l'IA passe par Google. Évite les vrais noms de clients et les infos privées.</p></div>
  <div class="card"><h3>🔊 Voix</h3>
    <label>Accent</label><select onchange="S.settings.accent=this.value;S.settings.voice='';save();render()"><option value="en-US" ${st.accent === 'en-US' ? 'selected' : ''}>Américain 🇺🇸</option><option value="en-GB" ${st.accent === 'en-GB' ? 'selected' : ''}>Britannique 🇬🇧</option></select>
    <label>Voix</label><select onchange="S.settings.voice=this.value;save();speak('Hi! This is how I sound.')">${vs.length ? vs.map(v => `<option value="${esc(v.voiceURI)}" ${pickVoice() === v ? 'selected' : ''}>${esc(v.name)}</option>`).join('') : '<option>Voix par défaut</option>'}</select>
    <label>Vitesse : ${st.rate.toFixed(2)}</label><input type="range" min="0.6" max="1.2" step="0.05" value="${st.rate}" onchange="S.settings.rate=+this.value;save();render();speak('This is my speaking speed.')" style="padding:0">
    <label style="display:flex;gap:10px;align-items:center;color:var(--txt);font-size:16px"><input type="checkbox" style="width:auto;min-height:0" ${st.autoplay ? 'checked' : ''} onchange="S.settings.autoplay=this.checked;save()"> Lire les réponses à voix haute</label>
    <button class="wide" onclick="speak('Hi Matteo! Ready to practice your English?')">Tester la voix</button>
    <details style="margin-top:10px"><summary class="small">Avoir une voix plus naturelle</summary><p class="small mut">Sur l'iPhone : Réglages › Accessibilité › Contenu énoncé › Voix › Anglais. Télécharge une voix « Améliorée » ou « Premium » (ex. Ava, Zoe, Evan), puis reviens la choisir ici.</p></details></div>
  <div class="card"><h3>💾 Mes données</h3><p class="mut small">Sauvegarde tes progrès dans un fichier pour ne rien perdre.</p>
    <button class="wide" onclick="exportData()">Exporter une sauvegarde</button>
    <label class="wide" style="margin-top:10px;text-align:center;border:1px solid var(--line);border-radius:12px;padding:11px;color:var(--txt);font-size:16px;cursor:pointer">Importer une sauvegarde<input type="file" accept=".json" onchange="importData(this.files[0])" style="display:none"></label>
    <button class="wide" style="color:var(--bad)" onclick="resetAll()">Tout effacer</button></div>`;
};
async function saveKey() {
  const k = $('#key').value.trim();
  if (!k) { S.settings.key = ''; S.settings.model = ''; S.settings.models = null; save(); return render(); }
  toast('Test de la clé…');
  try { const m = await pickModels(k); S.settings.key = k; S.settings.models = m; S.settings.model = m[0]; save(); toast('Clé valide ✅ Tu peux parler !'); render(); }
  catch (e) { toast(e.message, 4500); }
}
function exportData() {
  const a = document.createElement('a');
  const data = { ...S, settings: { ...S.settings, key: '' } }; // la clé n'est pas exportée
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = `anglais-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`; a.click();
}
function importData(f) {
  if (!f) return;
  f.text().then(t => {
    const d = JSON.parse(t); if (!d.cards) throw 0;
    if (!confirm('Remplacer tes données actuelles par cette sauvegarde ?')) return;
    const key = S.settings.key; S = Object.assign(fresh(), d); S.settings = Object.assign(fresh().settings, d.settings, { key: key || d.settings?.key || '' }); save(); toast('Sauvegarde importée'); render();
  }).catch(() => toast('Fichier invalide'));
}
function resetAll() { if (confirm('Effacer toutes tes cartes, stats et réglages ? C\'est définitif.')) { localStorage.removeItem(STORE); S = fresh(); save(); go('home'); } }

render();
