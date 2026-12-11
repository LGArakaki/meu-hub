// Meu Hub - Pure Calculations, Currency & Formatting

const CURRENCY_META = {
  JPY: { code: 'JPY', symbol: '¥', name: 'Iene (JPY)', decimals: 0 },
  BRL: { code: 'BRL', symbol: 'R$', name: 'Real (BRL)', decimals: 2 },
  USD: { code: 'USD', symbol: '$', name: 'Dólar (USD)', decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro (EUR)', decimals: 2 }
};

function normalizeCurrencyCode(c) {
  const s = String(c || '').trim().toUpperCase();
  if (s === '¥' || s === 'JPY' || s === 'IEN' || s === 'IENE') return 'JPY';
  if (s === 'R$' || s === 'BRL') return 'BRL';
  if (s === '$' || s === 'USD' || s === 'US$') return 'USD';
  if (s === '€' || s === 'EUR') return 'EUR';
  return 'JPY';
}

function getCurrencySymbol(c) {
  const code = normalizeCurrencyCode(c);
  return (CURRENCY_META[code] && CURRENCY_META[code].symbol) || '¥';
}

function getNormalLimitMinutes(comp) {
  if (comp && comp.normalHours !== undefined) {
    return (Number(comp.normalHours) || 0) * 60 + (Number(comp.normalMins) || 0);
  }
  return Math.round((Number(comp && comp.overtimeAfter) || 8) * 60);
}

function parseTimeToMin(hhmm) {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function isMinuteInNightWindow(minOfDay, startMin, endMin) {
  if (startMin < endMin) return minOfDay >= startMin && minOfDay < endMin;
  return minOfDay >= startMin || minOfDay < endMin;
}

function calculateRecordMetrics(rec, baseComp) {
  const comp = rec && rec.rateSnapshot ? { ...baseComp, ...rec.rateSnapshot } : (baseComp || {});
  if (!rec || rec.dayType === 'off' || rec.dayType === 'absence') {
    return { netMin: 0, normalMin: 0, overtimeMin: 0, nightMin: 0, satMin: 0, sunMin: 0, totalBreakMin: 0, basePay: 0, otExtraPay: 0, nightExtraPay: 0, weekendExtraPay: 0, gross: 0 };
  }
  if (!rec.start || !rec.end) {
    return { netMin: 0, normalMin: 0, overtimeMin: 0, nightMin: 0, satMin: 0, sunMin: 0, totalBreakMin: 0, basePay: 0, otExtraPay: 0, nightExtraPay: 0, weekendExtraPay: 0, gross: 0 };
  }
  const start = new Date(rec.start);
  const end = new Date(rec.end);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return { netMin: 0, normalMin: 0, overtimeMin: 0, nightMin: 0, satMin: 0, sunMin: 0, totalBreakMin: 0, basePay: 0, otExtraPay: 0, nightExtraPay: 0, weekendExtraPay: 0, gross: 0 };
  }
  const totalMin = Math.max(0, Math.round((end - start) / 60000));

  const breakNormal = rec.breakNormalMin !== undefined ? (Number(rec.breakNormalMin) || 0) : (Number(rec.breakMin) || 0);
  const breakExtra = rec.breakExtraMin !== undefined ? (Number(rec.breakExtraMin) || 0) : 0;
  const normalLimitMin = getNormalLimitMinutes(comp);
  const normalSpanMin = normalLimitMin + breakNormal;

  const normalRaw = Math.min(totalMin, normalSpanMin);
  const normalMin = Math.max(0, normalRaw - breakNormal);

  const extraRaw = Math.max(0, totalMin - normalSpanMin);
  const appliedBreakExtra = extraRaw > 0 ? Math.min(extraRaw, breakExtra) : 0;
  const overtimeMin = Math.max(0, extraRaw - appliedBreakExtra);

  const netMin = normalMin + overtimeMin;
  const totalBreakMin = Math.min(totalMin, breakNormal) + appliedBreakExtra;

  if (netMin === 0) {
    return { netMin: 0, normalMin: 0, overtimeMin: 0, nightMin: 0, satMin: 0, sunMin: 0, totalBreakMin, basePay: 0, otExtraPay: 0, nightExtraPay: 0, weekendExtraPay: 0, gross: 0 };
  }

  const nightStartMin = parseTimeToMin(comp.nightStart || '22:00');
  const nightEndMin = parseTimeToMin(comp.nightEnd || '05:00');
  const hourly = Number(comp.hourlyRate) || 0;
  const bonusHr = Number(comp.bonusPerHour) || 0;
  const otPct = Number(comp.overtimePct) || 0;
  const nightPct = Number(comp.nightPct) || 0;
  const satPct = Number(comp.satPct) || 0;
  const sunPct = Number(comp.sunPct) || 0;
  const stackRule = comp.stackRule || 'highest';

  const normScale = normalRaw > 0 ? (normalMin / normalRaw) : 0;
  const extScale = extraRaw > 0 ? (overtimeMin / extraRaw) : 0;

  let rawNightMin = 0;
  let rawNormalNightMin = 0;
  let rawExtraNightMin = 0;
  for (let i = 0; i < totalMin; i++) {
    const cur = new Date(start.getTime() + i * 60000);
    const minOfDay = cur.getHours() * 60 + cur.getMinutes();
    if (isMinuteInNightWindow(minOfDay, nightStartMin, nightEndMin)) {
      rawNightMin++;
      if (i >= normalSpanMin) rawExtraNightMin++;
      else rawNormalNightMin++;
    }
  }

  const rawNightInsideVal = (comp.breakNightInsideMin !== undefined && comp.breakNightInsideMin !== null && comp.breakNightInsideMin !== '')
    ? Number(comp.breakNightInsideMin)
    : (baseComp && baseComp.breakNightInsideMin !== undefined && baseComp.breakNightInsideMin !== null && baseComp.breakNightInsideMin !== '' ? Number(baseComp.breakNightInsideMin) : null);

  const useExactNightBreak = rawNightInsideVal !== null && rawNightMin > 0;
  const nightBreakMin = useExactNightBreak ? Math.min(rawNightMin, totalBreakMin, Math.max(0, rawNightInsideVal)) : 0;
  const normalNightBreak = useExactNightBreak && rawNightMin > 0 ? nightBreakMin * (rawNormalNightMin / rawNightMin) : 0;
  const normalDayBreak = useExactNightBreak ? Math.max(0, Math.min(totalMin, breakNormal) - normalNightBreak) : 0;
  const rawNormalDayMin = Math.max(0, normalRaw - rawNormalNightMin);
  const normNightScale = useExactNightBreak && rawNormalNightMin > 0 ? Math.max(0, (rawNormalNightMin - normalNightBreak) / rawNormalNightMin) : normScale;
  const normDayScale = useExactNightBreak && rawNormalDayMin > 0 ? Math.max(0, (rawNormalDayMin - normalDayBreak) / rawNormalDayMin) : normScale;

  let satMinRaw = 0;
  let sunMinRaw = 0;
  let otExtraPay = 0;
  let nightExtraPay = 0;
  let weekendExtraPay = 0;

  for (let i = 0; i < totalMin; i++) {
    const cur = new Date(start.getTime() + i * 60000);
    const minOfDay = cur.getHours() * 60 + cur.getMinutes();
    const isNight = isMinuteInNightWindow(minOfDay, nightStartMin, nightEndMin);

    const isExtra = i >= normalSpanMin;
    const weightMin = isExtra
      ? extScale
      : (useExactNightBreak ? (isNight ? normNightScale : normDayScale) : normScale);
    if (weightMin <= 0) continue;

    // Real calendar day of each worked minute (supports shifts crossing midnight & weekends)
    const dow = cur.getDay();
    if (dow === 6) satMinRaw += weightMin;
    else if (dow === 0) sunMinRaw += weightMin;
    const dayPct = dow === 0 ? sunPct : dow === 6 ? satPct : 0;
    const minRate = hourly / 60;

    if (stackRule === 'sum') {
      if (dayPct > 0) weekendExtraPay += weightMin * minRate * (dayPct / 100);
      if (isExtra && otPct > 0) otExtraPay += weightMin * minRate * (otPct / 100);
      if (isNight && nightPct > 0) nightExtraPay += weightMin * minRate * (nightPct / 100);
    } else {
      const pOt = isExtra ? otPct : 0;
      const pNi = isNight ? nightPct : 0;
      const best = Math.max(dayPct, pOt, pNi);
      if (best > 0) {
        if (best === pOt && pOt > 0) otExtraPay += weightMin * minRate * (best / 100);
        else if (best === pNi && pNi > 0) nightExtraPay += weightMin * minRate * (best / 100);
        else weekendExtraPay += weightMin * minRate * (best / 100);
      }
    }
  }

  const nightMin = useExactNightBreak ? Math.max(0, rawNightMin - nightBreakMin) : Math.round(rawNightMin * (totalMin > 0 ? (netMin / totalMin) : 0));
  const satMin = Math.round(satMinRaw);
  const sunMin = Math.round(sunMinRaw);
  const basePay = (netMin / 60) * (hourly + bonusHr);

  const gross = basePay + otExtraPay + nightExtraPay + weekendExtraPay;
  return { netMin, normalMin, overtimeMin, nightMin, satMin, sunMin, totalBreakMin, basePay, otExtraPay, nightExtraPay, weekendExtraPay, gross };
}

function getMonthlyBonuses(comp, completedWorkedCount, hasAbsence = false) {
  if (!comp || completedWorkedCount === 0) return 0;
  const attendance = hasAbsence ? 0 : (Number(comp.bonusAttendance) || 0);
  return (Number(comp.bonusRent) || 0) +
         (Number(comp.bonusFuel) || 0) +
         ((Number(comp.bonusFuelDaily) || 0) * completedWorkedCount) +
         attendance +
         (Number(comp.bonusOther) || 0);
}

function formatHours(minutes) {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h${String(rem).padStart(2, '0')}`;
}

function formatCurrency(val, symbolOrCode = 'JPY') {
  const n = Number(val) || 0;
  const sym = getCurrencySymbol(symbolOrCode);
  if (sym === '¥') return `${sym}${Math.round(n).toLocaleString('pt-BR')}`;
  return `${sym}${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function summarizeByCurrency(items, getVal, getCurr, defaultCurr = 'JPY') {
  const map = {};
  (items || []).forEach((item) => {
    const v = Number(getVal(item)) || 0;
    const code = normalizeCurrencyCode(getCurr(item) || defaultCurr);
    map[code] = (map[code] || 0) + v;
  });
  return map;
}

function formatMultiCurrency(currMap, defaultCurr = 'JPY') {
  const entries = Object.entries(currMap || {}).filter(([, v]) => Math.abs(v) > 0.0001);
  if (entries.length === 0) return formatCurrency(0, defaultCurr);
  return entries.map(([code, val]) => formatCurrency(val, code)).join(' · ');
}

function findFxRate(fromCode, toCode, fxRates = []) {
  const from = normalizeCurrencyCode(fromCode);
  const to = normalizeCurrencyCode(toCode);
  if (from === to) return { rate: 1, date: '', source: 'Mesma moeda', inverted: false };
  const list = Array.isArray(fxRates) ? fxRates : [];
  const direct = list.find(r => normalizeCurrencyCode(r.from) === from && normalizeCurrencyCode(r.to) === to && Number(r.rate) > 0);
  if (direct) return { rate: Number(direct.rate), date: direct.date || '', source: direct.source || 'Manual', inverted: false };
  const inv = list.find(r => normalizeCurrencyCode(r.from) === to && normalizeCurrencyCode(r.to) === from && Number(r.rate) > 0);
  if (inv) return { rate: 1 / Number(inv.rate), date: inv.date || '', source: inv.source || 'Manual (invertida)', inverted: true };
  return null;
}

function convertCurrencyMap(currMap, baseCurrency = 'JPY', fxRates = []) {
  const base = normalizeCurrencyCode(baseCurrency);
  const entries = Object.entries(currMap || {}).filter(([, v]) => Math.abs(v) > 0.0001);
  if (entries.length === 0) return { ok: true, total: 0, baseCurrency: base, usedRates: [], missing: [] };
  let total = 0;
  const usedRates = [];
  const missing = [];
  for (const [code, val] of entries) {
    if (code === base) {
      total += val;
      continue;
    }
    const fx = findFxRate(code, base, fxRates);
    if (!fx) {
      missing.push(code);
    } else {
      total += val * fx.rate;
      usedRates.push({ from: code, to: base, ...fx });
    }
  }
  if (missing.length > 0) {
    return { ok: false, total: null, baseCurrency: base, usedRates, missing };
  }
  return { ok: true, total, baseCurrency: base, usedRates, missing: [] };
}

function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getPeriodRange(refDate, closingDay) {
  const y = refDate.getFullYear();
  const m = refDate.getMonth();
  if (!closingDay || closingDay === 'last') {
    const start = new Date(y, m, 1, 0, 0, 0);
    const end = new Date(y, m + 1, 0, 23, 59, 59);
    return { start, end };
  }
  const day = Number(closingDay);
  const prevLastDay = new Date(y, m, 0).getDate();
  const start = day >= prevLastDay
    ? new Date(y, m, 1, 0, 0, 0)
    : new Date(y, m - 1, day + 1, 0, 0, 0);
  const curLastDay = new Date(y, m + 1, 0).getDate();
  const end = new Date(y, m, Math.min(day, curLastDay), 23, 59, 59);
  return { start, end };
}

function getCompanyRecordsForPeriod(companyId, refDate) {
  const comp = state.companies.find(c => c.id === companyId);
  if (!comp) return [];
  const { start, end } = getPeriodRange(refDate, comp.closingDay);
  return state.records
    .filter(r => r.companyId === companyId)
    .filter(r => {
      const d = new Date(r.start);
      return d >= start && d <= end;
    })
    .sort((a, b) => new Date(b.start) - new Date(a.start));
}

function buildRateSnapshot(comp) {
  if (!comp) return null;
  return {
    currency: comp.currency || '¥',
    hourlyRate: Number(comp.hourlyRate) || 0,
    bonusPerHour: Number(comp.bonusPerHour) || 0,
    overtimePct: Number(comp.overtimePct) || 0,
    nightPct: Number(comp.nightPct) || 0,
    satPct: Number(comp.satPct) || 0,
    sunPct: Number(comp.sunPct) || 0,
    normalHours: comp.normalHours !== undefined ? Number(comp.normalHours) : 8,
    normalMins: comp.normalMins !== undefined ? Number(comp.normalMins) : 0,
    nightStart: comp.nightStart || '22:00',
    nightEnd: comp.nightEnd || '05:00',
    stackRule: comp.stackRule || 'highest',
    breakNightInsideMin: (comp.breakNightInsideMin !== undefined && comp.breakNightInsideMin !== null && comp.breakNightInsideMin !== '') ? Number(comp.breakNightInsideMin) : null
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CURRENCY_META,
    normalizeCurrencyCode,
    getCurrencySymbol,
    getNormalLimitMinutes,
    parseTimeToMin,
    isMinuteInNightWindow,
    calculateRecordMetrics,
    getMonthlyBonuses,
    formatHours,
    formatCurrency,
    summarizeByCurrency,
    formatMultiCurrency,
    findFxRate,
    convertCurrencyMap,
    toLocalInputValue,
    getPeriodRange,
    buildRateSnapshot
  };
}
