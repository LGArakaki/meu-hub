// Meu Hub - Painel Inicial (Dashboard & Consolidação Multi-Moeda)

let privacyMode = false;

function togglePrivacyMode() {
  privacyMode = !privacyMode;
  document.body.classList.toggle('privacy-masked', privacyMode);
  const btn = document.getElementById('btn-toggle-privacy');
  if (btn) {
    btn.innerHTML = `<i data-lucide="${privacyMode ? 'eye-off' : 'eye'}" class="w-5 h-5"></i>`;
    lucide.createIcons();
  }
}

function addCurrAmount(map, curr, val) {
  const code = normalizeCurrencyCode(curr);
  map[code] = (map[code] || 0) + (Number(val) || 0);
}

async function renderDashboard() {
  if (typeof updateGreetings === 'function') updateGreetings();
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const ym = `${y}-${m}`;
  const monthBadge = document.getElementById('dash-month-badge');
  if (monthBadge) monthBadge.textContent = now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  const fin = state.finance || { accounts: [], transactions: [], investments: [], goals: [], fxRates: [] };
  const baseCurr = normalizeCurrencyCode(fin.baseCurrency || (state.companies[0] ? state.companies[0].currency : 'JPY'));

  // 1. Consolidação do Meu Ponto por empresa e moeda
  let monthWorkMin = 0;
  const activePunches = [];
  const pontoEstByCurr = {};
  const pontoRecByCurr = {};
  const pontoPendingByCurr = {};
  const companyPaymentStatus = [];

  state.companies.forEach((comp) => {
    const compCurr = normalizeCurrencyCode(comp.currency || baseCurr);
    const active = state.records.find(r => r.companyId === comp.id && !r.end && r.dayType !== 'off' && r.dayType !== 'absence');
    if (active) activePunches.push({ comp, rec: active });

    const allRecs = getCompanyRecordsForPeriod(comp.id, now);
    const hasAbs = allRecs.some(r => r.dayType === 'absence');
    const recs = allRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);

    let compEst = 0;
    recs.forEach((r) => {
      const c = calculateRecordMetrics(r, comp);
      monthWorkMin += c.netMin;
      compEst += c.gross;
    });
    compEst += getMonthlyBonuses(comp, recs.length, hasAbs);

    const compReceived = state.payments
      .filter(p => p.companyId === comp.id && p.date && p.date.startsWith(ym))
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);

    const compPending = Math.max(0, compEst - compReceived);
    addCurrAmount(pontoEstByCurr, compCurr, compEst);
    addCurrAmount(pontoRecByCurr, compCurr, compReceived);
    addCurrAmount(pontoPendingByCurr, compCurr, compPending);

    let status = 'none';
    if (compEst > 0 && compReceived >= compEst) status = 'paid';
    else if (compReceived > 0 && compReceived < compEst) status = 'partial';
    else if (compEst > 0 && compReceived === 0) status = 'unpaid';
    else if (compReceived > 0) status = 'paid';

    if (compEst > 0 || compReceived > 0) {
      companyPaymentStatus.push({ comp, compCurr, compEst, compReceived, compPending, status });
    }
  });

  // 2. Receitas extras e despesas (sem duplicar pagamentos vinculados)
  const extraIncomeByCurr = {};
  const expensesByCurr = {};
  (fin.transactions || []).filter(t => t.date && t.date.startsWith(ym)).forEach((t) => {
    const tCurr = normalizeCurrencyCode(t.currency || baseCurr);
    if (t.type === 'income') {
      if (!t.linkedPaymentId) addCurrAmount(extraIncomeByCurr, tCurr, t.amount);
    } else if (t.type === 'expense') {
      addCurrAmount(expensesByCurr, tCurr, t.amount);
    }
  });
  (state.expenses || []).forEach((x) => {
    addCurrAmount(expensesByCurr, x.currency || baseCurr, x.amount);
  });

  // Renda prevista = Recebido do Ponto + Pendente estimado do Ponto + Outras receitas
  const predictedIncomeByCurr = {};
  const realizedIncomeByCurr = {};
  new Set([
    ...Object.keys(pontoRecByCurr),
    ...Object.keys(pontoPendingByCurr),
    ...Object.keys(extraIncomeByCurr)
  ]).forEach((code) => {
    predictedIncomeByCurr[code] = (pontoRecByCurr[code] || 0) + (pontoPendingByCurr[code] || 0) + (extraIncomeByCurr[code] || 0);
    realizedIncomeByCurr[code] = (pontoRecByCurr[code] || 0) + (extraIncomeByCurr[code] || 0);
  });

  // 3. Saldo das contas por moeda
  const accountsByCurr = {};
  (fin.accounts || []).forEach((acc) => {
    const accCurr = normalizeCurrencyCode(acc.currency || baseCurr);
    let b = Number(acc.balance) || 0;
    (fin.transactions || []).forEach((t) => {
      if (t.accountId === acc.id) b += t.type === 'income' ? (Number(t.amount) || 0) : -(Number(t.amount) || 0);
      if (t.type === 'transfer' && t.toAccountId === acc.id) b += (Number(t.amount) || 0);
    });
    addCurrAmount(accountsByCurr, accCurr, b);
  });

  // 4. Patrimônio investido por moeda (com consolidação opcional via taxas cadastradas)
  const investedByCurr = {};
  (fin.investments || []).forEach((inv) => {
    addCurrAmount(investedByCurr, inv.currency || baseCurr, inv.amount);
  });
  const invFx = convertCurrencyMap(investedByCurr, baseCurr, fin.fxRates || []);
  const multiInvCurrencies = Object.keys(investedByCurr).filter(k => Math.abs(investedByCurr[k]) > 0.0001).length > 1;
  const invSub = multiInvCurrencies
    ? (invFx.ok
        ? `Consolidado em ${baseCurr} (${invFx.usedRates.map(r => `${r.from}→${r.to} ${r.rate.toFixed(2)}`).join(', ')})`
        : `${(fin.investments || []).length} ativo(s) · moedas separadas`)
    : `${(fin.investments || []).length} ativo(s)`;
  const invMainText = (multiInvCurrencies && invFx.ok)
    ? formatCurrency(invFx.total, baseCurr)
    : formatMultiCurrency(investedByCurr, baseCurr);

  // 5. Metas financeiras
  const goals = fin.goals || [];
  const goalsPct = goals.length
    ? Math.round(goals.reduce((a, g) => a + Math.min(100, ((Number(g.saved) || 0) / Math.max(1, Number(g.target))) * 100), 0) / goals.length)
    : 0;

  const partialCount = companyPaymentStatus.filter(x => x.status === 'partial').length;
  const unpaidCount = companyPaymentStatus.filter(x => x.status === 'unpaid').length;
  const pendingLabel = unpaidCount > 0 || partialCount > 0
    ? `${partialCount} parcial · ${unpaidCount} sem pgto`
    : (companyPaymentStatus.length ? 'Tudo recebido' : 'Sem lançamentos');

  // Render 8 KPI Cards (2x4) diferenciando claramente previsto x realizado
  document.getElementById('dash-kpi-grid').innerHTML = `
    <button type="button" data-main-nav="view-finance-hub" class="text-left bg-indigo-50/70 border border-dashed border-indigo-300 rounded-2xl p-3.5 hover:shadow-sm transition">
      <div class="flex items-center justify-between gap-1">
        <p class="text-[11px] font-semibold text-indigo-700">Renda prevista</p>
        <span class="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">Estimado</span>
      </div>
      <p class="text-base font-extrabold text-indigo-800 mt-0.5 tabular-nums money-val truncate">${formatMultiCurrency(predictedIncomeByCurr, baseCurr)}</p>
      <p class="text-[10px] text-indigo-700/75 mt-0.5 truncate">Ponto + outras rendas</p>
    </button>
    <button type="button" data-main-nav="view-finance-hub" class="text-left bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 hover:shadow-sm transition">
      <div class="flex items-center justify-between gap-1">
        <p class="text-[11px] font-semibold text-emerald-700">Renda recebida</p>
        <span class="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">Realizado</span>
      </div>
      <p class="text-base font-extrabold text-emerald-700 mt-0.5 tabular-nums money-val truncate">${formatMultiCurrency(realizedIncomeByCurr, baseCurr)}</p>
      <p class="text-[10px] text-emerald-700/75 mt-0.5 truncate">Pagamentos + extras</p>
    </button>
    <button type="button" data-main-nav="view-finance-hub" class="text-left bg-rose-50 border border-rose-200 rounded-2xl p-3.5 hover:shadow-sm transition">
      <p class="text-[11px] font-semibold text-rose-700">Despesas do mês</p>
      <p class="text-base font-extrabold text-rose-700 mt-0.5 tabular-nums money-val truncate">${formatMultiCurrency(expensesByCurr, baseCurr)}</p>
      <p class="text-[10px] text-rose-700/75 mt-0.5">Fixas + variáveis</p>
    </button>
    <button type="button" data-main-nav="view-finance-hub" class="text-left bg-white border border-slate-200 rounded-2xl p-3.5 hover:shadow-sm transition">
      <p class="text-[11px] font-semibold text-slate-500">Saldo das contas</p>
      <p class="text-base font-extrabold text-slate-900 mt-0.5 tabular-nums money-val truncate">${formatMultiCurrency(accountsByCurr, baseCurr)}</p>
      <p class="text-[10px] text-slate-400 mt-0.5">${(fin.accounts || []).length} conta(s)</p>
    </button>
    <button type="button" data-main-nav="view-finance-hub" class="text-left bg-indigo-50 border border-indigo-200 rounded-2xl p-3.5 hover:shadow-sm transition">
      <p class="text-[11px] font-semibold text-indigo-700">Patrimônio investido</p>
      <p class="text-base font-extrabold text-indigo-700 mt-0.5 tabular-nums money-val truncate">${invMainText}</p>
      <p class="text-[10px] text-indigo-700/75 mt-0.5 truncate">${esc(invSub)}</p>
    </button>
    <button type="button" data-main-nav="view-home" class="text-left bg-white border border-slate-200 rounded-2xl p-3.5 hover:shadow-sm transition">
      <p class="text-[11px] font-semibold text-slate-500">A receber (Ponto)</p>
      <p class="text-base font-extrabold text-amber-600 mt-0.5 tabular-nums money-val truncate">${formatMultiCurrency(pontoPendingByCurr, baseCurr)}</p>
      <p class="text-[10px] text-slate-400 mt-0.5 truncate">${esc(pendingLabel)}</p>
    </button>
    <button type="button" data-main-nav="view-home" class="text-left bg-white border border-slate-200 rounded-2xl p-3.5 hover:shadow-sm transition">
      <p class="text-[11px] font-semibold text-slate-500">Horas trabalhadas</p>
      <p class="text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">${formatHours(monthWorkMin)}</p>
      <p class="text-[10px] text-slate-400 mt-0.5">${state.companies.length} empresa(s)</p>
    </button>
    <button type="button" data-main-nav="view-finance-hub" class="text-left bg-white border border-slate-200 rounded-2xl p-3.5 hover:shadow-sm transition">
      <p class="text-[11px] font-semibold text-slate-500">Metas financeiras</p>
      <p class="text-base font-extrabold text-indigo-600 mt-0.5 tabular-nums">${goalsPct}%</p>
      <p class="text-[10px] text-slate-400 mt-0.5">${goals.length} objetivo(s)</p>
    </button>
  `;

  // Smart Alerts (ponto em aberto, documentos vencendo, vencimentos de despesas/metas)
  const alerts = [];
  activePunches.forEach(({ comp }) => {
    alerts.push(`<button type="button" data-open-company="${esc(comp.id)}" class="w-full text-left bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center justify-between">
      <span>Ponto em andamento: <strong>${esc(comp.name)}</strong></span>
      <i data-lucide="chevron-right" class="w-4 h-4"></i>
    </button>`);
  });

  // Fixed expenses with dueDay near today (<= 5 days)
  const todayDay = now.getDate();
  const dueExps = (state.expenses || []).filter(x => {
    const d = Number(x.dueDay);
    return d >= 1 && d <= 31 && d >= todayDay && (d - todayDay) <= 5;
  });
  if (dueExps.length > 0) {
    alerts.push(`<button type="button" data-main-nav="view-finance-hub" class="w-full text-left bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-amber-800 flex items-center justify-between">
      <span>${dueExps.length} despesa(s) fixa(s) vencendo nos próximos dias</span>
      <i data-lucide="chevron-right" class="w-4 h-4"></i>
    </button>`);
  }

  try {
    const allD = (await docsTx('readonly', s => s.getAll())) || [];
    const expD = allD.filter(r => !r.del && (r.expired || (r.val && docDaysTo(r.val) <= 30)));
    if (expD.length > 0) {
      alerts.push(`<button type="button" data-main-nav="view-docs-hub" class="w-full text-left bg-rose-50 border border-rose-200 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-rose-700 flex items-center justify-between">
        <span>${expD.length} documento(s) vencido(s) ou perto de vencer</span>
        <i data-lucide="chevron-right" class="w-4 h-4"></i>
      </button>`);
    }
  } catch (e) {}
  document.getElementById('dash-alerts').innerHTML = alerts.join('');

  // Recent Activity Feed across modules
  const feed = [];
  state.records.slice(-4).reverse().forEach((r) => {
    const c = state.companies.find(x => x.id === r.companyId);
    feed.push({
      date: (r.start || '').slice(0, 10),
      icon: 'clock',
      title: `${c ? c.name : 'Ponto'} · ${r.dayType === 'off' ? 'Folga' : r.dayType === 'absence' ? 'Falta' : (r.end ? formatHours(calculateRecordMetrics(r, c).netMin) : 'Em andamento')}`,
      sub: r.start ? new Date(r.start).toLocaleDateString('pt-BR') : '--',
      isMoney: false
    });
  });
  (fin.transactions || []).slice(-3).reverse().forEach((t) => {
    const c = t.currency || baseCurr;
    feed.push({
      date: t.date || '',
      icon: 'wallet',
      title: t.desc || 'Lançamento',
      sub: `${t.type === 'income' ? '+' : t.type === 'transfer' ? '⇄ ' : '-'}${formatCurrency(t.amount, c)}`,
      isMoney: true
    });
  });
  state.payments.slice(-2).reverse().forEach((p) => {
    const c = state.companies.find(x => x.id === p.companyId);
    feed.push({
      date: p.date || '',
      icon: 'banknote',
      title: `Pagamento · ${c ? c.name : 'Empresa'}`,
      sub: formatCurrency(p.amount, c ? c.currency : baseCurr),
      isMoney: true
    });
  });
  feed.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  document.getElementById('dash-recent-list').innerHTML = feed.slice(0, 6).length === 0
    ? '<p class="p-4 text-center text-xs text-slate-400">Nenhuma atividade recente.</p>'
    : feed.slice(0, 6).map(f => `
        <div class="px-4 py-3 flex items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-2.5 min-w-0">
            <i data-lucide="${f.icon}" class="w-4 h-4 text-indigo-600 shrink-0"></i>
            <span class="font-semibold text-slate-800 truncate">${esc(f.title)}</span>
          </div>
          <span class="text-slate-500 font-semibold tabular-nums shrink-0 ${f.isMoney ? 'money-val' : ''}">${esc(f.sub)}</span>
        </div>
      `).join('');

  lucide.createIcons();
}
