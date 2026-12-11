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

  const weekendRule = comp.weekendRule || 'minute';
  const entryDow = start.getDay();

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

    // Weekend rule: 'entry' uses shift start day; 'minute' uses real calendar day of each minute
    const dow = weekendRule === 'entry' ? entryDow : cur.getDay();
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

function isFxRateStale(dateStr, refDate = new Date(), maxDays = 30) {
  if (!dateStr) return true;
  const d = new Date(String(dateStr).slice(0, 10) + 'T12:00:00');
  if (isNaN(d.getTime())) return true;
  const diffDays = Math.floor((refDate.getTime() - d.getTime()) / 86400000);
  return diffDays > maxDays;
}

function findDirectOrInverseFx(from, to, fxRates = [], refDate = new Date()) {
  const list = Array.isArray(fxRates) ? fxRates : [];
  const candidates = [];
  list.forEach((r) => {
    if (!r || !(Number(r.rate) > 0)) return;
    const rf = normalizeCurrencyCode(r.from);
    const rt = normalizeCurrencyCode(r.to);
    if (rf === from && rt === to) {
      candidates.push({
        rate: Number(r.rate),
        date: r.date || '',
        source: r.source || 'Manual',
        inverted: false,
        stale: isFxRateStale(r.date, refDate),
        via: null
      });
    } else if (rf === to && rt === from) {
      candidates.push({
        rate: 1 / Number(r.rate),
        date: r.date || '',
        source: `${r.source || 'Manual'} (invertida)`,
        inverted: true,
        stale: isFxRateStale(r.date, refDate),
        via: null
      });
    }
  });
  if (candidates.length === 0) return null;
  // Select the most recent valid rate
  candidates.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return candidates[0];
}

function findFxRate(fromCode, toCode, fxRates = [], refDate = new Date()) {
  const from = normalizeCurrencyCode(fromCode);
  const to = normalizeCurrencyCode(toCode);
  if (from === to) return { rate: 1, date: '', source: 'Mesma moeda', inverted: false, stale: false, via: null };

  const direct = findDirectOrInverseFx(from, to, fxRates, refDate);
  if (direct) return direct;

  // 2-hop intermediate currency triangulation (only with valid traceable rates)
  const mids = ['USD', 'JPY', 'BRL', 'EUR'].filter(c => c !== from && c !== to);
  let bestTri = null;
  for (const mid of mids) {
    const leg1 = findDirectOrInverseFx(from, mid, fxRates, refDate);
    const leg2 = findDirectOrInverseFx(mid, to, fxRates, refDate);
    if (leg1 && leg2) {
      const olderDate = (!leg1.date || !leg2.date) ? (leg1.date || leg2.date) : (leg1.date < leg2.date ? leg1.date : leg2.date);
      const tri = {
        rate: leg1.rate * leg2.rate,
        date: olderDate,
        source: `${leg1.source} + ${leg2.source} (via ${mid})`,
        inverted: false,
        stale: leg1.stale || leg2.stale,
        via: mid,
        legs: [leg1, leg2]
      };
      if (!bestTri || (tri.date || '') > (bestTri.date || '')) {
        bestTri = tri;
      }
    }
  }
  return bestTri;
}

function convertCurrencyMap(currMap, baseCurrency = 'JPY', fxRates = [], refDate = new Date()) {
  const base = normalizeCurrencyCode(baseCurrency);
  const entries = Object.entries(currMap || {}).filter(([, v]) => Math.abs(v) > 0.0001);
  if (entries.length === 0) return { ok: true, total: 0, baseCurrency: base, usedRates: [], missing: [], hasStaleRates: false };
  let total = 0;
  const usedRates = [];
  const missing = [];
  let hasStaleRates = false;
  for (const [code, val] of entries) {
    if (code === base) {
      total += val;
      continue;
    }
    const fx = findFxRate(code, base, fxRates, refDate);
    if (!fx) {
      missing.push(code);
    } else {
      total += val * fx.rate;
      if (fx.stale) hasStaleRates = true;
      usedRates.push({ from: code, to: base, ...fx });
    }
  }
  if (missing.length > 0) {
    return { ok: false, total: null, baseCurrency: base, usedRates, missing, hasStaleRates };
  }
  return { ok: true, total, baseCurrency: base, usedRates, missing: [], hasStaleRates };
}

function toLocalDateStr(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function computeAccountBalances(fin = {}, baseCurrency = 'JPY', refDate = new Date()) {
  const base = normalizeCurrencyCode(fin.baseCurrency || baseCurrency || 'JPY');
  const todayStr = toLocalDateStr(refDate);
  const endOfMonthDate = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0);
  const endOfMonthStr = toLocalDateStr(endOfMonthDate);

  const currentByCurr = {};
  const monthEndByCurr = {};
  const perAccount = {};

  (fin.accounts || []).forEach((acc) => {
    const accCurr = normalizeCurrencyCode(acc.currency || base);
    let curBal = Number(acc.balance) || 0;
    let endBal = Number(acc.balance) || 0;

    (fin.transactions || []).forEach((t) => {
      const tDate = t.date ? String(t.date).slice(0, 10) : '';
      const applyTo = (bal) => {
        let next = bal;
        if (t.accountId === acc.id) {
          if (t.type === 'income') next += (Number(t.amount) || 0);
          else next -= (Number(t.amount) || 0);
        }
        if (t.type === 'transfer' && t.toAccountId === acc.id) {
          const credit = t.toAmount !== undefined && t.toAmount !== null ? Number(t.toAmount) : Number(t.amount);
          next += (credit || 0);
        }
        return next;
      };
      if (!tDate || tDate <= todayStr) curBal = applyTo(curBal);
      if (!tDate || tDate <= endOfMonthStr) endBal = applyTo(endBal);
    });

    perAccount[acc.id] = { current: curBal, monthEnd: endBal, currency: accCurr };
    currentByCurr[accCurr] = (currentByCurr[accCurr] || 0) + curBal;
    monthEndByCurr[accCurr] = (monthEndByCurr[accCurr] || 0) + endBal;
  });

  return { baseCurrency: base, todayStr, endOfMonthStr, currentByCurr, monthEndByCurr, perAccount };
}

function computeNetWorthSummary(fin = {}, baseCurrency = 'JPY', refDate = new Date()) {
  const base = normalizeCurrencyCode(fin.baseCurrency || baseCurrency || 'JPY');
  const fxRates = Array.isArray(fin.fxRates) ? fin.fxRates : [];
  const accBalances = computeAccountBalances(fin, base, refDate);
  const endOfMonth = accBalances.endOfMonthStr;
  const accountsByCurr = accBalances.monthEndByCurr;
  const currentAccountsByCurr = accBalances.currentByCurr;

  const investmentsByCurr = {};
  (fin.investments || []).forEach((inv) => {
    const cur = normalizeCurrencyCode(inv.currency || base);
    investmentsByCurr[cur] = (investmentsByCurr[cur] || 0) + (Number(inv.amount) || 0);
  });

  const otherAssetsByCurr = {};
  (fin.otherAssets || []).forEach((oa) => {
    const cur = normalizeCurrencyCode(oa.currency || base);
    otherAssetsByCurr[cur] = (otherAssetsByCurr[cur] || 0) + (Number(oa.value) || 0);
  });

  const debtsByCurr = {};
  (fin.debts || []).forEach((d) => {
    const cur = normalizeCurrencyCode(d.currency || base);
    const rem = d.remainingAmount !== undefined ? Number(d.remainingAmount) : Number(d.totalAmount);
    debtsByCurr[cur] = (debtsByCurr[cur] || 0) + Math.max(0, rem || 0);
  });

  // Future installments (expense transactions dated after end of reference month)
  const installmentsByCurr = {};
  (fin.transactions || []).forEach((t) => {
    if (t.type === 'expense' && t.date && t.date > endOfMonth) {
      const cur = normalizeCurrencyCode(t.currency || base);
      installmentsByCurr[cur] = (installmentsByCurr[cur] || 0) + (Number(t.amount) || 0);
    }
  });

  const allCurrs = new Set([
    ...Object.keys(accountsByCurr),
    ...Object.keys(investmentsByCurr),
    ...Object.keys(otherAssetsByCurr),
    ...Object.keys(debtsByCurr),
    ...Object.keys(installmentsByCurr)
  ]);

  const netWorthByCurr = {};
  allCurrs.forEach((c) => {
    netWorthByCurr[c] =
      (accountsByCurr[c] || 0) +
      (investmentsByCurr[c] || 0) +
      (otherAssetsByCurr[c] || 0) -
      (debtsByCurr[c] || 0) -
      (installmentsByCurr[c] || 0);
  });

  const netWorthFx = convertCurrencyMap(netWorthByCurr, base, fxRates, refDate);
  return {
    baseCurrency: base,
    accountsByCurr,
    currentAccountsByCurr,
    perAccount: accBalances.perAccount,
    investmentsByCurr,
    otherAssetsByCurr,
    debtsByCurr,
    installmentsByCurr,
    netWorthByCurr,
    netWorthFx
  };
}

function computeNetWorthEvolution(fin = {}, baseCurrency = 'JPY', refDate = new Date(), mode = 'monthly') {
  const base = normalizeCurrencyCode(fin.baseCurrency || baseCurrency || 'JPY');
  const fxRates = Array.isArray(fin.fxRates) ? fin.fxRates : [];
  const snapshots = Array.isArray(fin.netWorthSnapshots) ? fin.netWorthSnapshots : [];
  const invEvents = Array.isArray(fin.investmentEvents) ? fin.investmentEvents : [];

  const points = [];
  if (mode === 'annual') {
    const curYear = refDate.getFullYear();
    for (let offset = 3; offset >= 0; offset--) {
      const y = curYear - offset;
      const dt = offset === 0 ? new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()) : new Date(y, 11, 31);
      const ym = `${y}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const snap = snapshots.find(s => s.ym === ym) || (offset > 0 ? snapshots.filter(s => s.ym && s.ym.startsWith(`${y}-`)).sort((a, b) => b.ym.localeCompare(a.ym))[0] : null);
      const nw = computeNetWorthSummary(fin, base, dt);
      const val = snap && snap.totalBase !== undefined
        ? Number(snap.totalBase)
        : (nw.netWorthFx.ok ? nw.netWorthFx.total : (nw.netWorthByCurr[base] || 0));
      points.push({
        key: String(y),
        label: String(y),
        value: val,
        ok: snap ? true : nw.netWorthFx.ok,
        fromSnapshot: Boolean(snap)
      });
    }
  } else {
    for (let offset = 5; offset >= 0; offset--) {
      const dt = new Date(refDate.getFullYear(), refDate.getMonth() - offset + 1, 0);
      const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const snap = snapshots.find(s => s.ym === ym);
      const nw = computeNetWorthSummary(fin, base, dt);
      const val = snap && snap.totalBase !== undefined
        ? Number(snap.totalBase)
        : (nw.netWorthFx.ok ? nw.netWorthFx.total : (nw.netWorthByCurr[base] || 0));
      points.push({
        key: ym,
        label: dt.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }),
        value: val,
        ok: snap ? true : nw.netWorthFx.ok,
        fromSnapshot: Boolean(snap)
      });
    }
  }

  // Separate contributions (aportes), yields (rendimentos), and FX variation
  const aportesByCurr = {};
  const yieldsByCurr = {};
  invEvents.forEach((ev) => {
    const cur = normalizeCurrencyCode(ev.currency || base);
    const amt = Number(ev.amount) || 0;
    if (ev.kind === 'aporte') aportesByCurr[cur] = (aportesByCurr[cur] || 0) + amt;
    else if (ev.kind === 'resgate') aportesByCurr[cur] = (aportesByCurr[cur] || 0) - amt;
    else if (ev.kind === 'rendimento') yieldsByCurr[cur] = (yieldsByCurr[cur] || 0) + amt;
  });

  const currentNw = computeNetWorthSummary(fin, base, refDate);
  const currentVal = points.length ? points[points.length - 1].value : 0;
  const prevVal = points.length > 1 ? points[points.length - 2].value : currentVal;
  const absDelta = currentVal - prevVal;
  const pctDelta = Math.abs(prevVal) > 0.0001 ? ((absDelta / Math.abs(prevVal)) * 100) : 0;

  // FX variation: compare current FX vs oldest recorded rate for non-base currencies
  let fxVariationBase = 0;
  let hasFxVariation = false;
  Object.entries(currentNw.netWorthByCurr).forEach(([curr, val]) => {
    if (curr === base || Math.abs(val) < 0.0001) return;
    const curFx = findFxRate(curr, base, fxRates, refDate);
    const matching = fxRates.filter(r =>
      (normalizeCurrencyCode(r.from) === curr && normalizeCurrencyCode(r.to) === base) ||
      (normalizeCurrencyCode(r.from) === base && normalizeCurrencyCode(r.to) === curr)
    ).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    if (curFx && matching.length >= 2) {
      const oldest = matching[0];
      const oldRate = normalizeCurrencyCode(oldest.from) === curr ? Number(oldest.rate) : (1 / Number(oldest.rate));
      if (oldRate > 0) {
        fxVariationBase += val * (curFx.rate - oldRate);
        hasFxVariation = true;
      }
    }
  });

  return {
    baseCurrency: base,
    mode,
    points,
    currentVal,
    prevVal,
    absDelta,
    pctDelta,
    aportesByCurr,
    yieldsByCurr,
    aportesFx: convertCurrencyMap(aportesByCurr, base, fxRates, refDate),
    yieldsFx: convertCurrencyMap(yieldsByCurr, base, fxRates, refDate),
    fxVariationBase,
    hasFxVariation
  };
}

function computePaymentConferenceMetrics(estimatedGross, holeriteBruto, discounts, netReceived) {
  const est = Number(estimatedGross) || 0;
  const hasBruto = holeriteBruto !== '' && holeriteBruto !== null && holeriteBruto !== undefined && !isNaN(Number(holeriteBruto));
  const hasDisc = discounts !== '' && discounts !== null && discounts !== undefined && !isNaN(Number(discounts));
  const hasNet = netReceived !== '' && netReceived !== null && netReceived !== undefined && !isNaN(Number(netReceived));

  const bruto = hasBruto ? Number(holeriteBruto) : null;
  const disc = hasDisc ? Number(discounts) : null;
  const net = hasNet ? Number(netReceived) : null;

  const expectedNet = (bruto !== null && disc !== null) ? (bruto - disc) : null;
  const diffBrutoVsEstimated = bruto !== null ? (bruto - est) : null;
  const diffNetVsExpectedNet = (net !== null && expectedNet !== null) ? (net - expectedNet) : null;
  const diffNetVsEstimated = net !== null ? (net - est) : null;

  return {
    estimatedGross: est,
    holeriteBruto: bruto,
    discounts: disc,
    expectedNet,
    netReceived: net,
    diffBrutoVsEstimated,
    diffNetVsExpectedNet,
    diffNetVsEstimated
  };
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

function getCompanyPaymentDate(comp, periodRefDate) {
  if (!comp || !comp.paymentDay) return null;
  const ref = periodRefDate instanceof Date ? periodRefDate : new Date(periodRefDate || Date.now());
  const offset = comp.paymentMonthOffset !== undefined && comp.paymentMonthOffset !== '' ? Number(comp.paymentMonthOffset) : 1;
  const targetMonthStart = new Date(ref.getFullYear(), ref.getMonth() + offset, 1, 12, 0, 0);
  const y = targetMonthStart.getFullYear();
  const m = targetMonthStart.getMonth();
  const lastDay = new Date(y, m + 1, 0).getDate();
  const day = comp.paymentDay === 'last' ? lastDay : Math.min(lastDay, Math.max(1, Number(comp.paymentDay) || 1));
  const dt = new Date(y, m, day, 12, 0, 0);

  const rule = comp.paymentWeekendRule || 'prev_friday';
  const dow = dt.getDay();
  if (rule === 'prev_friday') {
    if (dow === 6) dt.setDate(dt.getDate() - 1);
    else if (dow === 0) dt.setDate(dt.getDate() - 2);
  } else if (rule === 'next_monday') {
    if (dow === 6) dt.setDate(dt.getDate() + 2);
    else if (dow === 0) dt.setDate(dt.getDate() + 1);
  }
  return dt;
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
    weekendRule: comp.weekendRule || 'minute',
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
    isFxRateStale,
    findFxRate,
    convertCurrencyMap,
    toLocalDateStr,
    computeAccountBalances,
    computeNetWorthSummary,
    computeNetWorthEvolution,
    computePaymentConferenceMetrics,
    toLocalInputValue,
    getPeriodRange,
    getCompanyPaymentDate,
    buildRateSnapshot
  };
}
