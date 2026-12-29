// Dose Certa Piscinas — fórmulas conferidas (ver docs/FORMULAS.md)
// Todas as doses são estimativas: o rótulo do produto prevalece.

export const TARGETS = {
  ph: { min: 7.2, max: 7.6, ideal: 7.4 },
  alkalinity: { min: 80, max: 120, ideal: 100 }, // ppm
  freeChlorine: { min: 1, max: 3, ideal: 2.5 }, // ppm
  cya: { min: 30, max: 50, ideal: 40 }, // ppm
};

const clampPositive = (n) => Math.max(0, Number(n) || 0);

// ---------- Volume (litros) ----------
export function volumeRectangular(lengthM, widthM, avgDepthM) {
  return clampPositive(lengthM) * clampPositive(widthM) * clampPositive(avgDepthM) * 1000;
}
export function volumeRound(diameterM, avgDepthM) {
  // pi/4 * 1000 ≈ 785
  return clampPositive(diameterM) ** 2 * clampPositive(avgDepthM) * 785;
}
export function volumeOval(majorM, minorM, avgDepthM) {
  return clampPositive(majorM) * clampPositive(minorM) * clampPositive(avgDepthM) * 785;
}

// ---------- Alcalinidade ----------
// Bicarbonato de sódio: 1,68 g por 1.000 L sobe 1 ppm (17 g sobem 10 ppm).
export function bicarbonateGrams(volumeL, currentPpm, targetPpm = 100) {
  const delta = clampPositive(targetPpm - currentPpm);
  return delta * 1.68 * (clampPositive(volumeL) / 1000);
}
// Ácido muriático 31,45%: estimativa química ~20 mL por 1.000 L baixa 10 ppm.
// Rótulos variam (5–15 mL): aplicar metade, circular e retestar.
export function acidForAlkalinityMl(volumeL, currentPpm, targetPpm = 100) {
  const delta = clampPositive(currentPpm - targetPpm);
  return delta * 2.0 * (clampPositive(volumeL) / 1000);
}

// ---------- Cloro ----------
// 1 ppm em 1.000 L = 1 g de cloro ativo. Divide-se pelo teor do produto.
export function chlorineProductGrams(volumeL, currentPpm, targetPpm, concentrationPct) {
  const delta = clampPositive(targetPpm - currentPpm);
  const fraction = clampPositive(concentrationPct) / 100;
  if (!fraction) return 0;
  return (delta * (clampPositive(volumeL) / 1000)) / fraction;
}
// Cloro líquido: resultado aproximado em mL (teor em % de cloro ativo).
export function liquidChlorineMl(volumeL, currentPpm, targetPpm, concentrationPct) {
  return chlorineProductGrams(volumeL, currentPpm, targetPpm, concentrationPct);
}
// Cloro livre mínimo recomendado em função do estabilizante (regra FC/CYA).
export function minFreeChlorineForCya(cyaPpm) {
  return clampPositive(cyaPpm) * 0.075;
}

// ---------- pH (estimativas em faixa — aplicar fracionado e retestar) ----------
// Barrilha (carbonato de sódio) para subir o pH até ~7,4.
// Faixa entre tabelas de fabricantes: depende da alcalinidade.
export function sodaAshRangeGrams(volumeL, currentPh, alkalinityPpm = 100, targetPh = 7.4) {
  const delta = clampPositive(targetPh - currentPh);
  if (!delta) return { low: 0, high: 0 };
  const per1000Low = (delta / 0.2) * 7.5; // tabela conservadora
  // Tabela tipo Genco: ~13 g/1.000 L saindo de 7,2 e ~46 g saindo de 6,4 (AT ~100)
  const tablePer1000 = Math.min(60, Math.max(0, (7.4 - currentPh) * 42 + 5));
  const taFactor = Math.max(0.7, Math.min(1.3, (Number(alkalinityPpm) || 100) / 100));
  const per1000High = tablePer1000 * taFactor;
  const factor = clampPositive(volumeL) / 1000;
  return {
    low: Math.min(per1000Low, per1000High) * factor,
    high: Math.max(per1000Low, per1000High) * factor,
  };
}
// Ácido muriático / redutor de pH líquido para baixar o pH.
// Faixa entre rótulo (Genco: 10–20 mL/1.000 L) e tabela de demanda de ácido.
export function acidForPhRangeMl(volumeL, currentPh, alkalinityPpm = 100, targetPh = 7.4) {
  const delta = clampPositive(currentPh - targetPh);
  if (!delta) return { low: 0, high: 0 };
  const taFactor = Math.max(0.8, Math.min(1.3, (Number(alkalinityPpm) || 100) / 100));
  const per1000Low = (delta / 0.2) * 5; // ~10 mL/1.000 L para -0,4 (rótulo)
  const per1000High = delta * 10 * 4.7 * taFactor; // demanda de ácido, AT 100
  const factor = clampPositive(volumeL) / 1000;
  return { low: per1000Low * factor, high: per1000High * factor };
}

// ---------- Ácido cianúrico (estabilizante) ----------
// ~1 g por 1.000 L sobe 1 ppm. Para baixar, só diluindo (drenar e repor).
export function cyaUpGrams(volumeL, currentPpm, targetPpm = 40) {
  const delta = clampPositive(targetPpm - currentPpm);
  return delta * (clampPositive(volumeL) / 1000);
}
export function cyaDilutionPercent(currentPpm, targetPpm = 40) {
  if (!currentPpm || currentPpm <= targetPpm) return 0;
  return (1 - targetPpm / currentPpm) * 100;
}

// ---------- Produtos por dose de rótulo (mL ou g por 1.000 L) ----------
export function doseByVolume(volumeL, dosePer1000) {
  return clampPositive(dosePer1000) * (clampPositive(volumeL) / 1000);
}
export const LABEL_DOSES = {
  algicideMaintenanceMl: { min: 3, max: 5 }, // semanal
  algicideShockMl: { min: 7, max: 10 }, // varia muito por marca: conferir rótulo
  clarifierMaintenanceMl: 1.5,
  clarifierCloudyMl: { min: 3, max: 6 },
  clarifierDecantMl: { min: 6, max: 15 }, // varia por marca
  aluminumSulfateG: 40,
  sodaAshWithSulfateG: 16,
};

export function formatAmount(value, unit = 'g') {
  const n = Number(value) || 0;
  if (unit === 'g' && n >= 1000) return `${(n / 1000).toFixed(2).replace('.', ',')} kg`;
  if (unit === 'mL' && n >= 1000) return `${(n / 1000).toFixed(2).replace('.', ',')} L`;
  const rounded = n >= 100 ? Math.round(n) : Math.round(n * 10) / 10;
  return `${String(rounded).replace('.', ',')} ${unit}`;
}
export function formatRange(range, unit = 'g') {
  if (!range || (!range.low && !range.high)) return `0 ${unit}`;
  return `${formatAmount(range.low, unit)} a ${formatAmount(range.high, unit)}`;
}
