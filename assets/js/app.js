import {
  volumeRectangular, volumeRound, volumeOval, bicarbonateGrams,
  acidForAlkalinityMl, chlorineProductGrams, sodaAshRangeGrams,
  acidForPhRangeMl, cyaDilutionPercent, doseByVolume, LABEL_DOSES,
  minFreeChlorineForCya, formatAmount, formatRange,
} from './calc.js';

const $ = (id) => document.getElementById(id);
const num = (id) => parseFloat(String($(id).value).replace(',', '.')) || 0;

let typedVolume = '';
function setShape(shape) {
  if (shape && !$('shape').value) typedVolume = $('volume').value;
  if (!shape && typedVolume) $('volume').value = typedVolume;
  $('shape').value = shape;
  document.querySelectorAll('.main-shape-btn').forEach((b) => b.classList.toggle('selected', b.dataset.shape === shape));
  document.querySelectorAll('.shape-field').forEach((el) => { el.hidden = !shape; });
  $('dimB-field').hidden = !shape || shape === 'round' || shape === 'square';
  $('dimA-label').textContent = shape === 'round' ? 'Diâmetro (m)'
    : shape === 'oval' ? 'Diâmetro maior (m)' : shape === 'square' ? 'Lado (m)' : 'Comprimento (m)';
  $('dimB-label').textContent = shape === 'oval' ? 'Diâmetro menor (m)' : 'Largura (m)';
  updateVolumeFromShape();
}
document.querySelectorAll('.main-shape-btn').forEach((btn) => btn.addEventListener('click', () => { setShape(btn.dataset.shape); updateVolumeFromShape(); if (typeof calculate==='function') calculate(false); }));
['dimA', 'dimB', 'dimC'].forEach((id) => $(id).addEventListener('input', updateVolumeFromShape));

function updateVolumeFromShape() {
  const shape = $('shape').value;
  if (!shape) return;
  const a = num('dimA'), b = num('dimB'), c = num('dimC');
  let v = 0;
  if (shape === 'rect') v = volumeRectangular(a, b, c);
  if (shape === 'square') v = volumeRectangular(a, a, c);
  if (shape === 'round') v = volumeRound(a, c);
  if (shape === 'oval') v = volumeOval(a, b, c);
  if (v > 0) $('volume').value = Math.round(v);
}

function chip(label, value, ok, mid = false) {
  return `<span class="chip ${ok ? 'ok' : mid ? 'mid' : 'bad'}">${label}: ${value}</span>`;
}
window.__recipeDoses = [];
function step(title, dose, detail, wait) {
  if (dose && !dose.includes('Não precisa')) window.__recipeDoses.push({ title, dose });
  return `<div class="step"><strong>${title}</strong>${dose ? `<div class="dose">${dose}</div>` : ''}
    <div>${detail}</div>${wait ? `<div class="wait">⏳ ${wait}</div>` : ''}</div>`;
}

function calculate(scroll = false) {
  window.__recipeDoses = [];
  const volume = num('volume');
  const appearance = $('appearance').value;
  const ph = num('ph'), ta = num('alkalinity'), fc = num('chlorine');
  const cya = $('cya').value === '' ? null : num('cya');
  const hardness = $('hardness').value === '' ? null : num('hardness');
  const conc = num('chlorineType') <= 12 ? ((document.getElementById('liquidPct') ? num('liquidPct') : 11) || 11) : num('chlorineType');
  if ($('liquid-pct-wrap')) $('liquid-pct-wrap').hidden = num('chlorineType') > 12;
  const out = $('result');
  const missing = [];
  if (!volume) missing.push('volume da piscina');
  if ($('ph').value === '') missing.push('pH');
  if ($('alkalinity').value === '') missing.push('alcalinidade');
  if ($('chlorine').value === '') missing.push('cloro livre');
  const invalid = [];
  if (ph < 0 || ph > 14) invalid.push('pH fora da escala (0 a 14)');
  if (ta < 0) invalid.push('alcalinidade negativa');
  if (fc < 0) invalid.push('cloro negativo');
  if (cya !== null && cya < 0) invalid.push('cianúrico negativo');
  if (hardness !== null && hardness < 0) invalid.push('dureza negativa');
  if (volume <= 0 || volume > 500000) invalid.push('volume fora do plausível (1 a 500.000 L)');
  if (ta > 1000) invalid.push('alcalinidade acima de 1.000 ppm — confira o teste');
  if (cya !== null && cya > 1000) invalid.push('cianúrico acima de 1.000 ppm — confira o teste');
  if (hardness !== null && hardness > 2000) invalid.push('dureza acima de 2.000 ppm — confira o teste');
  if (invalid.length) { out.innerHTML = `<div class="alert danger">⚠️ Valor impossível: <strong>${invalid.join(', ')}</strong>. Confira o teste — sem corrigir, a receita sairia perigosa.</div>`; return; }
  if (missing.length) { out.innerHTML = `<div class="alert danger">⚠️ Falta preencher: <strong>${missing.join(', ')}</strong>. Sem esses números a receita sairia errada.</div>`; return; }

  const green = appearance.startsWith('green');
  const darkGreen = appearance === 'green-dark';
  const cloudy = appearance === 'cloudy';
  const steps = [];
  const alerts = [];
  if (ph && (ph < 6 || ph > 8.6)) alerts.push('<div class="alert warn"><strong>Confira o teste de pH:</strong> esse valor é bem incomum. Refaça o teste antes de aplicar produto.</div>');

  if (cya !== null && cya > 70) {
    alerts.push(`<div class="alert danger"><strong>Cianúrico alto (${cya} ppm):</strong> o cloro fica preso no cianúrico e perde a força de matar alga e bactéria, mesmo aparecendo no teste. Drene cerca de <strong>${Math.round(cyaDilutionPercent(cya, 40))}%</strong> da água e reponha com água nova para voltar a ~40 ppm. Depois prefira cloro sem cianúrico. <a href="#drenar">Veja como drenar com segurança ↓</a></div>`);
  }
  if (cya !== null && cya < 20) alerts.push('<div class="alert warn"><strong>Cianúrico baixo:</strong> sem ele o sol destrói o cloro rápido. Suba pra 30–50 ppm com estabilizante, pelo rótulo.</div>');
  if (fc > 5) alerts.push('<div class="alert danger"><strong>Cloro muito alto:</strong> não entre na água. Espere baixar pra menos de 5 ppm e reteste.</div>');
  if (cya !== null && cya >= 30) {
    if (ph < 6 || ph > 9) alerts.push('<div class="alert danger"><strong>pH fora do normal:</strong> confira e repita o teste antes de dosar. Não entre na água.</div>');
    if (cya !== null && cya < 20) alerts.push('<div class="alert warn"><strong>Cianúrico baixo:</strong> sem ele o sol destrói o cloro rápido. Suba pra 30–50 ppm com estabilizante, pelo rótulo.</div>');
    if (fc > 5) alerts.push('<div class="alert danger"><strong>Cloro muito alto:</strong> não entre na água. Espere baixar pra menos de 5 ppm e reteste.</div>');
    alerts.push(`<div class="alert warn">Com cianúrico em ${cya} ppm, o cloro livre mínimo recomendado é ~<strong>${minFreeChlorineForCya(cya).toFixed(1).replace('.', ',')} ppm</strong> (regra dos 7,5%).</div>`);
  }

  if (hardness !== null && hardness < 200) {
    alerts.push(`<div class="alert warn"><strong>Dureza cálcica baixa (${hardness} ppm):</strong> água “faminta” de cálcio corrói revestimento e equipamentos. Suba com cloreto de cálcio (elevador de dureza): cerca de <strong>${formatAmount((300 - hardness) * 1.4 * volume / 1000)}</strong> para o alvo de ~300 ppm (o número que você quer), aplicando fracionado (em partes) e testando de novo. Vale o rótulo.</div>`);
  }
  if (hardness !== null && hardness > 400) {
    alerts.push(`<div class="alert warn"><strong>Dureza cálcica alta (${hardness} ppm):</strong> risco de crosta branca e água turva. Não existe produto pra baixar: só diluindo, trocando parte da água. Mantenha o pH em 7,2–7,4 pra não formar calcário.</div>`);
  }
  const alkalinityStep = () => {
    if (ta < 80) return step('Alcalinidade com bicarbonato',
      formatAmount(bicarbonateGrams(volume, ta, 100)),
      `Sobe de ${ta} para ~100 ppm. Dissolva em balde com água da piscina e distribua com a bomba circulando. Dose grande: aplique metade, reteste e complete.`,
      'Circular 4–6h e retestar');
    if (ta > 120) return step('Baixar alcalinidade com redutor/ácido',
      `comece com ${formatAmount(acidForAlkalinityMl(volume, ta, 100) / 2, 'mL')}`,
      `Estimativa total ~${formatAmount(acidForAlkalinityMl(volume, ta, 100), 'mL')} para ir de ${ta} a ~100 ppm (ácido 31,45%). Rótulos variam: aplique metade, circule e reteste. Ácido sempre na água, com luvas e óculos.`,
      'Circular 2–4h e retestar');
    return step('Alcalinidade OK', '', `${ta} ppm está dentro da faixa (80–120). Não precisa corrigir.`, '');
  };
  const phStep = (target = 7.4) => {
    if (ph < target - 0.05) { const r = sodaAshRangeGrams(volume, ph, ta, target); return step('Subir pH com barrilha',
      formatRange(r),
      `É uma estimativa para sair de ${String(ph).replace('.', ',')} rumo a ${String(target).replace('.', ',')} (depende da alcalinidade e da marca). Não jogue tudo de uma vez: comece com cerca de ${formatAmount(r.low / 2)}, circule, teste de novo e complete só se precisar.`,
      'Circular 1–2h e retestar'); }
    if (ph > target + 0.05) { const r = acidForPhRangeMl(volume, ph, ta, target); return step('Baixar pH com redutor/ácido',
      formatRange(r, 'mL'),
      `É uma estimativa para sair de ${String(ph).replace('.', ',')} rumo a ${String(target).replace('.', ',')}. Não jogue tudo de uma vez: comece com cerca de ${formatAmount(r.low / 2, 'mL')} (metade do menor valor), circule, teste de novo e complete só se precisar. O ácido também baixa a alcalinidade.`,
      'Circular 1–2h e retestar'); }
    return step('pH OK', '', `${String(ph).replace('.', ',')} está no alvo (número ideal).`, '');
  };
  const chlorineStep = (target, label) => fc >= target
    ? step(label, 'Não precisa agora ✅', `Seu cloro livre (${String(fc).replace('.', ',')} ppm) está acima do alvo de ~${String(target).replace('.', ',')} ppm. Não jogue mais cloro; espere baixar e reteste. Não entre com cloro acima de 5 ppm.`, '')
    : step(label,
    conc <= 12 ? formatAmount(chlorineProductGrams(volume, fc, target, conc), 'mL') : formatAmount(chlorineProductGrams(volume, fc, target, conc)),
    conc <= 12 ? `Cloro líquido (hipoclorito de sódio ~${conc}%) para levar o cloro livre de ${String(fc).replace('.', ',')} a ~${target} ppm. Meça em mL, dilua em balde com água da piscina e aplique ao entardecer, com a bomba ligada. Se o seu líquido for 10% ou 12%, a dose muda um pouco — vale o rótulo.` : `Cloro granulado ${conc}% para levar o cloro livre de ${String(fc).replace('.', ',')} a ~${target} ppm. Dissolva em balde separado e aplique ao entardecer, com a bomba ligada.`,
    target >= 10 ? 'Sem banhistas; retestar no dia seguinte e só usar com cloro < 5 ppm' : 'Circular 1–2h; retestar antes do banho');

  if (green) {
    steps.push(step('Limpeza física e escovação', '', 'Peneire, escove paredes e fundo. Alga grudada na parede não morre só com produto.', ''));
    steps.push(phStep(7.1));
    steps.push(chlorineStep(Math.max(darkGreen ? 20 : 10,(cya||0)*0.4), 'Supercloração (matar as algas)'));
    steps.push(step('Algicida de choque sem cobre',
      `${formatAmount(doseByVolume(volume, LABEL_DOSES.algicideShockMl.min), 'mL')} a ${formatAmount(doseByVolume(volume, LABEL_DOSES.algicideShockMl.max), 'mL')}`,
      'Faixa de referência — a dose de choque varia muito por marca, vale o rótulo. Respeite o intervalo do cloro indicado na embalagem (costuma ser 8–12h).',
      'Esperar o intervalo do rótulo após o cloro'));
    steps.push(step('Decantar a sujeira morta',
      `Clarificante ${formatAmount(doseByVolume(volume, LABEL_DOSES.clarifierDecantMl.min), 'mL')} a ${formatAmount(doseByVolume(volume, LABEL_DOSES.clarifierDecantMl.max), 'mL')} OU sulfato ${formatAmount(doseByVolume(volume, LABEL_DOSES.aluminumSulfateG))} + barrilha ${formatAmount(doseByVolume(volume, LABEL_DOSES.sodaAshWithSulfateG))}`,
      'Com sulfato: pH entre 7,2–7,8 antes, baldes separados, bomba desligada na aplicação. Não mire pH 8,2 sem o rótulo mandar.',
      'Repouso 6–12h, sem ninguém na água'));
    steps.push(step('Aspirar drenando e completar a água', '', 'Válvula em DRENAR, aspire o fundo devagar e reponha a água. Retrolave o filtro depois.', ''));
    steps.push(step('Fechar a química (corrigir os números por último, alcalinidade no fim)', '', 'Agora sim, com a água limpa:', ''));
    steps.push(alkalinityStep(), phStep(7.4), chlorineStep(Math.max(2.5,(cya||0)*0.075), 'Cloro de manutenção'));
  } else if (cloudy) {
    steps.push(step('Retrolavar o filtro', '', 'Com a bomba desligada, ponha a alavanca em RETROLAVAR, ligue 2–3 min até a água do visorzinho do filtro sair limpa. Desligue, ponha em PRÉ-FILTRAR por 30s e depois volte para FILTRAR. Nunca mude a alavanca com a bomba ligada.', ''));
    steps.push(alkalinityStep(), phStep(7.4));
    steps.push(step('Clarificante para água turva',
      `${formatAmount(doseByVolume(volume, LABEL_DOSES.clarifierCloudyMl.min), 'mL')} a ${formatAmount(doseByVolume(volume, LABEL_DOSES.clarifierCloudyMl.max), 'mL')}`,
      'Dilua em balde e distribua. Para decantar, alguns rótulos pedem dose maior — confira a embalagem.',
      'Recircular 1–2h, repouso 6–12h e aspirar drenando'));
    steps.push(chlorineStep(Math.max(2.5,(cya||0)*0.075), 'Cloro de manutenção'));
  } else {
    steps.push(step('Limpeza física', '', 'Peneirar as folhas, limpar a borda com produto próprio pra borda, escovar paredes e fundo e aspirar com a válvula em FILTRAR.', ''));
    steps.push(alkalinityStep(), phStep(7.4), chlorineStep(Math.max(2.5,(cya||0)*0.075), 'Cloro de manutenção'));
    steps.push(step('Algicida de manutenção (semanal)',
      `${formatAmount(doseByVolume(volume, LABEL_DOSES.algicideMaintenanceMl.min), 'mL')} a ${formatAmount(doseByVolume(volume, LABEL_DOSES.algicideMaintenanceMl.max), 'mL')}`,
      'Preferir livre de cobre. Respeite o intervalo do cloro do rótulo (8–12h).', ''));
    steps.push(step('Clarificante de manutenção',
      formatAmount(doseByVolume(volume, LABEL_DOSES.clarifierMaintenanceMl), 'mL'),
      'Dose leve semanal como auxiliar de filtração (ajuda o filtro a segurar a sujeira fina).', 'Filtrar 6–8h'));
  }

  const status = [
    chip('Alcalinidade', `${ta} ppm`, ta >= 80 && ta <= 120),
    chip('pH', String(ph).replace('.', ','), ph >= 7.2 && ph <= 7.6),
    chip('Cloro livre', `${String(fc).replace('.', ',')} ppm`, fc >= 1 && fc <= 3, fc > 3 && fc <= 5),
    cya !== null ? chip('Cianúrico', `${cya} ppm`, cya >= 30 && cya <= 50, cya > 50 && cya <= 70) : '',
    hardness !== null ? chip('Dureza', `${hardness} ppm`, hardness >= 200 && hardness <= 400, hardness > 400) : '',
  ].join('');

  out.innerHTML = `<div class="recipe">
    <h3>🧾 Receita para ${volume.toLocaleString('pt-BR')} litros</h3>
    <div class="status">${status}</div>
    ${alerts.join('')}${steps.join('')}
    <button class="copy" id="copyRecipe">📋 Copiar receita</button>
  </div>`;

  $('copyRecipe').addEventListener('click', async () => {
    const text = out.innerText.replace('📋 Copiar receita', '').trim();
    try { await navigator.clipboard.writeText(text); $('copyRecipe').textContent = '✅ Copiado!'; }
    catch { $('copyRecipe').textContent = 'Selecione e copie o texto acima'; }
  });
  if (typeof window.renderUsedFields==='function') window.renderUsedFields();
  if (scroll) { out.hidden = false; out.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}

$('calculate').addEventListener('click', () => {
  const out = $('result');
  if (!out.hidden) { out.hidden = true; const uf=document.getElementById('used-fields'); if(uf) uf.hidden=true; $('calculate').textContent = 'Ver a receita 👇'; return; }
  calculate(true);
  $('calculate').textContent = 'Recolher a receita ▴'; const uf2=document.getElementById('used-fields'); if(uf2) uf2.hidden=false;
});
// Receita atualiza sozinha ao digitar, sem pular a tela.
document.querySelectorAll('#calculadora input, #calculadora select').forEach((el) => {
  el.addEventListener('input', () => calculate());
  el.addEventListener('change', () => calculate());
});
// Botões visuais da aparência da água.
document.querySelectorAll('.appearance-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.appearance-btn').forEach((b) => b.classList.toggle('selected', b === btn));
    $('appearance').value = btn.dataset.value;
    calculate();
  });
});
calculate();

// Topicos escondidos: so aparecem ao clicar na aba (menos rolagem)
document.querySelectorAll('.tabs a[href^="#"], .menu-links a[href^="#duvidas"], #duvidas a[href^="#"], #result a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1);
    if (id === 'calculadora') { ['faixas','diagnostico','produtos','drenar','duvidas'].forEach((s) => { document.getElementById(s).hidden = true; }); document.body.style.overflow = ''; document.getElementById('calculadora').scrollIntoView({ behavior: 'smooth' }); return; }
    if (id === 'calculadora') return;
    e.preventDefault();
    const current = ['faixas','diagnostico','produtos','drenar','duvidas'].find((s) => !document.getElementById(s).hidden);
    if (current && current !== id) window.__topicStack = [...(window.__topicStack || []), current];
    ['faixas','diagnostico','produtos','drenar','duvidas'].forEach((s) => { document.getElementById(s).hidden = s !== id; });
    document.body.style.overflow = 'hidden';
  });
});

document.querySelectorAll('.topic-back').forEach((b) => b.addEventListener('click', () => {
  b.closest('section').hidden = true;
  const prev = (window.__topicStack || []).pop();
  if (prev) { document.getElementById(prev).hidden = false; document.body.style.overflow = 'hidden'; }
  else document.body.style.overflow = '';
}));

// FAQ: uma dúvida aberta por vez
document.querySelectorAll('#duvidas details').forEach((d) => {
  d.addEventListener('toggle', () => {
    if (d.open) document.querySelectorAll('#duvidas details[open]').forEach((o) => { if (o !== d) o.open = false; });
  });
});

const TEST_INFO = {
  gota: '<strong>💧 Teste de gota — como funciona:</strong> você enche o tubo com água da piscina até a marca, pinga o reagente contando as gotas (o número exato vem na bula do seu kit) e a água muda de cor. No pH, o reagente deixa a água rosa; no cloro, amarela. Aí compara com a escala do kit. É o mais preciso dos três, porque a cor se forma na água toda. <strong>Exemplo:</strong> encheu o tubo, pingou o reagente de pH, a água ficou rosa claro igual ao tom 7,4 da escala → pH 7,4, digita 7,4 aqui. No cloro, amarelo fraquinho igual ao 0,5 → cloro 0,5 ppm. <strong>⚠️ Leia a bula do fornecedor:</strong> número de gotas, ordem e tempo de espera mudam de marca pra marca — e reagente vencido mente no resultado.',
  fita: '<strong>🎞️ Teste de fita — como funciona:</strong> mergulha a tirinha na água, tira sem sacudir, espera os segundos da bula e compara cada quadradinho com a tabela da embalagem. Mede vários parâmetros de uma vez (pH, cloro, alcalinidade, cianúrico). É o mais rápido, mas o menos preciso: umidade e fita vencida alteram a cor. <strong>Exemplo:</strong> mergulhou, esperou, o quadradinho do pH ficou laranja igual ao 7,2 da tabela e o do cloro verde-claro igual ao 1,0 → digita pH 7,2 e cloro 1,0 aqui. <strong>⚠️ Leia a bula do fornecedor:</strong> tempo de mergulho e de leitura são decisivos — ler tarde demais muda o resultado.',
  escala: '<strong>🌈 Escala de cor — como funciona:</strong> é o kit de dois tubos da foto: um lado pro cloro (escala amarela), outro pro pH (escala rosa). Enche os tubos, pinga o reagente de cada lado, e compara a cor da água com os tons impressos ao lado, contra a luz. <strong>Exemplo:</strong> lado do cloro ficou amarelo igual ao tom 1,5 e lado do pH rosa igual ao 7,6 → digita cloro 1,5 e pH 7,6 aqui. Alcalinidade esse kit não mede — pra ela precisa fita ou teste de gota próprio. <strong>⚠️ Leia a bula do fornecedor:</strong> quantas gotas de cada reagente e qual lado é qual mudam por marca; compare sempre com luz do dia, não sob lâmpada amarela.'
};
document.querySelectorAll('.test-card').forEach((card) => {
  card.addEventListener('click', () => {
    const box = document.getElementById('test-detail');
    const info = TEST_INFO[card.dataset.test];
    if (!box.hidden && box.dataset.current === card.dataset.test) { box.hidden = true; return; }
    box.innerHTML = info; box.dataset.current = card.dataset.test; box.hidden = false;
  });
});

const stepRecipe = document.getElementById('step-recipe');
if (stepRecipe) stepRecipe.addEventListener('click', (e) => {
  e.preventDefault();
  calculate(true);
  const out = document.getElementById('result');
  out.hidden = false;
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

document.addEventListener('click', (e) => {
  if (e.target.closest('#company-save')) {
    const st = document.getElementById('company-status');
    st.textContent = 'Salvando…';
    let tries = 0;
    const attempt = () => { if (window.__saveCompany) window.__saveCompany();
      else if (++tries < 20) setTimeout(attempt, 500);
      else st.textContent = '⚠️ Não consegui salvar agora. Recarregue a página e tente de novo.'; };
    attempt();
  }
});

document.addEventListener('change', (e) => {
  if ((e.target.id === 'company-logo' || e.target.id === 'company-logo-camera') && e.target.files[0]) {
    const url = URL.createObjectURL(e.target.files[0]);
    document.getElementById('company-logo-preview').innerHTML =
      '<img src="' + url + '" alt="Logo escolhida" style="max-height:80px;max-width:200px"><p class="note">É essa logo que vai sair no relatório. Toque em Salvar pra confirmar.</p>';
  }
});

document.addEventListener('click', (e) => {
  if (e.target.closest('#company-logo-camera-btn')) document.getElementById('company-logo-camera').click();
});
