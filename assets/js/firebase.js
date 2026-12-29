// Dose Certa Piscinas — contas e histórico mês a mês (Firebase).
// A firebaseConfig é pública por natureza (é o "endereço" do projeto);
// quem protege os dados são as regras do Firestore (firestore.rules):
// cada usuário logado só acessa os próprios dados.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged }
  from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, addDoc, getDocs, deleteDoc, doc, setDoc, getDoc, query, orderBy, serverTimestamp }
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

const APPEARANCE = { clear: 'Cristalina', cloudy: 'Leitosa', 'green-light': 'Verde clara', 'green-dark': 'Verde escura' };
const MONTHS = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];

function setStatus(msg) { $('account-status').textContent = msg; }

async function loadPoolProfile() {
  const snap = await getDoc(doc(db, 'users', user.uid, 'pools', 'principal'));
  if (!snap.exists()) return;
  const p = snap.data();
  if (p.volume) $('volume').value = p.volume;
  if (p.chlorineType) $('chlorineType').value = String(p.chlorineType);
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
    date: new Date().toISOString().slice(0, 10),
    volume: num('volume'),
    appearance: $('appearance').value,
    ph: num('ph'), alkalinity: num('alkalinity'), chlorine: num('chlorine'),
    cya: $('cya').value === '' ? null : num('cya'),
    hardness: $('hardness').value === '' ? null : num('hardness'),
    chlorineType: num('chlorineType'),
    recipe: $('result').innerText.replace('📋 Copiar receita', '').trim(),
  };
  await savePoolProfile();
  await addDoc(collection(db, 'users', user.uid, 'pools', 'principal', 'tests'), test);
  setStatus('✅ Teste salvo no seu histórico!');
  loadHistory();
}

async function loadHistory() {
  const box = $('history');
  if (!user) { box.innerHTML = ''; return; }
  const q = query(collection(db, 'users', user.uid, 'pools', 'principal', 'tests'), orderBy('date', 'desc'));
  const snap = await getDocs(q);
  if (snap.empty) {
    box.innerHTML = '<p class="note">Nenhum teste salvo ainda. Faça um teste, confira a receita e toque em “Salvar este teste”.</p>';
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
  box.innerHTML = [...byMonth.entries()].map(([month, tests]) => `
    <h3 class="history-month">📅 ${month}</h3>
    ${tests.map((t) => `
      <div class="history-item">
        <strong>${t.date.split('-').reverse().join('/')}</strong> · ${APPEARANCE[t.appearance] || t.appearance}
        <div class="history-nums">pH ${String(t.ph).replace('.', ',')} · Alcalinidade ${t.alkalinity} ppm · Cloro ${String(t.chlorine).replace('.', ',')} ppm${t.cya !== null && t.cya !== undefined ? ` · Cianúrico ${t.cya} ppm` : ''}${t.hardness !== null && t.hardness !== undefined ? ` · Dureza ${t.hardness} ppm` : ''}</div>
        <button class="history-del" data-id="${t.id}" title="Excluir este registro">🗑️</button>
      </div>`).join('')}`).join('');
  box.querySelectorAll('.history-del').forEach((btn) => btn.addEventListener('click', async () => {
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
  $('account-box').hidden = !u;
  if (u) {
    setStatus(`Olá, ${u.displayName || u.email}! Sua piscina e seu histórico ficam salvos na sua conta.`);
    try { await loadPoolProfile(); await loadHistory(); }
    catch (e) { setStatus('Não consegui carregar seu histórico agora. Tente recarregar a página.'); }
  }
});

$('login-btn').addEventListener('click', async () => {
  try { await signInWithPopup(auth, new GoogleAuthProvider()); }
  catch (e) { setStatus('O login não foi concluído. Toque de novo para tentar.'); }
});
$('logout-btn').addEventListener('click', () => signOut(auth));
$('save-test-btn').addEventListener('click', async () => {
  try { await saveTest(); }
  catch (e) { setStatus('Não consegui salvar agora. Confira a internet e tente de novo.'); }
});

$('menu-account-btn').addEventListener('click', async () => {
  if (user) { await signOut(auth); return; }
  try { await signInWithPopup(auth, new GoogleAuthProvider()); }
  catch (e) { setStatus('O login não foi concluído. Toque de novo para tentar.'); }
});

const toggleMenu = (open) => { $('side-menu').hidden = !open; $('menu-overlay').hidden = !open; };
$('menu-btn').addEventListener('click', () => toggleMenu(true));
$('menu-close').addEventListener('click', () => toggleMenu(false));
$('menu-overlay').addEventListener('click', () => toggleMenu(false));
document.querySelectorAll('.menu-links a').forEach((a) => a.addEventListener('click', () => toggleMenu(false)));

const openPoolScreen = (e) => { if (e) e.preventDefault(); toggleMenu(false); $('historico').hidden = false; document.body.style.overflow = 'hidden'; };
const closePoolScreen = () => { $('historico').hidden = true; document.body.style.overflow = ''; };
$('open-my-pool').addEventListener('click', openPoolScreen);
$('open-clients').addEventListener('click', openPoolScreen);
$('pool-back').addEventListener('click', closePoolScreen);
