// Dose Certa Piscinas — contas e histórico mês a mês (Firebase).
// A firebaseConfig é pública por natureza (é o "endereço" do projeto);
// quem protege os dados são as regras do Firestore (firestore.rules):
// cada usuário logado só acessa os próprios dados.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged }
  from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, addDoc, getDocs, deleteDoc, updateDoc, doc, setDoc, getDoc, query, orderBy, serverTimestamp }
  from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyDPAhJJrxVyp8Acl-CNcyOuIvfiv235TCU',
  authDomain: 'dose-certa-piscinas.firebaseapp.com',
  projectId: 'dose-certa-piscinas',
  storageBucket: 'dose-certa-piscinas.firebasestorage.app',
  messagingSenderId: '63191921853',
  appId: '1:63191921853:web:62bb197bc282cb1fd433d4',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (id) => document.getElementById(id);
const num = (id) => parseFloat(String($(id).value).replace(',', '.')) || 0;
let user = null;
let companyProfile = {};

const APPEARANCE = { clear: 'Cristalina', cloudy: 'Leitosa', 'green-light': 'Verde clara', 'green-dark': 'Verde escura' };
const MONTHS = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];

function setStatus(msg) { $('account-status').textContent = msg; }
function setSaveStatus(msg) { $('save-status').textContent = msg; }

async function loadPoolProfile() {
  const snap = await getDoc(doc(db, 'users', user.uid, 'pools', 'principal'));
  if (!snap.exists()) return;
  const p = snap.data();
  if (p.volume) { $('volume').value = p.volume; $('drain-volume').value = p.volume; calcDrain(); }
  if (p.chlorineType) $('chlorineType').value = String(p.chlorineType);
  $('pool-name').value = p.name || '';
  if (p.shape) selectPoolShape(p.shape);
  $('pool-dimA').value = p.dimA || ''; $('pool-dimB').value = p.dimB || ''; $('pool-dimC').value = p.dimC || '';
  $('pool-volume').value = p.volume || '';
  if (p.chlorineType) $('pool-chlorine').value = String(p.chlorineType);
  renderPoolData(p);
  $('volume').dispatchEvent(new Event('input'));
}

async function savePoolProfile() {
  await setDoc(doc(db, 'users', user.uid, 'pools', 'principal'), {
    volume: num('volume'), chlorineType: num('chlorineType'), updatedAt: serverTimestamp(),
  }, { merge: true });
}

async function saveTest() {
  if (!user) return;
  const test = {
    createdAt: serverTimestamp(),
    date: $('save-date').value || new Date().toLocaleDateString('en-CA'), time: $('save-time').value || new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),
    volume: num('volume'),
    appearance: $('appearance').value,
    ph: num('ph'), alkalinity: num('alkalinity'), chlorine: num('chlorine'),
    cya: $('cya').value === '' ? null : num('cya'),
    hardness: $('hardness').value === '' ? null : num('hardness'),
    chlorineType: num('chlorineType'),
    recipe: $('result').innerText.replace('📋 Copiar receita', '').trim(),
    used: [...document.querySelectorAll('.used-input')].filter(i=>i.value.trim()).map(i=>`${i.dataset.title}: indicado ${i.dataset.dose}, usado ${i.value.trim()}`).join('; '), note: $('save-note').value.trim(), price: num('save-price') || null,
  };
  const target = $('save-target').value;
  if (editingRecord) {
    const { date, time, createdAt, ...rest } = test;
    await updateDoc(doc(db, ...editingRecord.path, editingRecord.id), rest);
    setSaveStatus('✅ Registro atualizado!');
    editingRecord = null;
    loadHistory(); loadClients();
    return;
  }
  if (target) {
    await addDoc(collection(db, 'users', user.uid, 'clients', target, 'visits'), test);
    const c = clients.find((x) => x.id === target);
    setSaveStatus(`✅ Visita salva no histórico de ${c ? c.name : 'cliente'}!`);
    if (c && c.shareCode) { try { await refreshShare(c); } catch(e) {} }
  } else {
    await savePoolProfile();
    await addDoc(collection(db, 'users', user.uid, 'pools', 'principal', 'tests'), test);
    setSaveStatus('✅ Teste salvo no seu histórico!');
    loadHistory();
  }
}

async function loadHistory() {
  const box = $('history');
  if (!user) { box.innerHTML = ''; return; }
  const q = query(collection(db, 'users', user.uid, 'pools', 'principal', 'tests'), orderBy('date', 'desc'));
  const snap = await getDocs(q);
  if (snap.empty) {
    box.innerHTML = '<p class="note">Nenhum teste salvo ainda. Na tela principal, depois da receita, toque em “Salvar no meu histórico”.</p>';
    return;
  }
  const byMonth = new Map();
  snap.forEach((d) => {
    const t = d.data();
    const [y, m] = String(t.date).split('-');
    const key = `${MONTHS[Number(m) - 1]} de ${y}`;
    if (!byMonth.has(key)) byMonth.set(key, []);
    byMonth.get(key).push({ id: d.id, ...t });
  });
  box.innerHTML = '<div class="records-wrap" hidden style="display:none">' + [...byMonth.entries()].map(([month, tests]) => `
    <h3 class="history-month">📅 ${month}</h3>
    ${tests.map((t) => `
      <div class="history-item" data-load="${t.id}" title="Toque para carregar na calculadora"><label class="export-label"><input type="checkbox" class="export-check" data-export-id="${t.id}"> Selecionar p/ exportar</label>
        <strong>${t.date.split('-').reverse().join('/')}${t.time?` às ${t.time}`:''}</strong> · ${APPEARANCE[t.appearance] || t.appearance}
        <div class="history-nums">Alcalinidade ${t.alkalinity} ppm · pH ${String(t.ph).replace('.', ',')} · Cloro ${String(t.chlorine).replace('.', ',')} ppm${t.cya !== null && t.cya !== undefined ? ` · Cianúrico ${t.cya} ppm` : ''}${t.hardness !== null && t.hardness !== undefined ? ` · Dureza ${t.hardness} ppm` : ''}${t.price ? ` · R$ ${Number(t.price).toFixed(2).replace('.', ',')}` : ''}</div>
        ${t.note ? `<div class="history-nums">📝 ${esc(t.note)}</div>` : ''}
        <button class="ghost" data-edit-test="${t.id}">✏️ Editar</button> <button class="ghost" data-export-one="${t.id}">📄 Relatório</button> <button class="ghost" data-export-csv-one="${t.id}">📊 CSV</button> <button class="history-del" data-id="${t.id}" title="Excluir este registro">🗑️</button>
      </div>`).join('')}`).join('') + '</div>';
  const all = [...byMonth.values()].flat();
  renderMetrics($('history-tools'), all, 'Minha piscina');
  box.querySelectorAll('[data-load]').forEach((el) => el.addEventListener('click', (e) => {
    if (e.target.closest('button') || e.target.closest('.export-check') || e.target.closest('label')) return;
    const t = all.find((x) => x.id === el.dataset.load);
    if (t) loadIntoCalculator(t);
  }));
  box.querySelectorAll('[data-edit-test]').forEach((btn) => btn.addEventListener('click', () => {
    const t = all.find((x) => x.id === btn.dataset.editTest);
    if (!t) return;
    editingRecord = { path: ['users', user.uid, 'pools', 'principal', 'tests'], id: t.id };
    loadIntoCalculator(t);
    setSaveStatus('✏️ Editando registro: corrija os números, veja a receita e toque em Salvar para atualizar o mesmo registro.');
  }));
  box.querySelectorAll('[data-export-one]').forEach((btn) => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const t = all.find((x) => x.id === btn.dataset.exportOne);
    if (t) exportReport('Minha piscina', [t]);
  }));
  box.querySelectorAll('[data-export-csv-one]').forEach((btn) => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const t = all.find((x) => x.id === btn.dataset.exportCsvOne);
    if (t) exportCSV('Minha piscina', [t]);
  }));
  box.querySelectorAll('.history-del').forEach((btn) => btn.addEventListener('click', async () => {
    if (!(await confirmBox('🗑️ Excluir registro?', 'Este registro sai do histórico para sempre. Não tem volta.'))) return;
    await deleteDoc(doc(db, 'users', user.uid, 'pools', 'principal', 'tests', btn.dataset.id));
    loadHistory();
  }));
}

onAuthStateChanged(auth, async (u) => {
  user = u;
  $('menu-user-name').textContent = u ? (u.displayName || 'Minha conta') : 'Você não entrou ainda';
  $('menu-user-email').textContent = u ? u.email : 'Entre para salvar sua piscina e seu histórico';
  $('menu-account-btn').textContent = u ? 'Sair da conta' : 'Entrar com Google';
  const photo = u && u.photoURL;
  $('menu-avatar-img').hidden = !photo;
  $('menu-avatar').hidden = !!photo;
  if (photo) $('menu-avatar-img').src = photo;
  $('login-btn').hidden = !!u;
  $('save-bar').hidden = !u;
  $('account-box').hidden = !u;
  if (u) {
    setStatus(`Olá, ${u.displayName || u.email}!`);
    renderPoolData(null);
    try { await loadPoolProfile(); await loadHistory(); await loadClients(); await loadTemplates(); await loadCompany(); }
    catch (e) { setStatus('Não consegui carregar seu histórico agora. Tente recarregar a página.'); }
  }
});

$('login-btn').addEventListener('click', async () => {
  try { await signInWithPopup(auth, new GoogleAuthProvider()); }
  catch (e) { setStatus('O login não foi concluído. Toque de novo para tentar.'); }
});
let savingTest = false;
let lastSavedKey = '';
$('save-test-btn').addEventListener('click', async () => {
  const _ph=Number($('ph').value); if (!($('ph').value) || _ph<0 || _ph>14 || Number($('alkalinity').value)<0 || Number($('chlorine').value)<0) { $('save-status').textContent='⚠️ Confira os números antes de salvar.'; return; }
  if (savingTest) return;
  const key = [$('save-target').value, $('volume').value, $('appearance').value, $('ph').value, $('alkalinity').value, $('chlorine').value, $('cya').value, $('hardness').value, $('save-note').value, $('save-price').value].join('|');
  if (!editingRecord && key === lastSavedKey) { setSaveStatus('✅ Esse teste já foi salvo. Mude algum número para salvar um novo.'); return; }
  savingTest = true;
  $('save-test-btn').disabled = true;
  $('save-test-btn').textContent = 'Salvando…';
  try { await saveTest(); lastSavedKey = key; }
  catch (e) { setSaveStatus('Não consegui salvar agora. Confira a internet e tente de novo.'); }
  finally { savingTest = false; $('save-test-btn').disabled = false; $('save-test-btn').textContent = 'Salvar'; }
});

$('menu-account-btn').addEventListener('click', async () => {
  if (user) { await signOut(auth); return; }
  try { await signInWithPopup(auth, new GoogleAuthProvider()); }
  catch (e) { setStatus('O login não foi concluído. Toque de novo para tentar.'); }
});

const toggleMenu = (open) => { $('side-menu').hidden = !open; $('menu-overlay').hidden = !open; document.body.style.overflow = open ? 'hidden' : ''; };
$('menu-btn').addEventListener('click', () => toggleMenu(true));
$('menu-close').addEventListener('click', () => toggleMenu(false));
$('menu-overlay').addEventListener('click', () => toggleMenu(false));
document.querySelectorAll('.menu-links a').forEach((a) => a.addEventListener('click', () => toggleMenu(false)));

const openPoolScreen = (e) => { if (e) e.preventDefault(); toggleMenu(false); $('historico').hidden = false; document.body.style.overflow = 'hidden'; };
const closePoolScreen = () => { $('historico').hidden = true; document.body.style.overflow = ''; };
$('open-my-pool').addEventListener('click', openPoolScreen);
$('open-clients').addEventListener('click', (e) => { e.preventDefault(); toggleMenu(false); $('clientes').hidden = false; document.body.style.overflow = 'hidden'; document.querySelectorAll('#clients-tabs a').forEach((x) => x.classList.remove('active'));
  $('earnings').hidden = true; $('templates-box').hidden = true; $('clients-intro').hidden = true;
  $('show-client-form').hidden = true; $('clients-list').hidden = true; $('client-detail').hidden = true; $('client-form').hidden = true;
  document.querySelectorAll('#clientes .grid').forEach((g) => { g.hidden = true; });
  loadClients(); });
$('clients-back').addEventListener('click', () => { $('clientes').hidden = true; document.body.style.overflow = ''; });
$('pool-back').addEventListener('click', closePoolScreen);

// ---- Modo profissional: clientes ----
let clients = [];
let editingClientId = null;
let editingRecord = null; // {path:[...], id}
function confirmBox(title, text, okLabel = 'Excluir') {
  return new Promise((resolve) => {
    const o = document.createElement('div');
    o.className = 'modal-overlay';
    o.innerHTML = `<div class="modal-box"><h3>${title}</h3><p>${text}</p>
      <div class="modal-actions"><button class="ghost" data-no>Voltar</button>
      <button class="modal-danger" data-yes>${okLabel}</button></div></div>`;
    document.body.appendChild(o);
    o.querySelector('[data-yes]').onclick = () => { o.remove(); resolve(true); };
    o.querySelector('[data-no]').onclick = () => { o.remove(); resolve(false); };
    o.onclick = (e) => { if (e.target === o) { o.remove(); resolve(false); } };
  });
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function loadClients() {
  const box = $('clients-list');
  if (!user) { $('clients-status').textContent = 'Entre na sua conta pelo menu ☰ para cadastrar clientes.'; box.innerHTML = ''; return; }
  $('clients-status').textContent = '';
  const snap = await getDocs(collection(db, 'users', user.uid, 'clients'));
  clients = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  renderEarnings();
  $('save-target').innerHTML = '<option value="">🏊 Meu histórico (minha piscina)</option>' +
    clients.map((c) => `<option value="${c.id}">👥 Cliente: ${esc(c.name)}</option>`).join('');
  $('drain-target').innerHTML = '<option value="">🏊 Minha piscina / volume da calculadora</option>' +
    clients.map((c) => `<option value="${c.id}">👥 Cliente: ${esc(c.name)}</option>`).join('');
  if (!clients.length) { box.innerHTML = '<p class="note">Nenhum cliente ainda. Cadastre o primeiro acima.</p>'; return; }
  const term = ($('client-search').value || '').toLowerCase();
  const typeFilter = $('client-filter').value;
  const visible = clients.filter((c) => (!typeFilter || (c.type || 'pessoa') === typeFilter) &&
    (!term || `${c.name} ${c.address || ''} ${c.phone || ''}`.toLowerCase().includes(term)));
  box.innerHTML = (visible.length ? '' : '<p class="note">Nenhum cliente encontrado com esse filtro.</p>') + visible.map((c) => `
    <div class="client-item" id="client-item-${c.id}">
      <strong>${c.type === 'empresa' ? '🏢' : '👤'} ${esc(c.name)}</strong>${c.day ? ` · visita ${esc(c.day)}${c.time ? ` às ${esc(c.time)}` : ''}` : ''}
      <div class="history-nums">${c.volume ? `${Number(c.volume).toLocaleString('pt-BR')} litros` : 'volume não informado'}${c.shape ? ` · ${{rect:'retangular',square:'quadrada',round:'redonda',oval:'oval'}[c.shape]}` : ''}${c.chlorineType ? ` · cloro ${c.chlorineType}%` : ''}${c.address ? ` · ${esc(c.address)}` : ''}${c.phone ? ` · ${esc(c.phone)}` : ''}${c.price ? ` · mensalidade R$ ${Number(c.price).toFixed(2).replace('.', ',')}` : ''}</div>${c.note ? `<div class="history-nums">📝 ${esc(c.note)}</div>` : ''}
      <div class="client-actions">
        <button data-act="use" data-id="${c.id}">🧪 Usar na calculadora</button>
        <button data-act="hist" data-id="${c.id}">📒 Histórico</button>
        <button data-act="share" data-id="${c.id}">🔗 Convidar para ver</button>
        <select id="share-days-${c.id}" title="Validade do convite"><option value="0">Convite sem expirar</option><option value="7">Expira em 7 dias</option><option value="30">Expira em 30 dias</option><option value="90">Expira em 90 dias</option></select>
        <button data-act="edit" data-id="${c.id}">✏️ Editar</button>
        ${c.phone ? `<button data-act="wa-menu" data-id="${c.id}">💬 WhatsApp ▾</button>` : ''}
        <button data-act="del" data-id="${c.id}">🗑️ Excluir</button>
      </div>
      <div class="wa-menu" id="wa-menu-${c.id}" hidden>
        <button data-act="wa-lembrete" data-id="${c.id}">⏰ Lembrete da visita</button>
        <button data-act="wa-caminho" data-id="${c.id}">🚗 Estou a caminho</button>
        <button data-act="wa-feita" data-id="${c.id}">✅ Manutenção feita</button>
        <button data-act="wa-outra" data-id="${c.id}">✏️ Outra mensagem</button>
        ${customTemplates.map((t,i)=>`<button data-act="wa-custom-${i}" data-id="${c.id}">💬 ${esc(t.name)}</button>`).join('')}
      </div>
    </div>`).join('');
  box.querySelectorAll('button[data-act]').forEach((btn) => btn.addEventListener('click', () => clientAction(btn.dataset.act, btn.dataset.id)));
}
function closeClientPanels(except = '') {
  if (except !== 'invite') document.querySelectorAll('.invite-card').forEach((el) => el.remove());
  if (except !== 'hist') $('client-detail').innerHTML = '';
  if (except !== 'wa') document.querySelectorAll('.wa-menu').forEach((el) => { el.hidden = true; });
  if (except !== 'form') { $('client-form').hidden = true; $('show-client-form').textContent = '➕ Adicionar novo cliente'; }
}
async function clientAction(act, id) {
  const c = clients.find((x) => x.id === id);
  if (!c) return;
  if (act === 'use') {
    if (c.volume) $('volume').value = c.volume;
    if (c.chlorineType) $('chlorineType').value = String(c.chlorineType);
    $('volume').dispatchEvent(new Event('input'));
    $('clientes').hidden = true; document.body.style.overflow = '';
    $('save-target').value = id;
    document.getElementById('calculadora').scrollIntoView({ behavior: 'smooth' });
  }
  if (act === 'save') {
    await addDoc(collection(db, 'users', user.uid, 'clients', id, 'visits'), {
      date: $('save-date').value || new Date().toLocaleDateString('en-CA'), time: $('save-time').value || new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}), createdAt: serverTimestamp(),
      appearance: $('appearance').value, ph: num('ph'), alkalinity: num('alkalinity'),
      chlorine: num('chlorine'), cya: $('cya').value === '' ? null : num('cya'),
      hardness: $('hardness').value === '' ? null : num('hardness'),
      recipe: $('result').innerText.replace('📋 Copiar receita', '').trim(),
      used: [...document.querySelectorAll('.used-input')].filter(i=>i.value.trim()).map(i=>`${i.dataset.title}: indicado ${i.dataset.dose}, usado ${i.value.trim()}`).join('; '), note: $('save-note').value.trim(), price: num('save-price') || null,
    });
    $('clients-status').textContent = `✅ Visita salva no histórico de ${c.name}.`;
  }
  if (act === 'hist') {
    if ($('client-detail').innerHTML.trim()) { $('client-detail').innerHTML = ''; return; }
    closeClientPanels('hist');
    const q = query(collection(db, 'users', user.uid, 'clients', id, 'visits'), orderBy('date', 'desc'));
    const snap = await getDocs(q);
    const visits = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    $('client-detail').innerHTML = `<h3>📒 Histórico de ${esc(c.name)}</h3><div id="client-metrics"></div>` + (snap.empty
      ? '<p class="note">Nenhuma visita salva ainda.</p>'
      : '<div class="records-wrap" hidden style="display:none">' + snap.docs.map((d) => { const v = d.data(); v._id = d.id; return `<div class="history-item" data-visit="${d.id}" title="Toque para carregar na calculadora"><label class="export-label"><input type="checkbox" class="export-check" data-export-id="${d.id}"> Selecionar p/ exportar</label><strong>${v.date.split('-').reverse().join('/')}${v.time?` às ${v.time}`:''}</strong> · ${APPEARANCE[v.appearance] || v.appearance}<div class="history-nums">Alcalinidade ${v.alkalinity} ppm · pH ${String(v.ph).replace('.', ',')} · Cloro ${String(v.chlorine).replace('.', ',')} ppm</div><button class="ghost" data-edit-visit="${d.id}">✏️ Editar</button> <button class="ghost" data-export-one-visit="${d.id}">📄 Relatório</button> <button class="ghost" data-export-csv-one-visit="${d.id}">📊 CSV</button> <button class="history-del" data-del-visit="${d.id}" title="Excluir este registro">🗑️</button></div>`; }).join('') + '</div>');
    renderMetrics($('client-metrics'), visits, c.name);
    $('client-detail').querySelectorAll('[data-edit-visit]').forEach((btn) => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const v = visits.find((x) => x.id === btn.dataset.editVisit);
      if (!v) return;
      editingRecord = { path: ['users', user.uid, 'clients', id, 'visits'], id: v.id };
      loadIntoCalculator(v);
      setSaveStatus('✏️ Editando visita: corrija os números, veja a receita e toque em Salvar para atualizar o mesmo registro.');
    }));
    $('client-detail').querySelectorAll('[data-export-one-visit]').forEach((btn) => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const v = visits.find((x) => x.id === btn.dataset.exportOneVisit);
      if (v) exportReport(c.name, [v]);
    }));
    $('client-detail').querySelectorAll('[data-export-csv-one-visit]').forEach((btn) => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const v = visits.find((x) => x.id === btn.dataset.exportCsvOneVisit);
      if (v) exportCSV(c.name, [v]);
    }));
    $('client-detail').querySelectorAll('[data-del-visit]').forEach((btn) => btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!(await confirmBox('🗑️ Excluir registro?', 'Este registro sai do histórico para sempre. Não tem volta.'))) return;
      await deleteDoc(doc(db, 'users', user.uid, 'clients', id, 'visits', btn.dataset.delVisit));
      $('client-detail').innerHTML = '';
      await clientAction('hist', id);
      const repBtn = $('client-detail').querySelector('[data-toggle-export]');
      if (repBtn) repBtn.click();
    }));
    $('client-detail').querySelectorAll('[data-visit]').forEach((el) => el.addEventListener('click', (e) => {
      if (e.target.closest('button') || e.target.closest('.export-check') || e.target.closest('label')) return;
      const v = snap.docs.map((d) => d.data()).find((x, i) => snap.docs[i].id === el.dataset.visit);
      if (v) loadIntoCalculator({ ...v, volume: c.volume });
    }));
    const hItem = document.getElementById(`client-item-${id}`);
    if (hItem) hItem.after($('client-detail'));
    $('client-detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  if (act === 'edit') {
    if (!$('client-form').hidden && editingClientId === id) { closeClientPanels(); editingClientId = null; return; }
    closeClientPanels('form');
    editingClientId = id;
    $('client-name').value = c.name || ''; $('client-type').value = c.type || 'pessoa'; $('client-phone').value = c.phone || '';
    $('client-address').value = c.address || ''; $('client-volume').value = c.volume || '';
    $('client-price').value = c.price || ''; $('client-note').value = c.note || '';
    $('client-day').value = c.day || ''; $('client-time').value = c.time || '';
    if (c.chlorineType) $('client-chlorine').value = String(c.chlorineType);
    if (c.shape) selectClientShape(c.shape);
    $('client-dimA').value = c.dimA || ''; $('client-dimB').value = c.dimB || ''; $('client-dimC').value = c.dimC || '';
    calcClientVolume();
    const editItem = document.getElementById(`client-item-${id}`);
    if (editItem) editItem.after($('client-form'));
    $('client-form').hidden = false;
    $('show-client-form').textContent = '✕ Fechar cadastro';
    $('add-client-btn').textContent = `Salvar alterações de ${c.name}`;
    const item = document.getElementById(`client-item-${id}`);
    if (item) item.after($('client-form'));
    $('client-form').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  if (act === 'wa-menu') { closeClientPanels('wa');
    const menu = $(`wa-menu-${id}`);
    menu.hidden = !menu.hidden;
    return;
  }
  if (act.startsWith('wa-')) {
    const kind = act.slice(3);
    const tpl = kind.startsWith('custom-') ? (customTemplates[Number(kind.slice(7))]||{}).text || '' : templates[kind] || DEFAULT_TEMPLATES[kind];
    const msg = tpl.replaceAll('{cliente}', c.name)
      .replaceAll('{dia}', c.day || 'combinado')
      .replaceAll('{horario}', c.time || 'horário combinado')
      .replaceAll('{receita}', $('result').innerText.replace('📋 Copiar receita', '').trim());
    window.open(`https://wa.me/55${String(c.phone).replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`, '_blank');
  }
  if (act === 'share') {
    if (document.querySelector('.invite-card')) { document.querySelectorAll('.invite-card').forEach((el) => el.remove()); return; }
    closeClientPanels('invite');
    const daysSel = document.getElementById(`share-days-${id}`);
    try {
      let code, link, expiresAt;
      if (c.shareCode) {
        const existing = await getDoc(doc(db, 'shares', c.shareCode));
        if (existing.exists()) { code = c.shareCode; expiresAt = existing.data().expiresAt || null; link = `${location.origin}${location.pathname}?ver=${code}`; }
      }
      if (!code) ({ code, link, expiresAt } = await shareClient(c, daysSel ? Number(daysSel.value) : 0));
      const box = document.createElement('div');
      document.querySelectorAll('.invite-card').forEach((el) => el.remove());
      box.className = 'invite-card';
      box.innerHTML = `<h3>Convide quem você quiser 🏊</h3>
        <p>Mande este código — ou o link — para quem acompanha a piscina de <strong>${c.type === 'empresa' ? '🏢' : '👤'} ${esc(c.name)}</strong>: síndico, morador, família. O mesmo código serve para todo mundo entrar, enquanto estiver ativo, e se atualiza sozinho a cada visita salva.</p>
        <div class="invite-code">${code}</div>
        <p class="invite-valid">${expiresAt ? `Válido até ${new Date(expiresAt).toLocaleDateString('pt-BR')}` : 'Sem prazo para expirar'}</p>
        <button class="invite-share" data-share>Compartilhar convite</button>
        <div class="invite-actions">
          <button data-copy="${link}">Copiar link</button>
          <button data-copy="${code}">Copiar código</button>
          <button data-new>Gerar código novo</button>
          <button data-cancel>Cancelar convite</button>
        </div>
        <p style="margin-top:10px"><a href="${link}" target="_blank">${link}</a></p>
        <div class="invite-actions"><button data-collapse>▲ Recolher</button></div>`;
      box.querySelector('[data-collapse]').addEventListener('click', () => box.remove());
      box.querySelector('[data-share]').addEventListener('click', async () => {
        const text = `Acompanhe a piscina de ${c.name} pelo Dose Certa Piscinas. Código: ${code} · Link: ${link}`;
        if (navigator.share) { try { await navigator.share({ title: 'Convite Dose Certa Piscinas', text, url: link }); } catch(e) {} }
        else { navigator.clipboard.writeText(text); box.querySelector('[data-share]').textContent = '✅ Convite copiado!'; }
      });
      box.querySelector('[data-new]').addEventListener('click', async () => {
        const daysSel = document.getElementById(`share-days-${id}`);
        const fresh = await shareClient(c, daysSel ? Number(daysSel.value) : 0);
        box.querySelector('.invite-code').textContent = fresh.code;
        box.querySelector('.invite-valid').textContent = fresh.expiresAt ? `Válido até ${new Date(fresh.expiresAt).toLocaleDateString('pt-BR')}` : 'Sem prazo para expirar';
        const linkEl = box.querySelector('p a'); linkEl.href = fresh.link; linkEl.textContent = fresh.link;
        box.querySelectorAll('[data-copy]')[0].dataset.copy = fresh.link;
        box.querySelectorAll('[data-copy]')[1].dataset.copy = fresh.code;
      });
      box.querySelector('[data-cancel]').addEventListener('click', async () => {
        if (!(await confirmBox('Cancelar convite?', 'Quem tem o link ou o código perde o acesso na hora.', 'Cancelar convite'))) return;
        await deleteDoc(doc(db, 'shares', code));
        await setDoc(doc(db, 'users', user.uid, 'clients', id), { shareCode: null }, { merge: true });
        box.innerHTML = '<h3>Convite cancelado</h3><p>O link e o código antigos não funcionam mais.</p><button class="invite-share" data-regen>Gerar um convite novo</button><div class="invite-actions"><button data-collapse>▲ Recolher</button></div>';
        box.querySelector('[data-collapse]').addEventListener('click', () => box.remove());
        box.querySelector('[data-regen]').addEventListener('click', () => { box.remove(); clientAction('share', id); });
      });
      document.getElementById(`wa-menu-${id}`).parentElement.appendChild(box);
      box.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => { navigator.clipboard.writeText(b.dataset.copy); b.textContent = '✅ Copiado!'; }));
    } catch (e) {
      alert('Não consegui criar o link. Provavelmente falta liberar a regra de compartilhamento no Firebase (o Vicente já sabe o passo).');
    }
  }
  if (act === 'del') {
    if (!(await confirmBox('🗑️ Excluir cliente?', `O cliente ${c.name} sai da sua lista para sempre. Não tem volta.`))) return;
    await deleteDoc(doc(db, 'users', user.uid, 'clients', id));
    $('client-detail').innerHTML = '';
    loadClients();
  }
}
$('add-client-btn').addEventListener('click', async () => {
  if (!user) { $('client-form-status').textContent = '⚠️ Entre na sua conta pelo menu ☰ primeiro.'; return; }
  const name = $('client-name').value.trim();
  if (!name) { $('client-form-status').textContent = '⚠️ Falta o nome do cliente — digite o nome para salvar.'; $('client-name').focus(); $('client-name').scrollIntoView({behavior:'smooth',block:'center'}); return; }
  const data = {
    name, type: $('client-type').value, phone: $('client-phone').value.trim(), address: $('client-address').value.trim(),
    volume: num('client-volume') || null, day: $('client-day').value, time: $('client-time').value || '',
    price: num('client-price') || null, note: $('client-note').value.trim(),
    chlorineType: num('client-chlorine'), shape: clientShape, dimA: num('client-dimA') || null, dimB: num('client-dimB') || null, dimC: num('client-dimC') || null,
  };
  if (editingClientId) {
    await setDoc(doc(db, 'users', user.uid, 'clients', editingClientId), data, { merge: true });
    editingClientId = null;
    $('add-client-btn').textContent = 'Salvar cliente';
  } else {
    await addDoc(collection(db, 'users', user.uid, 'clients'), { ...data, createdAt: serverTimestamp() });
  }
  ['client-name','client-phone','client-address','client-volume','client-price','client-note','client-time'].forEach((i) => { $(i).value = ''; });
  $('client-day').value = '';
  $('clients-status').textContent = `✅ Cliente ${name} salvo!`; $('client-form-status').textContent = '';
  $('client-form').hidden = true;
  $('show-client-form').textContent = '➕ Adicionar novo cliente';
  $('clients-list').hidden = false;
  $('clients-search-grid').hidden = false;
  $('client-detail').hidden = false;
  loadClients();
});

function loadIntoCalculator(t) {
  if (t.volume) $('volume').value = t.volume;
  if (t.appearance) {
    $('appearance').value = t.appearance;
    document.querySelectorAll('.appearance-btn').forEach((b) => b.classList.toggle('selected', b.dataset.value === t.appearance));
  }
  $('ph').value = t.ph ?? ''; $('alkalinity').value = t.alkalinity ?? ''; $('chlorine').value = t.chlorine ?? '';
  $('cya').value = t.cya ?? ''; $('hardness').value = t.hardness ?? '';
  if (t.chlorineType) $('chlorineType').value = String(t.chlorineType);
  $('save-note').value = t.note || ''; $('save-price').value = t.price || '';
  closePoolScreen();
  $('client-detail').innerHTML = '';
  $('clientes').hidden = true; document.body.style.overflow = '';
  $('volume').dispatchEvent(new Event('input'));
  document.getElementById('calculadora').scrollIntoView({ behavior: 'smooth' });
}


function renderPoolData(p) {
  if (!p || !p.volume) {
    $('pool-form').hidden = false; $('edit-pool-btn').hidden = true;
    $('pool-data').innerHTML = '<strong>🏊 Você ainda não cadastrou sua piscina</strong><div class="history-nums">Preencha nome, volume e tipo de cloro aqui embaixo e toque em Salvar. Depois disso, a calculadora já abre com os dados da sua piscina toda vez que você entrar.</div>';
    return;
  }
  $('pool-form').hidden = true; $('edit-pool-btn').hidden = false;
  $('pool-data').innerHTML = `<strong>🏊 ${esc(p.name || 'Minha piscina')}</strong><div class="history-nums">${Number(p.volume).toLocaleString('pt-BR')} litros${p.shape ? ` · ${{rect:'retangular',square:'quadrada',round:'redonda',oval:'oval'}[p.shape]}` : ''} · cloro ${p.chlorineType || 65}%</div><div class="history-nums">Ao entrar na conta, a calculadora já abre com esses dados.</div>`;
}
$('save-pool-btn').addEventListener('click', async () => {
  if (!user) return;
  const data = { name: $('pool-name').value.trim(), volume: num('pool-volume') || null, chlorineType: num('pool-chlorine'), shape: poolShape, dimA: num('pool-dimA') || null, dimB: num('pool-dimB') || null, dimC: num('pool-dimC') || null, updatedAt: serverTimestamp() };
  await setDoc(doc(db, 'users', user.uid, 'pools', 'principal'), data, { merge: true });
  if (data.volume) { $('volume').value = data.volume; $('drain-volume').value = data.volume; calcDrain(); }
  $('chlorineType').value = String(data.chlorineType);
  $('volume').dispatchEvent(new Event('input'));
  renderPoolData(data);
  $('pool-status').textContent = '✅ Piscina salva! A calculadora já está com esses dados.';
});

$('show-client-form').addEventListener('click', () => {
  const form = $('client-form');
  form.hidden = !form.hidden;
  $('show-client-form').textContent = form.hidden ? '➕ Adicionar novo cliente' : '✕ Fechar cadastro';
  const adding = !form.hidden && !editingClientId;
  $('clients-list').hidden = adding;
  $('clients-search-grid').hidden = adding;
  $('client-detail').hidden = adding;
  if (adding) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (!form.hidden) $('client-name').focus();
});

let poolShape = '';
function selectPoolShape(shape) {
  poolShape = shape;
  document.querySelectorAll('.shape-btn').forEach((b) => b.classList.toggle('selected', b.dataset.shape === shape));
  $('pool-dims').hidden = !shape;
  $('pool-dimB-field').hidden = shape === 'round' || shape === 'square';
  $('pool-dimA-label').textContent = shape === 'round' ? 'Diâmetro (m)' : shape === 'oval' ? 'Diâmetro maior (m)' : shape === 'square' ? 'Lado (m)' : 'Comprimento (m)';
  $('pool-dimB-label').textContent = shape === 'oval' ? 'Diâmetro menor (m)' : 'Largura (m)';
  calcPoolVolume();
}
function calcPoolVolume() {
  const a = num('pool-dimA'), b = num('pool-dimB'), c = num('pool-dimC');
  let v = 0;
  if (poolShape === 'rect') v = a * b * c * 1000;
  if (poolShape === 'square') v = a * a * c * 1000;
  if (poolShape === 'round') v = a * a * c * 785;
  if (poolShape === 'oval') v = a * b * c * 785;
  if (v > 0) {
    $('pool-volume').value = Math.round(v);
    $('pool-volume-calc').textContent = `📐 Pelas medidas, sua piscina tem cerca de ${Math.round(v).toLocaleString('pt-BR')} litros.`;
  } else $('pool-volume-calc').textContent = '';
}
document.querySelectorAll('.shape-btn').forEach((btn) => btn.addEventListener('click', () => selectPoolShape(btn.dataset.shape)));
['pool-dimA','pool-dimB','pool-dimC'].forEach((id) => $(id).addEventListener('input', calcPoolVolume));

$('edit-pool-btn').addEventListener('click', () => {
  $('pool-form').hidden = false;
  $('edit-pool-btn').hidden = true;
  $('pool-form').scrollIntoView({ behavior: 'smooth' });
});

let clientShape = '';
function selectClientShape(shape) {
  clientShape = shape;
  document.querySelectorAll('.client-shape-btn').forEach((b) => b.classList.toggle('selected', b.dataset.shape === shape));
  $('client-dims').hidden = !shape;
  $('client-dimB-field').hidden = shape === 'round' || shape === 'square';
  $('client-dimA-label').textContent = shape === 'round' ? 'Diâmetro (m)' : shape === 'oval' ? 'Diâmetro maior (m)' : shape === 'square' ? 'Lado (m)' : 'Comprimento (m)';
  $('client-dimB-label').textContent = shape === 'oval' ? 'Diâmetro menor (m)' : 'Largura (m)';
  calcClientVolume();
}
function calcClientVolume() {
  const a = num('client-dimA'), b = num('client-dimB'), c = num('client-dimC');
  let v = 0;
  if (clientShape === 'rect') v = a * b * c * 1000;
  if (clientShape === 'square') v = a * a * c * 1000;
  if (clientShape === 'round') v = a * a * c * 785;
  if (clientShape === 'oval') v = a * b * c * 785;
  if (v > 0) {
    $('client-volume').value = Math.round(v);
    $('client-volume-calc').textContent = `📐 Pelas medidas, a piscina do cliente tem cerca de ${Math.round(v).toLocaleString('pt-BR')} litros.`;
  } else $('client-volume-calc').textContent = '';
}
document.querySelectorAll('.client-shape-btn').forEach((btn) => btn.addEventListener('click', () => selectClientShape(btn.dataset.shape)));
['client-dimA','client-dimB','client-dimC'].forEach((id) => $(id).addEventListener('input', calcClientVolume));

const DEFAULT_TEMPLATES = {
  caminho: 'Olá {cliente}! Estou a caminho para cuidar da sua piscina (visita das {horario}). Chego em breve! 🏊',
  lembrete: 'Olá {cliente}! Passando para lembrar que {dia} às {horario} é a manutenção da sua piscina. Qualquer mudança, me avise por aqui. 👍',
  feita: 'Olá {cliente}! Manutenção da piscina feita hoje ✅ Segue o relatório:\n\n{receita}',
  outra: 'Olá {cliente}! Tudo bem?',
};
let templates = { ...DEFAULT_TEMPLATES };
let customTemplates = [];
async function loadTemplates() {
  if (!user) return;
  const snap = await getDoc(doc(db, 'users', user.uid, 'profile', 'messages'));
  if (snap.exists()) { const d = snap.data(); customTemplates = d.custom || []; delete d.custom; templates = { ...DEFAULT_TEMPLATES, ...d }; }
  renderCustomTemplates();
  $('tpl-caminho').value = templates.caminho;
  $('tpl-lembrete').value = templates.lembrete;
  $('tpl-feita').value = templates.feita;
  $('tpl-outra').value = templates.outra;
}
$('save-templates-btn').addEventListener('click', async () => {
  if (!user) return;
  templates = { caminho: $('tpl-caminho').value, lembrete: $('tpl-lembrete').value, feita: $('tpl-feita').value, outra: $('tpl-outra').value };
  await setDoc(doc(db, 'users', user.uid, 'profile', 'messages'), { ...templates, custom: customTemplates }, { merge: true });
  $('templates-status').textContent = '✅ Mensagens salvas na sua conta!';
});

function calcDrain() {
  if (!$('drain-volume').value && num('volume')) $('drain-volume').value = num('volume');
  if (!$('drain-cya').value && $('cya').value) $('drain-cya').value = $('cya').value;
  if (!$('drain-hardness').value && $('hardness').value) $('drain-hardness').value = $('hardness').value;
  const vol = num('drain-volume') || num('volume');
  const cya = num('drain-cya'), hard = num('drain-hardness');
  const parts = [];
  const line = (label, current, target) => {
    if (!current) return;
    if (current <= target) { parts.push(`✅ <strong>${label} ${current} ppm</strong> já está no alvo (${target} ppm ou menos) — não precisa drenar por isso.`); return; }
    const pct = (1 - target / current) * 100;
    const liters = vol ? Math.round(vol * pct / 100) : 0;
    parts.push(`💧 <strong>${label} ${current} → ${target} ppm:</strong> troque <strong>${pct.toFixed(0)}%</strong> da água${liters ? ` = cerca de <strong>${liters.toLocaleString('pt-BR')} litros</strong>` : ''}. Marque o nível com fita antes, drene até baixar essa parte, complete com água nova e reteste.`);
  };
  line('Cianúrico', cya, 40);
  line('Dureza cálcica', hard, 300);
  if (cya > 40 && hard > 300) parts.push('📌 Os dois estão altos: vale a <strong>maior</strong> das duas trocas — ela resolve os dois de uma vez.');
  $('drain-result').innerHTML = parts.length ? parts.map((p) => `<p>${p}</p>`).join('') : '<p>Digite o cianúrico ou a dureza de hoje para ver quanto trocar.</p>';
}
['drain-volume','drain-cya','drain-hardness'].forEach((id) => $(id).addEventListener('input', calcDrain));
$('drain-target').addEventListener('change', () => {
  const c = clients.find((x) => x.id === $('drain-target').value);
  $('drain-volume').value = c && c.volume ? c.volume : (num('volume') || '');
  calcDrain();
});
calcDrain();

// ===== Metricas, exportacao e convite =====
function metricsHTML(tests) {
  const rows = [...tests].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  if (!rows.length) return '';
  const avg = (k) => { const v = rows.map(t=>t[k]).filter(x=>x!==null&&x!==undefined&&x!=='').map(Number).filter(Number.isFinite); return v.length ? (v.reduce((a,b)=>a+b,0)/v.length) : null; };
  const fmt = (v,d=1) => v===null?'—':v.toFixed(d).replace('.',',');
  const pts = (k,min,max) => rows.map((t,i)=>{ const v=Number(t[k]); if(!Number.isFinite(v)) return null;
    const x = rows.length===1?150:20+i*(260/(rows.length-1)); const y = 90-((v-min)/(max-min))*75; return `${x.toFixed(0)},${Math.max(8,Math.min(92,y)).toFixed(0)}`;}).filter(Boolean).join(' ');
  return `<div class="metrics">
    <h3>📊 Métricas (${rows.length} registro${rows.length>1?'s':''})</h3><p class="note">A tabelinha de cima é a <strong>média</strong> de todos os registros: soma tudo e divide pela quantidade. Com 1 registro só, a média é ele mesmo. O gráfico mostra como pH e cloro foram mudando visita a visita.</p>
    <div class="table-wrap"><table><thead><tr><th>Média</th><th>Alcalinidade</th><th>pH</th><th>Cloro</th><th>Cianúrico</th><th>Dureza</th></tr></thead>
    <tbody><tr><td>Valor</td><td>${fmt(avg('alkalinity'),0)} ppm</td><td>${fmt(avg('ph'),2)}</td><td>${fmt(avg('chlorine'),2)} ppm</td><td>${fmt(avg('cya'),0)} ppm</td><td>${fmt(avg('hardness'),0)} ppm</td></tr></tbody></table></div>
    <svg viewBox="0 0 300 100" style="width:100%;background:#f0f9ff;border-radius:12px;margin-top:8px" role="img" aria-label="Gráfico das métricas ao longo do tempo">
      <polyline points="${pts('ph',6.5,8.5)}" fill="none" stroke="#0284c7" stroke-width="2.5"/>
      ${pts('ph',6.5,8.5).split(' ').filter(Boolean).map(p=>{const[x,y]=p.split(',');return `<circle cx="${x}" cy="${y}" r="3.5" fill="#0284c7"/>`;}).join('')}
      <polyline points="${pts('alkalinity',0,200)}" fill="none" stroke="#9333ea" stroke-width="2.5"/>
      ${pts('alkalinity',0,200).split(' ').filter(Boolean).map(p=>{const[x,y]=p.split(',');return `<circle cx="${x}" cy="${y}" r="3.5" fill="#9333ea"/>`;}).join('')}
      <polyline points="${pts('chlorine',0,5)}" fill="none" stroke="#16a34a" stroke-width="2.5"/>
      ${pts('chlorine',0,5).split(' ').filter(Boolean).map(p=>{const[x,y]=p.split(',');return `<circle cx="${x}" cy="${y}" r="3.5" fill="#16a34a"/>`;}).join('')}
      <polyline points="${pts('cya',0,100)}" fill="none" stroke="#ea580c" stroke-width="2.5"/>
      ${pts('cya',0,100).split(' ').filter(Boolean).map(p=>{const[x,y]=p.split(',');return `<circle cx="${x}" cy="${y}" r="3.5" fill="#ea580c"/>`;}).join('')}
      <polyline points="${pts('hardness',0,600)}" fill="none" stroke="#db2777" stroke-width="2.5"/>
      ${pts('hardness',0,600).split(' ').filter(Boolean).map(p=>{const[x,y]=p.split(',');return `<circle cx="${x}" cy="${y}" r="3.5" fill="#db2777"/>`;}).join('')}
    </svg>
    <p class="note"><span style="color:#0284c7">●</span> Alcalinidade · <span style="color:#9333ea">●</span> pH · <span style="color:#16a34a">●</span> Cloro · <span style="color:#ea580c">●</span> Cianúrico · <span style="color:#db2777">●</span> Dureza — cada linha na sua escala, pra comparar a evolução visita a visita.</p>
    <div class="table-wrap"><table><thead><tr><th>Data</th><th>Água</th><th>pH</th><th>Alcal.</th><th>Cloro</th><th>Cianúr.</th><th>Dureza</th><th>Valor</th></tr></thead><tbody>
    ${rows.map(t=>`<tr><td>${String(t.date).split('-').reverse().join('/')}</td><td>${APPEARANCE[t.appearance]||t.appearance||''}</td><td>${String(t.ph??'').replace('.',',')}</td><td>${t.alkalinity??''}</td><td>${String(t.chlorine??'').replace('.',',')}</td><td>${t.cya??'—'}</td><td>${t.hardness??'—'}</td><td>${t.price?'R$ '+Number(t.price).toFixed(2).replace('.',','):'—'}</td></tr>`).join('')}
    </tbody></table></div></div>`;
}
function exportReport(title, tests) {
  const rows = [...tests].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const co = companyProfile || {};
  const num = (v) => String(v).replace('.', ',');
  const cards = rows.map(t => `
    <section class="card">
      <h2>${String(t.date).split('-').reverse().join('/')}${t.time ? ' às ' + esc(t.time) : ''} · ${esc(APPEARANCE[t.appearance] || '')}</h2>
      <div class="nums">
        <div><span>Alcalinidade</span><strong>${t.alkalinity} ppm</strong></div>
        <div><span>pH</span><strong>${num(t.ph)}</strong></div>
        <div><span>Cloro livre</span><strong>${num(t.chlorine)} ppm</strong></div>
        ${t.cya != null ? `<div><span>Cianúrico</span><strong>${t.cya} ppm</strong></div>` : ''}
        ${t.hardness != null ? `<div><span>Dureza</span><strong>${t.hardness} ppm</strong></div>` : ''}
        ${t.price ? `<div><span>Valor</span><strong>R$ ${Number(t.price).toFixed(2).replace('.', ',')}</strong></div>` : ''}
      </div>
      <p><strong>Realmente usado:</strong> ${t.used ? esc(t.used) : '<em>não informado (vazio)</em>'}</p>
      ${t.note ? `<p><strong>Observação:</strong> ${esc(t.note)}</p>` : ''}
      ${t.recipe ? `<h3>🧾 Receita aplicada</h3><ol>${String(t.recipe).replace(/pH/g,'\u0001').replace(/mL/g,'\u0002').replace(/([a-zà-ÿ0-9])([A-ZÀ-Ý])/g, '$1 $2').replace(/([a-zà-ÿ])(\d)/g, '$1 $2').replace(/\.([A-ZÀ-Ý])/g, '. $1').replace(/\u0001/g,'pH').replace(/\u0002/g,'mL').split('\n').filter(Boolean).map(l => `<li>${esc(l.trim())}</li>`).join('')}</ol>` : ''}
    </section>`).join('');
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Relatório — ${esc(title)}</title><style>
body{font-family:system-ui,Arial,sans-serif;background:#e0f2fe;margin:0;padding:16px;color:#0f172a}
.wrap{max-width:720px;margin:auto}header{background:linear-gradient(135deg,#0369a1,#0284c7);color:#fff;border-radius:16px;padding:20px;text-align:center}
header img{max-height:90px;max-width:220px;background:#fff;border-radius:12px;padding:6px}
h1{margin:8px 0 4px;font-size:1.4rem}.sub{opacity:.9;font-size:.9rem}
.card{background:#fff;border-radius:16px;padding:18px;margin-top:14px;box-shadow:0 2px 10px rgba(2,132,199,.15)}
.card h2{margin:0 0 12px;color:#0369a1;font-size:1.1rem}.card h3{color:#0369a1}
.nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px}
.nums div{background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;padding:10px;text-align:center}
.nums span{display:block;font-size:.75rem;color:#0369a1;text-transform:uppercase;letter-spacing:.04em}
.nums strong{font-size:1.15rem}ol{padding-left:22px;line-height:1.55}li{margin:6px 0}
footer{text-align:center;color:#0369a1;font-size:.85rem;margin:18px 0}
button{background:#0284c7;color:#fff;border:0;border-radius:12px;padding:14px 22px;font-size:1rem;width:100%;margin-top:14px}
@media print{button{display:none}body{background:#fff;padding:0}}
</style></head><body><div class="wrap">
<header>${co.logo ? `<img src="${co.logo}" alt="Logo">` : ''}
${co.name ? `<h1>${esc(co.name)}</h1>` : '<h1>🏊 Dose Certa Piscinas</h1>'}
${(co.phone || co.city) ? `<div class="sub">${esc([co.phone, co.city].filter(Boolean).join(' · '))}</div>` : ''}
<div class="sub">Relatório de tratamento de piscina — ${esc(title)}<br>Gerado em ${new Date().toLocaleString('pt-BR')}</div></header>
${cards}
<button onclick="window.print()">🖨️ Imprimir / salvar em PDF</button>
<button style="background:#25d366" onclick="compartilhar()">📤 Compartilhar (WhatsApp)</button>
<script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
<script>
async function compartilhar(){
  const btns = document.querySelectorAll('button'); btns.forEach(b=>b.style.display='none');
  try {
    const blob = await html2pdf().set({margin:8, filename:'relatorio.pdf', image:{type:'jpeg',quality:.95}, html2canvas:{scale:2,useCORS:true}, jsPDF:{unit:'mm',format:'a4'}}).from(document.querySelector('.wrap')).outputPdf('blob');
    const file = new File([blob], 'relatorio.pdf', {type:'application/pdf'});
    if (navigator.canShare && navigator.canShare({files:[file]})) { await navigator.share({files:[file], title: document.title}); }
    else { const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='relatorio.pdf'; a.click(); }
  } catch(e) { alert('Não consegui gerar o PDF aqui. Use o botão Imprimir / salvar em PDF.'); }
  btns.forEach(b=>b.style.display='');
}
</script>
<footer>Gerado pelo Dose Certa Piscinas</footer></div></body></html>`;
  const w = window.open('', '_blank');
  if (w) { w.document.write(html); w.document.close(); }
  else { const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `relatorio-${title.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.html`;
    a.click(); URL.revokeObjectURL(a.href); }
}
function renderMetrics(box, tests, title) {
  if (!box) return;
  box.innerHTML = tests.length ? '<button class="primary" data-toggle-metrics>📈 Métricas e gráfico ▾</button><div data-metrics-body hidden style="display:none">' + metricsHTML(tests) + '<button class="ghost" data-recolher>▲ Recolher métricas</button></div><button class="primary" data-toggle-export>📄 Relatório ▾</button><div data-export-body hidden style="display:none"><p class="note">Marque 1, 2, 3... registros para exportar só os selecionados — sem marcar nenhum, exporta todos.</p><button class="primary" id="export-pdf-btn">📄 Gerar relatório PDF (selecionados)</button> <button class="primary" id="export-csv-btn">📊 Exportar planilha Excel (com logo)</button> <button class="ghost" data-recolher>▲ Recolher</button></div>' : '';
  const toggle = (bodySel, btn) => {
    const body = box.querySelector(bodySel);
    const open = body.hidden;
    box.querySelectorAll('[data-metrics-body],[data-export-body]').forEach((b) => { b.hidden = true; b.style.display = 'none'; });
    body.hidden = !open; body.style.display = open ? '' : 'none';
    box.querySelectorAll('[data-toggle-metrics],[data-toggle-export]').forEach((b) => {
      b.textContent = b.textContent.replace(/[▾▴]$/, '▾');
    });
    if (open && btn) btn.textContent = btn.textContent.replace(/▾$/, '▴');
    const screen = box.closest('.pool-screen') || document;
    const isExport = bodySel === '[data-export-body]';
    screen.querySelectorAll('.records-wrap').forEach((r) => {
      const show = isExport && open;
      r.hidden = !show; r.style.display = show ? '' : 'none';
    });
  };
  const mBtn = box.querySelector('[data-toggle-metrics]');
  if (mBtn) mBtn.addEventListener('click', () => toggle('[data-metrics-body]', mBtn));
  const eBtn = box.querySelector('[data-toggle-export]');
  if (eBtn) eBtn.addEventListener('click', () => toggle('[data-export-body]', eBtn));
  box.querySelectorAll('[data-recolher]').forEach((b) => b.addEventListener('click', () => {
    box.querySelectorAll('[data-metrics-body],[data-export-body]').forEach((x) => { x.hidden = true; x.style.display = 'none'; });
    box.querySelectorAll('[data-toggle-metrics],[data-toggle-export]').forEach((b) => { b.textContent = b.textContent.replace(/[▾▴]$/, '▾'); });
    const screen2 = box.closest('.pool-screen') || document;
    screen2.querySelectorAll('.records-wrap').forEach((r) => { r.hidden = true; r.style.display = 'none'; });
  }));
  const selected = () => {
    const ids = [...document.querySelectorAll('.export-check:checked')].map((c) => c.dataset.exportId);
    return ids.length ? tests.filter((t) => ids.includes(t.id)) : tests;
  };
  const btn = box.querySelector('#export-report-btn');
  if (btn) btn.addEventListener('click', () => exportReport(title, selected()));
  const pdfBtn = box.querySelector('#export-pdf-btn');
  if (pdfBtn) pdfBtn.addEventListener('click', () => exportReport(title, selected()));
  const csvBtn = box.querySelector('#export-csv-btn');
  if (csvBtn) csvBtn.addEventListener('click', () => exportCSV(title, selected()));
}
// convite: cria copia publica somente-leitura em shares/{token}
async function shareClient(c, days) {
  const snap = await getDocs(query(collection(db,'users',user.uid,'clients',c.id,'visits'), orderBy('date','desc')));
  const visits = snap.docs.map(d=>{ const v=d.data(); delete v.createdAt; return v; });
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = () => Array.from({length:4},()=>chars[Math.floor(Math.random()*chars.length)]).join('');
  const code = `${part()}-${part()}-${part().slice(0,2)}`;
  const expiresAt = days ? new Date(Date.now()+days*86400000).toISOString() : null;
  if (c.shareCode && c.shareCode !== code) { try { await deleteDoc(doc(db,'shares',c.shareCode)); } catch(e) {} }
  c.shareCode = code;
  await setDoc(doc(db,'users',user.uid,'clients',c.id), { shareCode: code }, { merge:true });
  await setDoc(doc(db,'shares',code), { owner:user.uid, clientName:c.name, volume:c.volume||null, day:c.day||'', time:c.time||'', visits, expiresAt, updatedAt:serverTimestamp() });
  return { code, link: `${location.origin}${location.pathname}?ver=${code}`, expiresAt };
}
// pagina publica do convite
(async () => {
  const token = new URLSearchParams(location.search).get('ver');
  if (!token) return;
  try {
    const snap = await getDoc(doc(db,'shares',token));
    if (!snap.exists()) {
      document.querySelector('main').innerHTML = '<section class="card"><h2>🔑 Código não encontrado</h2><p class="note">Esse código de convite não existe ou foi cancelado. Confira se digitou certo ou peça um convite novo para quem cuida da piscina.</p><p><a href="./">← Voltar para a calculadora</a></p></section>';
      return;
    }
    const s = snap.data();
    if (s.expiresAt && new Date(s.expiresAt) < new Date()) {
      document.querySelector('main').innerHTML = '<section class="card"><h2>⏰ Convite expirado</h2><p class="note">Este link de acompanhamento venceu. Peça um convite novo para quem cuida da piscina.</p></section>';
      return;
    }
    const main = document.querySelector('main');
    main.innerHTML = `<section class="card"><h2>🏊 Piscina de ${esc(s.clientName)}</h2>
      <p class="note">${s.volume?`Volume ${Number(s.volume).toLocaleString('pt-BR')} L · `:''}${s.day?`Visita ${esc(s.day)}${s.time?' às '+esc(s.time):''} · `:''}acompanhamento somente leitura</p>
      ${metricsHTML(s.visits||[])}
      ${(s.visits||[]).map(t=>`<div class="history-item"><strong>${String(t.date).split('-').reverse().join('/')}</strong> · ${APPEARANCE[t.appearance]||''}<div class="history-nums">Alcalinidade ${t.alkalinity} ppm · pH ${t.ph} · Cloro ${t.chlorine} ppm</div>${t.note?`<div class="history-nums">📝 ${esc(t.note)}</div>`:''}</div>`).join('')}
      <p class="note">Relatório gerado pelo Dose Certa Piscinas.</p></section>`;
    window.scrollTo(0,0);
  } catch(e) { console.warn(e); }
})();

$('menu-code-link').addEventListener('click', (e) => {
  e.preventDefault(); toggleMenu(false);
  $('entrar-codigo').hidden = false; document.body.style.overflow = 'hidden';
  $('invite-code-input').focus();
});
$('code-back').addEventListener('click', () => { $('entrar-codigo').hidden = true; document.body.style.overflow = ''; });

async function refreshShare(c) {
  const snap = await getDocs(query(collection(db,'users',user.uid,'clients',c.id,'visits'), orderBy('date','desc')));
  const visits = snap.docs.map(d=>{ const v=d.data(); delete v.createdAt; return v; });
  await setDoc(doc(db,'shares',c.shareCode), { visits, updatedAt:serverTimestamp() }, { merge:true });
}

function exportCSV(title, tests) {
  const rows = [...tests].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const co = companyProfile || {};
  const head = ['Data','Hora','Água','Alcalinidade (ppm)','pH','Cloro livre (ppm)','Cianúrico (ppm)','Dureza (ppm)','Valor (R$)','Realmente usado','Observação'];
  const trs = rows.map(t=>`<tr>${[String(t.date).split('-').reverse().join('/'), t.time||'', APPEARANCE[t.appearance]||t.appearance||'',
    t.alkalinity??'', String(t.ph??'').replace('.',','), String(t.chlorine??'').replace('.',','),
    t.cya??'', t.hardness??'', t.price?Number(t.price).toFixed(2).replace('.',','):'',
    t.used||'', t.note||''].map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('');
  const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body>
  ${co.logo?`<img src="${co.logo}" width="180"><br>`:''}
  ${co.name?`<h2>${esc(co.name)}</h2>`:''}
  ${(co.phone||co.city)?`<p>${esc([co.phone,co.city].filter(Boolean).join(' · '))}</p>`:''}
  <h3>Planilha de tratamento — ${esc(title)}</h3>
  <table border="1"><tr>${head.map(h=>`<th style="background:#0284c7;color:#fff">${h}</th>`).join('')}</tr>${trs}</table>
  </body></html>`;
  const blob = new Blob(['\ufeff'+html], { type:'application/vnd.ms-excel;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `planilha-${title.toLowerCase().replace(/[^a-z0-9]+/gi,'-')}.xls`;
  a.click(); URL.revokeObjectURL(a.href);
}

$('invite-code-btn').addEventListener('click', () => {
  const code = $('invite-code-input').value.trim().toUpperCase();
  if (code) location.search = `?ver=${encodeURIComponent(code)}`;
});

$('client-search').addEventListener('input', loadClients);
$('client-filter').addEventListener('change', loadClients);

function renderCustomTemplates() {
  $('custom-templates').innerHTML = customTemplates.map((t,i)=>`
    <label>💬 ${esc(t.name)}<textarea rows="2" data-custom-idx="${i}">${esc(t.text)}</textarea></label>
    <button class="ghost" data-del-custom="${i}">🗑️ Apagar “${esc(t.name)}”</button>`).join('');
  $('custom-templates').querySelectorAll('[data-custom-idx]').forEach((ta)=>ta.addEventListener('input',()=>{ customTemplates[Number(ta.dataset.customIdx)].text = ta.value; }));
  $('custom-templates').querySelectorAll('[data-del-custom]').forEach((b)=>b.addEventListener('click',()=>{ customTemplates.splice(Number(b.dataset.delCustom),1); renderCustomTemplates(); loadClients(); }));
}
$('add-template-btn').addEventListener('click', async () => {
  const name = $('tpl-new-name').value.trim(), text = $('tpl-new-text').value.trim();
  if (!name || !text) { alert('Dê um nome e escreva o texto da mensagem.'); return; }
  customTemplates.push({ name, text });
  $('tpl-new-name').value=''; $('tpl-new-text').value='';
  renderCustomTemplates(); loadClients();
  if (user) await setDoc(doc(db,'users',user.uid,'profile','messages'), { custom: customTemplates }, { merge:true });
  $('templates-status').textContent = `✅ Mensagem “${name}” adicionada e salva!`;
});

document.querySelector('.menu-links a[href="#duvidas"]').addEventListener('click', () => toggleMenu(false));

$('duvidas-back').addEventListener('click', () => { $('duvidas').hidden = true; document.body.style.overflow = ''; });

const menuCalcLink = document.querySelector('.menu-links a[href="#calculadora"]');
if (menuCalcLink) menuCalcLink.addEventListener('click', (e) => {
  e.preventDefault(); toggleMenu(false);
  ['faixas','diagnostico','produtos','drenar','duvidas','historico','clientes','entrar-codigo'].forEach((s) => { const el = $(s); if (el) el.hidden = true; });
  document.body.style.overflow = '';
  $('calculadora').scrollIntoView({ behavior: 'smooth' });
});

window.renderUsedFields = function renderUsedFields() {
  const box = $('used-fields'); if (!box) return;
  const doses = window.__recipeDoses || []; const prev={}; box.querySelectorAll('.used-input').forEach(i=>prev[i.dataset.title]=i.value);
  box.innerHTML = '<p class="note">🧪 <strong>O que você realmente usou</strong> (opcional): anote quanto pôs de cada item — pode ser diferente do indicado.</p>' +
    doses.map((d) => `<label>${esc(d.title)} — indicado: ${esc(d.dose)}<input class="used-input" data-title="${esc(d.title)}" data-dose="${esc(d.dose)}" placeholder="Usei: quanto pôs" value="${esc(prev[d.title]||'')}"></label>`).join('');
}
document.getElementById('calculate').addEventListener('click', () => setTimeout(renderUsedFields, 50));
document.querySelectorAll('#calculadora input, #calculadora select').forEach((el)=>el.addEventListener('input',()=>setTimeout(renderUsedFields,80)));

async function renderEarnings() {
  const box = $('earnings'); if (!box || !user) return;
  const monthly = clients.reduce((s,c)=>s+(Number(c.price)||0),0);
  const byMonth = new Map();
  for (const c of clients) {
    const snap = await getDocs(collection(db,'users',user.uid,'clients',c.id,'visits'));
    snap.docs.forEach((d)=>{ const v=d.data(); if (!v.date) return;
      const key = String(v.date).slice(0,7);
      const cur = byMonth.get(key) || { total:0, count:0 };
      cur.total += Number(v.price)||0; cur.count++; byMonth.set(key, cur); });
  }
  const brl = (v)=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const entries = [...byMonth.entries()].sort().slice(-6);
  const max = Math.max(1, ...entries.map(([,v])=>v.total));
  const bars = entries.map(([key,v])=>{
    const [y,m] = key.split('-');
    const h = Math.round((v.total/max)*90);
    return `<div style="flex:1;text-align:center"><div style="font-size:.72rem">${brl(v.total)}</div><div style="height:${h}px;background:#0284c7;border-radius:6px 6px 0 0;margin:4px 6px 0"></div><div style="font-size:.78rem">${MONTHS[Number(m)-1].slice(0,3)}/${y.slice(2)}</div><div class="note" style="font-size:.7rem">${v.count} visita${v.count!==1?'s':''}</div></div>`;
  }).join('');
  const totalVisits = entries.reduce((s,[,v])=>s+v.total,0);
  const totalCount = entries.reduce((s,[,v])=>s+v.count,0);
  box.innerHTML = `<h3>💰 Meus ganhos</h3>
    <p>💰 <strong>Fixo todo mês</strong> (mensalidade dos clientes de rotina): <strong>${brl(monthly)}/mês</strong> (${clients.length} cliente${clients.length!==1?'s':''}) · projeção do ano: <strong>${brl(monthly*12)}</strong></p>
    <p>🧾 <strong>Serviços avulsos</strong> (cobrado em visitas, sem rotina): (${entries.length===1?'último mês':`últimos ${entries.length} meses`} com registro): <strong>${brl(totalVisits)}</strong> em ${totalCount} visita${totalCount!==1?'s':''}${totalCount?` · média de <strong>${brl(totalVisits/totalCount)}</strong> por visita`:''}</p>
    ${clients.filter(c=>Number(c.price)>0).length?`<h4>📊 Fixo por cliente (mensalidade)</h4>`+clients.filter(c=>Number(c.price)>0).map(c=>`<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid #e2e8f0"><span>${esc(c.name)}</span><strong>${brl(Number(c.price))}/mês</strong></div>`).join(''):''}
    ${entries.length?`<h4>📊 Serviços avulsos por mês</h4><div style="display:flex;align-items:flex-end;gap:4px">${bars}</div>`:'<p class="note">Nenhuma visita com valor cobrado ainda — salve uma visita com “Valor cobrado” e o gráfico aparece aqui.</p>'}
    <p class="note">Soma automática: mensalidade vem do cadastro de cada cliente; o cobrado vem do campo “Valor cobrado” ao salvar cada visita, separado pelo mês da visita.</p>`;
}

document.querySelectorAll('#clients-tabs a').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  const tab = a.dataset.ctab;
  document.querySelectorAll('#clients-tabs a').forEach((x) => x.classList.toggle('active', x === a));
  $('earnings').hidden = tab !== 'ganhos';
  $('company-box').hidden = tab !== 'empresa';
  if (tab === 'empresa') { $('company-status').textContent=''; loadCompany(); }
  $('templates-box').hidden = tab !== 'mensagens';
  if (tab === 'mensagens') $('templates-box').open = true;
  const showList = tab === 'lista';
  $('clients-intro').hidden = !showList;
  $('show-client-form').hidden = !showList;
  $('clients-list').hidden = !showList;
  $('client-detail').hidden = !showList;
  document.querySelectorAll('#clientes .grid').forEach((g) => { g.hidden = !showList; });
  if (!showList) $('client-form').hidden = true;
}));

async function loadCompany() { window.__loadCompany = loadCompany;
  if (!user) return;
  try { const snap = await getDoc(doc(db,'users',user.uid,'profile','company'));
    if (snap.exists()) { companyProfile = snap.data();
      $('company-name').value = companyProfile.name||''; $('company-phone').value = companyProfile.phone||''; $('company-city').value = companyProfile.city||'';
      if (companyProfile.logo) $('company-logo-preview').innerHTML = `<img src="${companyProfile.logo}" alt="Logo" style="max-height:80px;max-width:200px">`;
    } } catch(e) {}
}
window.__saveCompany = async () => {
  if (!user) { $('company-status').textContent = '⚠️ Entre com Google pra salvar na sua conta.'; return; }
  const data = { name: $('company-name').value.trim(), phone: $('company-phone').value.trim(), city: $('company-city').value.trim(), logo: companyProfile.logo || null };
  const file = $('company-logo').files[0] || $('company-logo-camera').files[0];
  if (file) {
    data.logo = await new Promise((resolve) => { const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); const s = Math.min(1, 300/img.width);
        c.width = img.width*s; c.height = img.height*s; c.getContext('2d').drawImage(img,0,0,c.width,c.height);
        resolve(c.toDataURL('image/png')); };
      img.src = URL.createObjectURL(file); });
  }
  await setDoc(doc(db,'users',user.uid,'profile','company'), data);
  companyProfile = data;
  if (data.logo) $('company-logo-preview').innerHTML = `<img src="${data.logo}" alt="Logo" style="max-height:80px;max-width:200px">`;
  $('company-status').textContent = '✅ Salvo! Isso já sai no cabeçalho dos próximos relatórios que você baixar.';
  $('company-status').scrollIntoView({behavior:'smooth',block:'center'});
};

window.__loadCompany = loadCompany;
