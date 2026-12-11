// Meu Hub - Módulo Minhas Finanças

      let finViewDate = new Date();
      let activeFinTab = 'resumo';
      let finCategoryChartInstance = null;
      let finInvestmentChartInstance = null;

      function openFinanceHub() {
        showMainView('view-finance-hub');
        updateGreetings();
        renderFinanceHub();
      }

      function closeFinanceHubToPonto() {
        showMainView('view-home');
        renderHome();
      }

      function switchFinanceTab(tab) {
        activeFinTab = tab;
        document.querySelectorAll('.fin-tab-btn').forEach(btn => {
          const isTarget = btn.dataset.finTab === tab;
          btn.classList.toggle('tab-active', isTarget);
          btn.classList.toggle('text-slate-600', !isTarget);
        });
        ['resumo', 'categorias', 'investimentos', 'metas', 'calendario'].forEach(t => {
          document.getElementById(`fin-tab-${t}`).classList.toggle('hidden', t !== tab);
        });
        if (tab === 'categorias') renderFinCategories();
        if (tab === 'investimentos') renderFinInvestments();
        if (tab === 'metas') renderFinGoals();
        if (tab === 'calendario') renderFinCalendar();
      }

      function renderFinanceHub() {
        const fin = state.finance || { accounts: [], transactions: [], goals: [], fxRates: [] };
        const baseCurr = normalizeCurrencyCode(fin.baseCurrency || (state.companies[0] ? state.companies[0].currency : 'JPY'));
        document.getElementById('fin-month-label').textContent = finViewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

        const y = finViewDate.getFullYear();
        const m = String(finViewDate.getMonth() + 1).padStart(2, '0');
        const ymPrefix = `${y}-${m}`;

        const incomeByCurr = {};
        const expenseByCurr = {};
        const srcMode = document.getElementById('fin-ponto-source').value;
        if (srcMode === 'received') {
          state.payments.filter(p => p.date && p.date.startsWith(ymPrefix)).forEach(p => {
            const c = state.companies.find(x => x.id === p.companyId);
            const cur = normalizeCurrencyCode(c ? c.currency : baseCurr);
            incomeByCurr[cur] = (incomeByCurr[cur] || 0) + (Number(p.amount) || 0);
          });
        } else {
          state.companies.forEach(comp => {
            const cur = normalizeCurrencyCode(comp.currency || baseCurr);
            const allRecs = getCompanyRecordsForPeriod(comp.id, finViewDate);
            const hasAbs = allRecs.some(r => r.dayType === 'absence');
            const recs = allRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
            let compGross = 0;
            recs.forEach(r => { compGross += calculateRecordMetrics(r, comp).gross; });
            compGross += getMonthlyBonuses(comp, recs.length, hasAbs);
            incomeByCurr[cur] = (incomeByCurr[cur] || 0) + compGross;
          });
        }

        const monthTxs = (fin.transactions || []).filter(t => t.date && t.date.startsWith(ymPrefix)).sort((a, b) => b.date.localeCompare(a.date));
        monthTxs.forEach(t => {
          const cur = normalizeCurrencyCode(t.currency || baseCurr);
          if (t.type === 'income') {
            if (!t.linkedPaymentId) incomeByCurr[cur] = (incomeByCurr[cur] || 0) + (Number(t.amount) || 0);
          } else if (t.type === 'expense') {
            expenseByCurr[cur] = (expenseByCurr[cur] || 0) + (Number(t.amount) || 0);
          }
        });
        (state.expenses || []).forEach(x => {
          const cur = normalizeCurrencyCode(x.currency || baseCurr);
          expenseByCurr[cur] = (expenseByCurr[cur] || 0) + (Number(x.amount) || 0);
        });

        const balanceByCurr = {};
        new Set([...Object.keys(incomeByCurr), ...Object.keys(expenseByCurr)]).forEach(cur => {
          balanceByCurr[cur] = (incomeByCurr[cur] || 0) - (expenseByCurr[cur] || 0);
        });

        document.getElementById('fin-stat-income').textContent = formatMultiCurrency(incomeByCurr, baseCurr);
        document.getElementById('fin-stat-expense').textContent = formatMultiCurrency(expenseByCurr, baseCurr);
        const balEl = document.getElementById('fin-stat-balance');
        balEl.textContent = formatMultiCurrency(balanceByCurr, baseCurr);
        const baseBal = balanceByCurr[baseCurr] || 0;
        balEl.className = `money-val text-base font-extrabold mt-0.5 tabular-nums truncate ${baseBal >= 0 ? 'text-emerald-600' : 'text-rose-600'}`;

        const incBase = convertCurrencyMap(incomeByCurr, baseCurr, fin.fxRates || []);
        const expBase = convertCurrencyMap(expenseByCurr, baseCurr, fin.fxRates || []);
        const expPct = (incBase.ok && expBase.ok && incBase.total > 0)
          ? Math.round((expBase.total / incBase.total) * 100)
          : ((incomeByCurr[baseCurr] || 0) > 0 ? Math.round(((expenseByCurr[baseCurr] || 0) / incomeByCurr[baseCurr]) * 100) : 0);
        document.getElementById('fin-stat-expense-pct').textContent = `${expPct}%`;

        const investedByCurr = {};
        (fin.investments || []).forEach(inv => {
          const cur = normalizeCurrencyCode(inv.currency || baseCurr);
          investedByCurr[cur] = (investedByCurr[cur] || 0) + (Number(inv.amount) || 0);
        });
        const invFx = convertCurrencyMap(investedByCurr, baseCurr, fin.fxRates || []);
        document.getElementById('fin-stat-invested').textContent = (Object.keys(investedByCurr).length > 1 && invFx.ok)
          ? formatCurrency(invFx.total, baseCurr)
          : formatMultiCurrency(investedByCurr, baseCurr);

        // Accounts
        document.getElementById('fin-accounts-grid').innerHTML = (fin.accounts || []).map(acc => {
          const accCurr = normalizeCurrencyCode(acc.currency || baseCurr);
          let accBal = Number(acc.balance) || 0;
          (fin.transactions || []).forEach(t => {
            if (t.accountId === acc.id) accBal += t.type === 'income' ? (Number(t.amount) || 0) : -(Number(t.amount) || 0);
            if (t.type === 'transfer' && t.toAccountId === acc.id) accBal += (t.toAmount !== undefined && t.toAmount !== null ? Number(t.toAmount) : Number(t.amount)) || 0;
          });
          return `<div class="bg-white border border-slate-200 rounded-xl p-2.5 flex items-start justify-between gap-1">
            <button type="button" data-edit-account="${esc(acc.id)}" class="text-left min-w-0 flex-1">
              <p class="text-[11px] text-slate-500 truncate">${esc(acc.name)} · <span class="font-bold">${esc(accCurr)}</span></p>
              <p class="text-xs font-bold text-slate-900 mt-0.5 tabular-nums money-val">${formatCurrency(accBal, accCurr)}</p>
            </button>
            <button type="button" data-del-account="${esc(acc.id)}" title="Excluir conta" aria-label="Excluir conta" class="p-1 text-slate-400 hover:text-rose-600 rounded-lg shrink-0">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>`;
        }).join('');

        // Transactions
        document.getElementById('fin-tx-count').textContent = `${monthTxs.length} itens`;
        document.getElementById('fin-transactions-list').innerHTML = monthTxs.length === 0
          ? '<p class="text-center py-6 text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">Nenhum lançamento neste mês.</p>'
          : monthTxs.map(t => {
              const isInc = t.type === 'income';
              const isTr = t.type === 'transfer';
              const tCurr = normalizeCurrencyCode(t.currency || baseCurr);
              return `<div class="bg-white border border-slate-200 rounded-2xl p-3 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <p class="font-bold text-slate-900 text-xs truncate">${esc(t.desc)}</p>
                  <p class="text-[11px] text-slate-500">${new Date(t.date + 'T12:00:00').toLocaleDateString('pt-BR')} · ${isTr ? 'Transferência' : esc(t.category)} · ${esc(tCurr)}</p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <span class="font-bold text-xs tabular-nums money-val ${isTr ? 'text-indigo-600' : (isInc ? 'text-emerald-600' : 'text-rose-600')}">${isTr ? '⇄ ' : (isInc ? '+' : '-')}${formatCurrency(t.amount, tCurr)}</span>
                  <button type="button" data-del-tx="${esc(t.id)}" class="p-1.5 text-slate-400 hover:text-rose-600"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
              </div>`;
            }).join('');

        if (activeFinTab === 'categorias') renderFinCategories();
        if (activeFinTab === 'investimentos') renderFinInvestments();
        if (activeFinTab === 'metas') renderFinGoals();
        if (activeFinTab === 'calendario') renderFinCalendar();
        lucide.createIcons();
      }

      function renderFinCategories() {
        const fin = state.finance || { transactions: [] };
        const mainCurrency = state.companies[0] ? state.companies[0].currency : '¥';
        const ymPrefix = `${finViewDate.getFullYear()}-${String(finViewDate.getMonth() + 1).padStart(2, '0')}`;
        const catTotals = {};
        (fin.transactions || []).filter(t => t.type === 'expense' && t.date.startsWith(ymPrefix)).forEach(t => {
          catTotals[t.category] = (catTotals[t.category] || 0) + (Number(t.amount) || 0);
        });
        (state.expenses || []).forEach(x => {
          catTotals[x.category] = (catTotals[x.category] || 0) + (Number(x.amount) || 0);
        });
        let varTotal = 0;
        (fin.transactions || []).filter(t => t.type === 'expense' && t.date.startsWith(ymPrefix)).forEach(t => { varTotal += Number(t.amount) || 0; });
        const fixTotal = (state.expenses || []).reduce((acc, x) => acc + (Number(x.amount) || 0), 0);
        document.getElementById('fin-expenses-split-cards').innerHTML = `
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-2.5"><p class="text-[10px] text-slate-500">Fixos</p><p class="text-xs font-bold text-slate-900 mt-0.5 tabular-nums">${formatCurrency(fixTotal, mainCurrency)}</p></div>
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-2.5"><p class="text-[10px] text-slate-500">Variáveis</p><p class="text-xs font-bold text-rose-600 mt-0.5 tabular-nums">${formatCurrency(varTotal, mainCurrency)}</p></div>
          <div class="bg-rose-50 border border-rose-200 rounded-xl p-2.5"><p class="text-[10px] text-rose-700">Total Gastos</p><p class="text-xs font-bold text-rose-700 mt-0.5 tabular-nums">${formatCurrency(fixTotal + varTotal, mainCurrency)}</p></div>
        `;

        const labels = Object.keys(catTotals);
        const values = Object.values(catTotals);
        const colors = ['#4f46e5', '#f59e0b', '#10b981', '#e11d48', '#8b5cf6', '#64748b'];

        const ctx = document.getElementById('fin-category-chart').getContext('2d');
        if (finCategoryChartInstance) finCategoryChartInstance.destroy();
        finCategoryChartInstance = new Chart(ctx, {
          type: 'doughnut',
          data: { labels: labels.length ? labels : ['Sem despesas'], datasets: [{ data: values.length ? values : [1], backgroundColor: labels.length ? colors : ['#e2e8f0'] }] },
          options: { responsive: true, maintainAspectRatio: false }
        });

        const budgets = (fin.budgets) || {};
        document.getElementById('fin-category-breakdown').innerHTML = labels.map((l, i) => {
          const spent = values[i];
          const lim = Number(budgets[l]) || 0;
          const pct = lim > 0 ? Math.min(100, Math.round((spent / lim) * 100)) : 0;
          const barCls = lim > 0 ? (spent > lim ? 'bg-rose-500' : (pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500')) : '';
          return `<div class="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 space-y-1.5 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-slate-800">${esc(l)}</span>
              <span class="font-bold text-slate-900 tabular-nums">${formatCurrency(spent, mainCurrency)}${lim > 0 ? ` <span class="text-slate-400 font-normal">/ ${formatCurrency(lim, mainCurrency)}</span>` : ''}</span>
            </div>
            ${lim > 0 ? `<div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full ${barCls} rounded-full" style="width:${pct}%"></div></div>` : ''}
          </div>`;
        }).join('');

        // 6-month history chart
        const hCanvas = document.getElementById('fin-history-chart');
        if (hCanvas) {
          const hLabels = [], hInc = [], hExp = [];
          for (let offset = 5; offset >= 0; offset--) {
            const dt = new Date(finViewDate.getFullYear(), finViewDate.getMonth() - offset, 1);
            const ymStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
            hLabels.push(dt.toLocaleDateString('pt-BR', { month: 'short' }));
            let mInc = 0, mExp = fixTotal;
            state.payments.filter(p => p.date && p.date.startsWith(ymStr)).forEach(p => { mInc += Number(p.amount) || 0; });
            (fin.transactions || []).filter(t => t.date && t.date.startsWith(ymStr)).forEach(t => {
              if (t.type === 'income' && !t.linkedPaymentId) mInc += Number(t.amount) || 0;
              else if (t.type === 'expense') mExp += Number(t.amount) || 0;
            });
            hInc.push(Math.round(mInc));
            hExp.push(Math.round(mExp));
          }
          if (window._finHistoryChart) window._finHistoryChart.destroy();
          window._finHistoryChart = new Chart(hCanvas.getContext('2d'), {
            type: 'bar',
            data: {
              labels: hLabels,
              datasets: [
                { label: 'Entradas', data: hInc, backgroundColor: '#10b981', borderRadius: 4 },
                { label: 'Saídas', data: hExp, backgroundColor: '#f43f5e', borderRadius: 4 }
              ]
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
          });
        }
      }

      function renderFinInvestments() {
        const fin = state.finance || { investments: [], fxRates: [] };
        const invs = fin.investments || [];
        const baseCurr = normalizeCurrencyCode(fin.baseCurrency || (state.companies[0] ? state.companies[0].currency : 'JPY'));
        const invByCurr = {};
        const retByCurr = {};
        const typeMap = {};
        invs.forEach(inv => {
          const cur = normalizeCurrencyCode(inv.currency || baseCurr);
          const amt = Number(inv.amount) || 0;
          const rate = Number(inv.rate) || 0;
          invByCurr[cur] = (invByCurr[cur] || 0) + amt;
          retByCurr[cur] = (retByCurr[cur] || 0) + amt * (rate / 100);
          const label = `${inv.type} (${cur})`;
          typeMap[label] = (typeMap[label] || 0) + amt;
        });
        const invFx = convertCurrencyMap(invByCurr, baseCurr, fin.fxRates || []);
        const retFx = convertCurrencyMap(retByCurr, baseCurr, fin.fxRates || []);
        const invText = (Object.keys(invByCurr).length > 1 && invFx.ok) ? formatCurrency(invFx.total, baseCurr) : formatMultiCurrency(invByCurr, baseCurr);
        const retYrText = (Object.keys(retByCurr).length > 1 && retFx.ok) ? formatCurrency(retFx.total, baseCurr) : formatMultiCurrency(retByCurr, baseCurr);
        const retMoMap = {};
        Object.entries(retByCurr).forEach(([k, v]) => { retMoMap[k] = v / 12; });
        const retMoText = (Object.keys(retMoMap).length > 1 && retFx.ok) ? formatCurrency(retFx.total / 12, baseCurr) : formatMultiCurrency(retMoMap, baseCurr);

        document.getElementById('fin-inv-summary-cards').innerHTML = `
          <div class="bg-indigo-50 border border-indigo-200 rounded-xl p-2.5"><p class="text-[10px] text-indigo-700">Investido</p><p class="text-xs font-extrabold text-indigo-700 mt-0.5 tabular-nums money-val truncate">${invText}</p></div>
          <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5"><p class="text-[10px] text-emerald-700">Rend. / mês</p><p class="text-xs font-extrabold text-emerald-700 mt-0.5 tabular-nums money-val truncate">+${retMoText}</p></div>
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-2.5"><p class="text-[10px] text-slate-500">Rend. / ano</p><p class="text-xs font-extrabold text-slate-900 mt-0.5 tabular-nums money-val truncate">+${retYrText}</p></div>
        `;

        const labels = Object.keys(typeMap);
        const values = Object.values(typeMap);
        const colors = ['#4f46e5', '#10b981', '#f59e0b', '#e11d48', '#64748b'];
        const ctx = document.getElementById('fin-investment-chart').getContext('2d');
        if (finInvestmentChartInstance) finInvestmentChartInstance.destroy();
        finInvestmentChartInstance = new Chart(ctx, {
          type: 'doughnut',
          data: { labels: labels.length ? labels : ['Sem ativos'], datasets: [{ data: values.length ? values : [1], backgroundColor: labels.length ? colors : ['#e2e8f0'] }] },
          options: { responsive: true, maintainAspectRatio: false }
        });

        document.getElementById('fin-investments-list').innerHTML = invs.length === 0
          ? '<p class="text-center py-6 text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">Nenhum investimento cadastrado.</p>'
          : invs.map(inv => {
              const cur = normalizeCurrencyCode(inv.currency || baseCurr);
              return `<div class="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <p class="font-bold text-slate-900 text-sm truncate">${esc(inv.name)}</p>
                  <p class="text-[11px] text-slate-500">${esc(inv.type)} · ${inv.rate}% ao ano · ${esc(cur)}</p>
                  <button type="button" data-add-inv-deposit="${esc(inv.id)}" class="text-[11px] font-semibold text-indigo-600 hover:underline mt-1">+ Aportar ${cur === 'JPY' ? '10.000' : '100'}</button>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <span class="font-bold text-slate-900 text-sm tabular-nums money-val">${formatCurrency(inv.amount, cur)}</span>
                  <button type="button" data-del-inv="${esc(inv.id)}" class="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                </div>
              </div>`;
            }).join('');
        // Patrimônio Líquido, Outros Ativos e Dívidas
        const nw = computeNetWorthSummary(fin, baseCurr, new Date());
        const multiNw = Object.keys(nw.netWorthByCurr).filter(k => Math.abs(nw.netWorthByCurr[k]) > 0.0001).length > 1;
        document.getElementById('fin-net-worth-total').textContent = (multiNw && nw.netWorthFx.ok)
          ? formatCurrency(nw.netWorthFx.total, baseCurr)
          : formatMultiCurrency(nw.netWorthByCurr, baseCurr);
        document.getElementById('fin-net-worth-badge').textContent = multiNw
          ? (nw.netWorthFx.ok ? `Consolidado em ${baseCurr}${nw.netWorthFx.hasStaleRates ? ' · ⚠ cotação >30d' : ''}` : 'Moedas separadas')
          : baseCurr;
        document.getElementById('fin-net-worth-breakdown').innerHTML = `
          <div>Contas: <strong class="money-val">${formatMultiCurrency(nw.accountsByCurr, baseCurr)}</strong></div>
          <div>Invest.: <strong class="money-val">${formatMultiCurrency(nw.investmentsByCurr, baseCurr)}</strong></div>
          <div>Outros ativos: <strong class="money-val">${formatMultiCurrency(nw.otherAssetsByCurr, baseCurr)}</strong></div>
          <div class="text-rose-600">Dívidas + Parc.: <strong class="money-val">-${formatMultiCurrency((() => {
            const d = {};
            new Set([...Object.keys(nw.debtsByCurr), ...Object.keys(nw.installmentsByCurr)]).forEach(c => { d[c] = (nw.debtsByCurr[c] || 0) + (nw.installmentsByCurr[c] || 0); });
            return d;
          })(), baseCurr)}</strong></div>
        `;

        const otherAssets = fin.otherAssets || [];
        document.getElementById('fin-other-assets-list').innerHTML = otherAssets.length === 0
          ? '<p class="text-[11px] text-slate-400">Nenhum outro ativo cadastrado.</p>'
          : otherAssets.map(o => `
              <div class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                <span><strong>${esc(o.name)}</strong> · ${esc(normalizeCurrencyCode(o.currency || baseCurr))}</span>
                <div class="flex items-center gap-2">
                  <span class="font-bold text-slate-800 tabular-nums money-val">${formatCurrency(o.value, o.currency || baseCurr)}</span>
                  <button type="button" data-del-oa="${esc(o.id)}" class="text-rose-500 p-0.5"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
              </div>
            `).join('');

        const debts = fin.debts || [];
        document.getElementById('fin-debts-list').innerHTML = debts.length === 0
          ? '<p class="text-[11px] text-slate-400">Nenhuma dívida cadastrada.</p>'
          : debts.map(d => `
              <div class="bg-rose-50/60 border border-rose-200 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                <div>
                  <p class="font-bold text-slate-900">${esc(d.name)} · ${esc(normalizeCurrencyCode(d.currency || baseCurr))}</p>
                  <p class="text-[10px] text-slate-500">${d.installmentAmount ? `Parcela: ${formatCurrency(d.installmentAmount, d.currency || baseCurr)}` : ''}${d.dueDay ? ` · Venc. dia ${d.dueDay}` : ''}</p>
                </div>
                <div class="flex items-center gap-2">
                  <span class="font-bold text-rose-700 tabular-nums money-val">${formatCurrency(d.remainingAmount, d.currency || baseCurr)}</span>
                  <button type="button" data-del-debt="${esc(d.id)}" class="text-rose-500 p-0.5"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
              </div>
            `).join('');

        lucide.createIcons();
      }

      document.getElementById('btn-open-add-investment').addEventListener('click', () => {
        const baseCurr = normalizeCurrencyCode((state.finance && state.finance.baseCurrency) || (state.companies[0] ? state.companies[0].currency : 'JPY'));
        document.getElementById('inv-name').value = '';
        document.getElementById('inv-currency').value = baseCurr;
        document.getElementById('inv-amount').value = '';
        document.getElementById('inv-rate').value = '6';
        document.getElementById('modal-investment').classList.remove('hidden');
      });

      document.getElementById('form-investment').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!state.finance) state.finance = getDefaultState().finance;
        if (!Array.isArray(state.finance.investments)) state.finance.investments = [];
        state.finance.investments.push({
          id: `inv_${Date.now()}`,
          name: document.getElementById('inv-name').value.trim(),
          type: document.getElementById('inv-type').value,
          currency: normalizeCurrencyCode(document.getElementById('inv-currency').value),
          rate: Number(document.getElementById('inv-rate').value) || 0,
          amount: Number(document.getElementById('inv-amount').value) || 0
        });
        saveState();
        closeModal('modal-investment');
        renderFinInvestments();
        renderFinanceHub();
        showToast('Investimento adicionado!', 'success');
      });

      document.addEventListener('click', (e) => {
        const delInv = e.target.closest('[data-del-inv]');
        if (delInv) {
          state.finance.investments = (state.finance.investments || []).filter(x => x.id !== delInv.dataset.delInv);
          saveState(); renderFinInvestments(); renderFinanceHub(); return;
        }
        const depInv = e.target.closest('[data-add-inv-deposit]');
        if (depInv) {
          const inv = (state.finance.investments || []).find(x => x.id === depInv.dataset.addInvDeposit);
          if (inv) {
            const cur = normalizeCurrencyCode(inv.currency || 'JPY');
            inv.amount = (Number(inv.amount) || 0) + (cur === 'JPY' ? 10000 : 100);
            saveState(); renderFinInvestments(); renderFinanceHub(); showToast('Aporte registrado!', 'success');
          }
        }
      });

      function renderFinGoals() {
        const goals = (state.finance && state.finance.goals) ? state.finance.goals : [];
        const baseCurr = normalizeCurrencyCode((state.finance && state.finance.baseCurrency) || (state.companies[0] ? state.companies[0].currency : 'JPY'));
        document.getElementById('fin-goals-list').innerHTML = goals.length === 0
          ? '<p class="text-center py-6 text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">Nenhuma meta cadastrada.</p>'
          : goals.map(g => {
              const gCurr = normalizeCurrencyCode(g.currency || baseCurr);
              const pct = Math.min(100, Math.round(((Number(g.saved) || 0) / Math.max(1, Number(g.target))) * 100));
              const deps = Array.isArray(g.deposits) ? [...g.deposits].sort((a, b) => (b.date || '').localeCompare(a.date || '')) : [];
              const depsHtml = deps.length === 0
                ? '<p class="text-[11px] text-slate-400">Nenhum depósito registrado ainda.</p>'
                : deps.map(d => `
                    <div class="flex items-center justify-between text-[11px] py-1 border-b border-slate-100 last:border-0">
                      <div class="min-w-0">
                        <span class="font-semibold text-slate-700">${d.date ? new Date(d.date + 'T12:00:00').toLocaleDateString('pt-BR') : '--'}</span>
                        ${d.note ? `<span class="text-slate-400"> · ${esc(d.note)}</span>` : ''}
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <span class="font-bold text-emerald-600 tabular-nums">+${formatCurrency(d.amount, gCurr)}</span>
                        <button type="button" data-del-goal-dep="${g.id}:${d.id}" class="text-slate-400 hover:text-rose-600 p-0.5" title="Remover depósito"><i data-lucide="x" class="w-3 h-3"></i></button>
                      </div>
                    </div>
                  `).join('');
              const planHtml = computeGoalPlanHtml(g, gCurr);
              return `<div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <p class="font-bold text-slate-900 text-sm truncate">${esc(g.name)}</p>
                  <div class="flex items-center gap-1 shrink-0">
                    <button type="button" data-edit-goal="${g.id}" title="Editar meta" class="text-slate-400 hover:text-indigo-600 p-1"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                    <button type="button" data-del-goal="${g.id}" title="Excluir meta" class="text-rose-500 p-1"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                  </div>
                </div>
                <div class="flex justify-between text-xs text-slate-500">
                  <span>${formatCurrency(g.saved, gCurr)} / ${formatCurrency(g.target, gCurr)}</span>
                  <span class="font-bold text-indigo-600">${pct}%</span>
                </div>
                <div class="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div class="h-full bg-indigo-600 rounded-full accent-bg" style="width:${pct}%"></div>
                </div>
                ${planHtml}
                <div class="flex items-center justify-between pt-1">
                  <button type="button" data-open-goal-deposit="${g.id}" class="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition">+ Guardar valor</button>
                  <span class="text-[11px] text-slate-400">${deps.length} lançamento(s)</span>
                </div>
                <div class="pt-2 border-t border-slate-100 space-y-0.5">${depsHtml}</div>
              </div>`;
            }).join('');
        lucide.createIcons();
      }

      document.getElementById('btn-nav-ponto').addEventListener('click', closeFinanceHubToPonto);
      document.getElementById('btn-nav-financas').addEventListener('click', openFinanceHub);
      document.getElementById('btn-fin-nav-ponto').addEventListener('click', closeFinanceHubToPonto);
      document.getElementById('btn-fin-nav-financas').addEventListener('click', openFinanceHub);
      document.getElementById('btn-fin-open-drawer').addEventListener('click', () => openDrawer());
      document.getElementById('drawer-go-financas').addEventListener('click', () => { closeDrawer(); openFinanceHub(); });

      document.querySelectorAll('.fin-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchFinanceTab(btn.dataset.finTab));
      });
      document.getElementById('btn-fin-prev-month').addEventListener('click', () => { finViewDate = new Date(finViewDate.getFullYear(), finViewDate.getMonth() - 1, 1); renderFinanceHub(); });
      document.getElementById('btn-fin-next-month').addEventListener('click', () => { finViewDate = new Date(finViewDate.getFullYear(), finViewDate.getMonth() + 1, 1); renderFinanceHub(); });
      document.getElementById('fin-ponto-source').addEventListener('change', renderFinanceHub);

      function ensureFinCategories() {
        if (!state.finance) state.finance = { accounts: [], transactions: [], investments: [], goals: [] };
        if (!state.finance.categories) {
          state.finance.categories = {
            expense: ['Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Lazer', 'Outros'],
            income: ['Salário / Hora', 'Bico / Extra', 'Venda', 'Reembolso', 'Outros']
          };
        }
        if (!Array.isArray(state.finance.categories.expense)) state.finance.categories.expense = ['Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Lazer', 'Outros'];
        if (!Array.isArray(state.finance.categories.income)) state.finance.categories.income = ['Salário / Hora', 'Bico / Extra', 'Venda', 'Reembolso', 'Outros'];
        if (!state.finance.budgets) state.finance.budgets = {};
        return state.finance.categories;
      }

      function populateTxCategoryOptions() {
        const cats = ensureFinCategories();
        const type = document.getElementById('tx-type').value;
        const isTr = type === 'transfer';
        document.getElementById('tx-cat-wrap').classList.toggle('hidden', isTr);
        document.getElementById('tx-inst-wrap').classList.toggle('hidden', isTr);
        document.getElementById('tx-to-account-wrap').classList.toggle('hidden', !isTr);
        document.getElementById('tx-account-label').textContent = isTr ? 'Conta origem' : 'Conta';
        if (!isTr) {
          const list = type === 'income' ? cats.income : cats.expense;
          const sel = document.getElementById('tx-category');
          const prev = sel.value;
          sel.innerHTML = list.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
          if (list.includes(prev)) sel.value = prev;
        }
      }

      document.getElementById('tx-type').addEventListener('change', populateTxCategoryOptions);
      document.getElementById('btn-tx-toggle-new-cat').addEventListener('click', () => {
        document.getElementById('tx-new-cat-box').classList.toggle('hidden');
        document.getElementById('tx-new-cat-input').focus();
      });
      document.getElementById('btn-tx-save-new-cat').addEventListener('click', () => {
        const inp = document.getElementById('tx-new-cat-input');
        const name = inp.value.trim();
        if (!name) return;
        const cats = ensureFinCategories();
        const type = document.getElementById('tx-type').value === 'income' ? 'income' : 'expense';
        if (!cats[type].includes(name)) cats[type].push(name);
        saveState();
        populateTxCategoryOptions();
        document.getElementById('tx-category').value = name;
        inp.value = '';
        document.getElementById('tx-new-cat-box').classList.add('hidden');
        document.getElementById('tx-currency').value = normalizeCurrencyCode((state.finance && state.finance.baseCurrency) || (state.companies[0] ? state.companies[0].currency : 'JPY'));
        showToast('Categoria adicionada!', 'success');
      });

      document.getElementById('btn-add-transaction-top').addEventListener('click', () => {
        document.getElementById('tx-date').value = new Date().toISOString().slice(0, 10);
        document.getElementById('tx-desc').value = '';
        document.getElementById('tx-amount').value = '';
        document.getElementById('tx-installments').value = '1';
        document.getElementById('tx-new-cat-box').classList.add('hidden');
        document.getElementById('tx-currency').value = normalizeCurrencyCode((state.finance && state.finance.baseCurrency) || (state.companies[0] ? state.companies[0].currency : 'JPY'));
        const accsHtml = ((state.finance && state.finance.accounts) || []).map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
        document.getElementById('tx-account').innerHTML = accsHtml;
        document.getElementById('tx-to-account').innerHTML = accsHtml;
        populateTxCategoryOptions();
        document.getElementById('modal-transaction').classList.remove('hidden');
      });

      document.getElementById('form-transaction').addEventListener('submit', (e) => {
        e.preventDefault();
        ensureFinCategories();
        const type = document.getElementById('tx-type').value;
        const accId = document.getElementById('tx-account').value;
        const toAccId = document.getElementById('tx-to-account').value;
        const fromAcc = (state.finance.accounts || []).find(a => a.id === accId);
        const toAcc = (state.finance.accounts || []).find(a => a.id === toAccId);
        if (type === 'transfer' && accId === toAccId) {
          showToast('Escolha contas diferentes para transferir.', 'error');
          return;
        }
        const fromCurr = normalizeCurrencyCode(fromAcc ? fromAcc.currency : document.getElementById('tx-currency').value);
        const toCurr = normalizeCurrencyCode(toAcc ? toAcc.currency : fromCurr);
        const isCrossCurr = type === 'transfer' && fromAcc && toAcc && fromCurr !== toCurr;
        const totalAmt = Number(document.getElementById('tx-amount').value) || 0;
        let toAmt = totalAmt;
        if (isCrossCurr) {
          toAmt = Number(document.getElementById('tx-to-amount').value);
          if (!(toAmt > 0)) {
            showToast(`Informe o valor creditado em ${toCurr} na conta destino.`, 'error');
            return;
          }
        }
        const nInst = type === 'transfer' ? 1 : Math.max(1, Number(document.getElementById('tx-installments').value) || 1);
        const baseDate = new Date(document.getElementById('tx-date').value + 'T12:00:00');
        const perInst = totalAmt / nInst;
        const descBase = document.getElementById('tx-desc').value.trim();

        for (let i = 0; i < nInst; i++) {
          const dt = new Date(baseDate.getFullYear(), baseDate.getMonth() + i, baseDate.getDate());
          state.finance.transactions.push({
            id: `tx_${Date.now()}_${i}`,
            type,
            date: dt.toISOString().slice(0, 10),
            desc: nInst > 1 ? `${descBase} (${i + 1}/${nInst})` : descBase,
            amount: Number(perInst.toFixed(2)),
            toAmount: isCrossCurr ? Number(toAmt.toFixed(2)) : undefined,
            toCurrency: isCrossCurr ? toCurr : undefined,
            category: type === 'transfer' ? 'Transferência' : document.getElementById('tx-category').value,
            currency: type === 'transfer' ? fromCurr : normalizeCurrencyCode(document.getElementById('tx-currency').value),
            accountId: accId,
            toAccountId: type === 'transfer' ? toAccId : ''
          });
        }
        saveState();
        closeModal('modal-transaction');
        renderFinanceHub();
        showToast('Lançamento salvo!', 'success');
      });

      document.getElementById('btn-add-account').addEventListener('click', () => {
        document.getElementById('acc-id').value = '';
        document.getElementById('acc-name').value = '';
        document.getElementById('acc-balance').value = '0';
        document.getElementById('acc-currency').value = normalizeCurrencyCode((state.finance && state.finance.baseCurrency) || (state.companies[0] ? state.companies[0].currency : 'JPY'));
        document.getElementById('modal-account').classList.remove('hidden');
      });
      document.getElementById('form-account').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!state.finance) state.finance = { accounts: [], transactions: [], goals: [], investments: [] };
        const id = document.getElementById('acc-id').value;
        const payload = { id: id || `acc_${Date.now()}`, name: document.getElementById('acc-name').value.trim(), currency: normalizeCurrencyCode(document.getElementById('acc-currency').value), balance: Number(document.getElementById('acc-balance').value) || 0 };
        if (id) {
          const idx = (state.finance.accounts || []).findIndex(a => a.id === id);
          if (idx !== -1) state.finance.accounts[idx] = payload;
        } else {
          state.finance.accounts.push(payload);
        }
        saveState();
        closeModal('modal-account');
        renderFinanceHub();
        showToast('Conta salva!', 'success');
      });

      function computeGoalPlanStats(target, saved, targetDate, frequency) {
        const remaining = Math.max(0, (Number(target) || 0) - (Number(saved) || 0));
        if (remaining <= 0) return { done: true, remaining: 0, daysLeft: 0, perPeriod: 0, unit: '' };
        if (!targetDate) return null;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const end = new Date(targetDate + 'T00:00:00');
        const daysLeft = Math.max(1, Math.ceil((end - today) / 86400000));
        const freq = frequency || 'monthly';
        let periods = daysLeft;
        let unit = 'dia';
        if (freq === 'weekly') { periods = Math.max(1, daysLeft / 7); unit = 'semana'; }
        else if (freq === 'monthly') { periods = Math.max(1, daysLeft / 30.4375); unit = 'mês'; }
        return { done: false, remaining, daysLeft, perPeriod: remaining / periods, unit, expired: end < today };
      }

      function computeGoalPlanHtml(g, curr) {
        const st = computeGoalPlanStats(g.target, g.saved, g.targetDate, g.frequency);
        if (!st) return '';
        if (st.done) {
          return `<div class="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">Meta alcançada!</div>`;
        }
        const dateFmt = new Date(g.targetDate + 'T12:00:00').toLocaleDateString('pt-BR');
        return `<div class="text-[11px] bg-indigo-50/80 border border-indigo-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
          <span class="text-indigo-900">Até <strong>${dateFmt}</strong> (${st.daysLeft}d)</span>
          <span class="font-extrabold text-indigo-700 tabular-nums">${formatCurrency(Math.ceil(st.perPeriod), curr)} / ${st.unit}</span>
        </div>`;
      }

      function updateGoalModalPreview() {
        const curr = normalizeCurrencyCode(document.getElementById('goal-currency').value || (state.finance && state.finance.baseCurrency) || 'JPY');
        const st = computeGoalPlanStats(
          document.getElementById('goal-target').value,
          document.getElementById('goal-saved').value,
          document.getElementById('goal-target-date').value,
          document.getElementById('goal-frequency').value
        );
        const box = document.getElementById('goal-plan-preview');
        if (!st) { box.classList.add('hidden'); return; }
        box.classList.remove('hidden');
        if (st.done) {
          box.textContent = 'Você já atingiu o valor alvo desta meta!';
        } else {
          box.textContent = `Faltam ${formatCurrency(st.remaining, curr)} em ${st.daysLeft} dias → Guardar ${formatCurrency(Math.ceil(st.perPeriod), curr)} por ${st.unit}.`;
        }
      }

      ['goal-target', 'goal-saved', 'goal-target-date', 'goal-frequency'].forEach(id => {
        document.getElementById(id).addEventListener('input', updateGoalModalPreview);
        document.getElementById(id).addEventListener('change', updateGoalModalPreview);
      });

      document.getElementById('btn-open-add-goal').addEventListener('click', () => {
        document.getElementById('modal-goal-title').textContent = 'Nova Meta Financeira';
        document.getElementById('goal-id').value = '';
        document.getElementById('goal-name').value = '';
        document.getElementById('goal-target').value = '';
        document.getElementById('goal-saved').value = '0';
        document.getElementById('goal-target-date').value = '';
        document.getElementById('goal-frequency').value = 'monthly';
        document.getElementById('goal-currency').value = normalizeCurrencyCode((state.finance && state.finance.baseCurrency) || (state.companies[0] ? state.companies[0].currency : 'JPY'));
        updateGoalModalPreview();
        document.getElementById('modal-goal').classList.remove('hidden');
      });
      document.getElementById('form-goal-deposit').addEventListener('submit', (e) => {
        e.preventDefault();
        const gId = document.getElementById('goal-dep-id').value;
        const amt = Number(document.getElementById('goal-dep-amount').value) || 0;
        const dt = document.getElementById('goal-dep-date').value;
        const note = document.getElementById('goal-dep-note').value.trim();
        const g = (state.finance.goals || []).find(x => x.id === gId);
        if (!g || amt <= 0) return;
        if (!Array.isArray(g.deposits)) g.deposits = [];
        g.deposits.push({ id: `gd_${Date.now()}`, date: dt, amount: amt, note });
        g.saved = (Number(g.saved) || 0) + amt;
        saveState();
        closeModal('modal-goal-deposit');
        renderFinGoals();
        renderFinanceHub();
        showToast('Valor guardado na meta!', 'success');
      });

      document.getElementById('form-goal').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!state.finance) state.finance = { accounts: [], transactions: [], goals: [] };
        const gid = document.getElementById('goal-id').value;
        const initSaved = Number(document.getElementById('goal-saved').value) || 0;
        const targetVal = Number(document.getElementById('goal-target').value) || 1;
        const targetDate = document.getElementById('goal-target-date').value;
        const frequency = document.getElementById('goal-frequency').value || 'monthly';
        const gName = document.getElementById('goal-name').value.trim();

        if (gid) {
          const g = (state.finance.goals || []).find(x => x.id === gid);
          if (g) {
            g.name = gName;
            g.target = targetVal;
            g.saved = initSaved;
            g.targetDate = targetDate;
            g.frequency = frequency;
            g.currency = normalizeCurrencyCode(document.getElementById('goal-currency').value);
          }
          showToast('Meta atualizada!', 'success');
        } else {
          const todayStr = new Date().toISOString().slice(0, 10);
          state.finance.goals.push({
            id: `g_${Date.now()}`,
            name: gName,
            target: targetVal,
            saved: initSaved,
            currency: normalizeCurrencyCode(document.getElementById('goal-currency').value),
            targetDate,
            frequency,
            deposits: initSaved > 0 ? [{ id: `gd_${Date.now()}`, date: todayStr, amount: initSaved, note: 'Valor inicial' }] : []
          });
          showToast('Meta criada!', 'success');
        }
        saveState();
        closeModal('modal-goal');
        renderFinGoals();
      });

      function renderFinCategoriesModal() {
        const cats = ensureFinCategories();
        const budgets = state.finance.budgets || {};
        document.getElementById('fin-cfg-exp-list').innerHTML = cats.expense.map(c => `
          <div class="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <span class="font-semibold text-slate-800 flex-1 truncate">${esc(c)}</span>
            <input type="number" min="0" step="any" data-cat-budget="${esc(c)}" value="${budgets[c] || ''}" placeholder="Teto (opcional)" class="w-28 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px]" />
            ${cats.expense.length > 1 ? `<button type="button" data-del-fin-cat="expense:${esc(c)}" class="text-rose-500 hover:text-rose-700 font-bold px-1">×</button>` : ''}
          </div>
        `).join('');
        document.getElementById('fin-cfg-inc-list').innerHTML = cats.income.map(c => `
          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
            ${esc(c)}
            ${cats.income.length > 1 ? `<button type="button" data-del-fin-cat="income:${esc(c)}" class="text-emerald-700 font-bold ml-1">×</button>` : ''}
          </span>
        `).join('');

        document.querySelectorAll('[data-cat-budget]').forEach(inp => {
          inp.addEventListener('change', () => {
            const val = Number(inp.value);
            if (val > 0) state.finance.budgets[inp.dataset.catBudget] = val;
            else delete state.finance.budgets[inp.dataset.catBudget];
            saveState();
            renderFinCategories();
          });
        });
        document.querySelectorAll('[data-del-fin-cat]').forEach(btn => {
          btn.addEventListener('click', () => {
            const [kind, ...rest] = btn.dataset.delFinCat.split(':');
            const name = rest.join(':');
            cats[kind] = cats[kind].filter(x => x !== name);
            saveState();
            renderFinCategoriesModal();
            renderFinCategories();
          });
        });
      }

      document.getElementById('btn-manage-fin-cats').addEventListener('click', () => {
        renderFinCategoriesModal();
        document.getElementById('modal-fin-categories').classList.remove('hidden');
        lucide.createIcons();
      });
      document.getElementById('btn-fin-add-exp-cat').addEventListener('click', () => {
        const inp = document.getElementById('fin-new-exp-cat');
        const name = inp.value.trim();
        if (!name) return;
        const cats = ensureFinCategories();
        if (!cats.expense.includes(name)) cats.expense.push(name);
        inp.value = '';
        saveState(); renderFinCategoriesModal(); renderFinCategories();
      });
      document.getElementById('btn-fin-add-inc-cat').addEventListener('click', () => {
        const inp = document.getElementById('fin-new-inc-cat');
        const name = inp.value.trim();
        if (!name) return;
        const cats = ensureFinCategories();
        if (!cats.income.includes(name)) cats.income.push(name);
        inp.value = '';
        saveState(); renderFinCategoriesModal();
      });

      document.getElementById('fin-goals-list').addEventListener('click', (e) => {
        const editBtn = e.target.closest('[data-edit-goal]');
        if (editBtn) {
          const g = (state.finance.goals || []).find(x => x.id === editBtn.dataset.editGoal);
          if (g) {
            document.getElementById('modal-goal-title').textContent = 'Editar Meta Financeira';
            document.getElementById('goal-id').value = g.id;
            document.getElementById('goal-name').value = g.name || '';
            document.getElementById('goal-target').value = g.target || '';
            document.getElementById('goal-saved').value = g.saved || 0;
            document.getElementById('goal-target-date').value = g.targetDate || '';
            document.getElementById('goal-frequency').value = g.frequency || 'monthly';
            document.getElementById('goal-currency').value = normalizeCurrencyCode(g.currency || 'JPY');
            updateGoalModalPreview();
            document.getElementById('modal-goal').classList.remove('hidden');
          }
        }
      });

      document.addEventListener('click', (e) => {
        const editAcc = e.target.closest('[data-edit-account]');
        if (editAcc) {
          const acc = (state.finance.accounts || []).find(a => a.id === editAcc.dataset.editAccount);
          if (acc) {
            document.getElementById('acc-id').value = acc.id;
            document.getElementById('acc-name').value = acc.name;
            document.getElementById('acc-balance').value = acc.balance;
            document.getElementById('acc-currency').value = normalizeCurrencyCode(acc.currency || 'JPY');
            document.getElementById('modal-account').classList.remove('hidden');
          }
          return;
        }
        const delAcc = e.target.closest('[data-del-account]');
        if (delAcc) {
          const id = delAcc.dataset.delAccount;
          openConfirm('Excluir conta', 'Deseja remover esta conta/carteira?', () => {
            state.finance.accounts = (state.finance.accounts || []).filter(a => a.id !== id);
            saveState();
            renderFinanceHub();
            showToast('Conta removida.');
          });
          return;
        }
        const delTx = e.target.closest('[data-del-tx]');
        if (delTx) {
          state.finance.transactions = state.finance.transactions.filter(t => t.id !== delTx.dataset.delTx);
          saveState(); renderFinanceHub(); return;
        }
        const delGoal = e.target.closest('[data-del-goal]');
        if (delGoal) {
          state.finance.goals = state.finance.goals.filter(g => g.id !== delGoal.dataset.delGoal);
          saveState(); renderFinGoals(); return;
        }
        const openDep = e.target.closest('[data-open-goal-deposit]');
        if (openDep) {
          const g = (state.finance.goals || []).find(x => x.id === openDep.dataset.openGoalDeposit);
          if (g) {
            document.getElementById('goal-dep-id').value = g.id;
            document.getElementById('goal-dep-title').textContent = `Guardar: ${g.name}`;
            document.getElementById('goal-dep-amount').value = '';
            document.getElementById('goal-dep-date').value = new Date().toISOString().slice(0, 10);
            document.getElementById('goal-dep-note').value = '';
            document.getElementById('modal-goal-deposit').classList.remove('hidden');
          }
          return;
        }
        const delDep = e.target.closest('[data-del-goal-dep]');
        if (delDep) {
          const [gId, dId] = delDep.dataset.delGoalDep.split(':');
          const g = (state.finance.goals || []).find(x => x.id === gId);
          if (g && Array.isArray(g.deposits)) {
            const target = g.deposits.find(d => d.id === dId);
            if (target) {
              g.deposits = g.deposits.filter(d => d.id !== dId);
              g.saved = Math.max(0, (Number(g.saved) || 0) - (Number(target.amount) || 0));
              saveState();
              renderFinGoals();
              renderFinanceHub();
              showToast('Depósito removido.');
            }
          }
        }
      });

      // ==================== MOEDAS & COTAÇÕES MANUAIS ====================
      function renderFxRatesModal() {
        if (!state.finance) state.finance = getDefaultState().finance;
        const baseCurr = normalizeCurrencyCode(state.finance.baseCurrency || 'JPY');
        document.getElementById('fx-base-currency').value = baseCurr;
        const rates = Array.isArray(state.finance.fxRates) ? state.finance.fxRates : [];
        document.getElementById('fx-rates-list').innerHTML = rates.length === 0
          ? '<p class="text-slate-400 text-center py-2">Nenhuma cotação cadastrada. Valores de moedas diferentes são exibidos separados.</p>'
          : rates.map(r => `
              <div class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                <div>
                  <p class="font-bold text-slate-800">1 ${esc(r.from)} = ${Number(r.rate).toLocaleString('pt-BR', { maximumFractionDigits: 6 })} ${esc(r.to)}</p>
                  <p class="text-[10px] text-slate-500">${r.date ? new Date(r.date + 'T12:00:00').toLocaleDateString('pt-BR') : '--'} · ${esc(r.source || 'Manual')}${isFxRateStale(r.date) ? ' <span class="text-amber-600 font-bold">⚠ +30d</span>' : ''}</p>
                </div>
                <button type="button" data-del-fx="${esc(r.id)}" class="p-1 text-rose-500 hover:text-rose-700"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
              </div>
            `).join('');
        lucide.createIcons();
      }

      document.getElementById('btn-open-fx-rates').addEventListener('click', () => {
        document.getElementById('fx-date').value = new Date().toISOString().slice(0, 10);
        document.getElementById('fx-from').value = 'BRL';
        document.getElementById('fx-to').value = normalizeCurrencyCode((state.finance && state.finance.baseCurrency) || 'JPY');
        renderFxRatesModal();
        document.getElementById('modal-fx-rates').classList.remove('hidden');
      });

      document.getElementById('fx-base-currency').addEventListener('change', (e) => {
        if (!state.finance) state.finance = getDefaultState().finance;
        state.finance.baseCurrency = normalizeCurrencyCode(e.target.value);
        saveState();
        renderFinanceHub();
        if (typeof renderDashboard === 'function') renderDashboard();
        showToast(`Moeda-base definida para ${state.finance.baseCurrency}`, 'success');
      });

      document.getElementById('form-fx-rate').addEventListener('submit', (e) => {
        e.preventDefault();
        const from = normalizeCurrencyCode(document.getElementById('fx-from').value);
        const to = normalizeCurrencyCode(document.getElementById('fx-to').value);
        const rate = Number(document.getElementById('fx-rate-val').value);
        if (from === to) { showToast('Escolha moedas diferentes.', 'error'); return; }
        if (!(rate > 0)) { showToast('Informe uma taxa maior que zero.', 'error'); return; }
        if (!state.finance) state.finance = getDefaultState().finance;
        if (!Array.isArray(state.finance.fxRates)) state.finance.fxRates = [];
        // Preserva histórico de cotações; a função findFxRate seleciona a mais recente por data
        state.finance.fxRates.push({
          id: `fx_${Date.now()}`,
          from,
          to,
          rate,
          date: document.getElementById('fx-date').value,
          source: document.getElementById('fx-source').value.trim()
        });
        document.getElementById('fx-rate-val').value = '';
        saveState();
        renderFxRatesModal();
        renderFinanceHub();
        if (typeof renderDashboard === 'function') renderDashboard();
        showToast('Cotação registrada!', 'success');
      });

      document.getElementById('fx-rates-list').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-del-fx]');
        if (!btn) return;
        state.finance.fxRates = (state.finance.fxRates || []).filter(r => r.id !== btn.dataset.delFx);
        saveState();
        renderFxRatesModal();
        renderFinanceHub();
        if (typeof renderDashboard === 'function') renderDashboard();
      });

      // ==================== TRANSFERÊNCIA MULTI-MOEDA ====================
      function updateTransferCurrencyUI() {
        const type = document.getElementById('tx-type').value;
        const wrap = document.getElementById('tx-to-amount-wrap');
        if (!wrap) return;
        if (type !== 'transfer') { wrap.classList.add('hidden'); return; }
        const accs = (state.finance && state.finance.accounts) || [];
        const fromAcc = accs.find(a => a.id === document.getElementById('tx-account').value);
        const toAcc = accs.find(a => a.id === document.getElementById('tx-to-account').value);
        const fromCurr = normalizeCurrencyCode(fromAcc ? fromAcc.currency : 'JPY');
        const toCurr = normalizeCurrencyCode(toAcc ? toAcc.currency : fromCurr);
        document.getElementById('tx-currency').value = fromCurr;
        if (fromAcc && toAcc && fromCurr !== toCurr) {
          wrap.classList.remove('hidden');
          document.getElementById('tx-to-amount-label').textContent = `Valor creditado em ${toCurr} (${toAcc.name}) *`;
          const amt = Number(document.getElementById('tx-amount').value) || 0;
          const fx = findFxRate(fromCurr, toCurr, (state.finance && state.finance.fxRates) || []);
          if (amt > 0 && fx && !document.getElementById('tx-to-amount').value) {
            document.getElementById('tx-to-amount').value = (amt * fx.rate).toFixed(toCurr === 'JPY' ? 0 : 2);
          }
        } else {
          wrap.classList.add('hidden');
        }
      }
      ['tx-type', 'tx-account', 'tx-to-account', 'tx-amount'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.addEventListener('change', updateTransferCurrencyUI); el.addEventListener('input', updateTransferCurrencyUI); }
      });

      // ==================== OUTROS ATIVOS E DÍVIDAS ====================
      document.getElementById('form-other-asset').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!state.finance) state.finance = getDefaultState().finance;
        if (!Array.isArray(state.finance.otherAssets)) state.finance.otherAssets = [];
        state.finance.otherAssets.push({
          id: `oa_${Date.now()}`,
          name: document.getElementById('oa-name').value.trim(),
          currency: normalizeCurrencyCode(document.getElementById('oa-currency').value),
          value: Number(document.getElementById('oa-value').value) || 0
        });
        document.getElementById('oa-name').value = '';
        document.getElementById('oa-value').value = '';
        saveState();
        renderFinInvestments();
        if (typeof renderDashboard === 'function') renderDashboard();
        showToast('Ativo adicionado!', 'success');
      });

      document.getElementById('form-debt').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!state.finance) state.finance = getDefaultState().finance;
        if (!Array.isArray(state.finance.debts)) state.finance.debts = [];
        const dueRaw = Number(document.getElementById('debt-due-day').value);
        state.finance.debts.push({
          id: `debt_${Date.now()}`,
          name: document.getElementById('debt-name').value.trim(),
          currency: normalizeCurrencyCode(document.getElementById('debt-currency').value),
          remainingAmount: Number(document.getElementById('debt-remaining').value) || 0,
          installmentAmount: Number(document.getElementById('debt-installment').value) || 0,
          dueDay: dueRaw >= 1 && dueRaw <= 31 ? dueRaw : null
        });
        document.getElementById('debt-name').value = '';
        document.getElementById('debt-remaining').value = '';
        document.getElementById('debt-installment').value = '';
        document.getElementById('debt-due-day').value = '';
        saveState();
        renderFinInvestments();
        if (typeof renderDashboard === 'function') renderDashboard();
        showToast('Dívida registrada!', 'success');
      });

      document.addEventListener('click', (e) => {
        const delOa = e.target.closest('[data-del-oa]');
        if (delOa) {
          state.finance.otherAssets = (state.finance.otherAssets || []).filter(x => x.id !== delOa.dataset.delOa);
          saveState(); renderFinInvestments(); if (typeof renderDashboard === 'function') renderDashboard(); return;
        }
        const delDebt = e.target.closest('[data-del-debt]');
        if (delDebt) {
          state.finance.debts = (state.finance.debts || []).filter(x => x.id !== delDebt.dataset.delDebt);
          saveState(); renderFinInvestments(); if (typeof renderDashboard === 'function') renderDashboard();
        }
      });

      // ==================== CALENDÁRIO FINANCEIRO ====================
      async function renderFinCalendar() {
        const y = finViewDate.getFullYear();
        const m = finViewDate.getMonth();
        const ym = `${y}-${String(m + 1).padStart(2, '0')}`;
        const daysInMonth = new Date(y, m + 1, 0).getDate();
        const firstDow = new Date(y, m, 1).getDay();
        const fin = state.finance || {};
        const baseCurr = normalizeCurrencyCode(fin.baseCurrency || 'JPY');
        const badge = document.getElementById('fin-cal-month-badge');
        if (badge) badge.textContent = finViewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

        const eventsByDay = {};
        const addEv = (day, kind, label, amountText = '') => {
          const d = Math.min(daysInMonth, Math.max(1, Number(day) || 1));
          if (!eventsByDay[d]) eventsByDay[d] = [];
          eventsByDay[d].push({ kind, label, amountText });
        };

        // 1. Recebimentos previstos (Ponto) no fechamento de cada empresa
        state.companies.forEach(comp => {
          const closeDay = comp.closingDay === 'last' ? daysInMonth : Math.min(daysInMonth, Number(comp.closingDay) || daysInMonth);
          const allRecs = getCompanyRecordsForPeriod(comp.id, finViewDate);
          const hasAbs = allRecs.some(r => r.dayType === 'absence');
          const recs = allRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
          let est = 0;
          recs.forEach(r => { est += calculateRecordMetrics(r, comp).gross; });
          est += getMonthlyBonuses(comp, recs.length, hasAbs);
          if (est > 0) addEv(closeDay, 'expected', `Previsto Ponto: ${comp.name}`, formatCurrency(est, comp.currency || baseCurr));
        });

        // 2. Pagamentos recebidos
        state.payments.filter(p => p.date && p.date.startsWith(ym)).forEach(p => {
          const c = state.companies.find(x => x.id === p.companyId);
          addEv(Number(p.date.slice(8, 10)), 'received', `Recebido: ${c ? c.name : 'Empresa'}`, formatCurrency(p.amount, c ? c.currency : baseCurr));
        });

        // 3. Contas fixas e vencimentos
        (state.expenses || []).forEach(x => {
          addEv(x.dueDay || 1, 'fixed', `Conta fixa: ${x.name}`, formatCurrency(x.amount, x.currency || baseCurr));
        });

        // 4. Parcelas de dívidas
        (fin.debts || []).filter(d => (Number(d.remainingAmount) || 0) > 0).forEach(d => {
          const val = d.installmentAmount > 0 ? d.installmentAmount : d.remainingAmount;
          addEv(d.dueDay || 1, 'debt', `Dívida: ${d.name}`, formatCurrency(val, d.currency || baseCurr));
        });

        // 5. Lançamentos & parcelamentos do mês
        (fin.transactions || []).filter(t => t.date && t.date.startsWith(ym) && t.type !== 'transfer').forEach(t => {
          if (t.linkedPaymentId) return;
          addEv(Number(t.date.slice(8, 10)), t.type === 'income' ? 'received' : 'expense', t.desc, formatCurrency(t.amount, t.currency || baseCurr));
        });

        // 6. Documentos vencendo no mês
        try {
          const allDocs = await docsTx('readonly', s => s.getAll()) || [];
          allDocs.filter(d => !d.del && d.val && d.val.startsWith(ym)).forEach(d => {
            addEv(Number(d.val.slice(8, 10)), 'doc', `Doc. vence: ${docNameOf(d)}`, '');
          });
        } catch (e) {}

        const headers = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(h => `<div class="font-bold text-slate-400 py-1">${h}</div>`).join('');
        let cells = '';
        for (let i = 0; i < firstDow; i++) cells += '<div></div>';
        for (let d = 1; d <= daysInMonth; d++) {
          const evs = eventsByDay[d] || [];
          const hasRec = evs.some(x => x.kind === 'received');
          const hasExp = evs.some(x => x.kind === 'expected');
          const hasDue = evs.some(x => x.kind === 'fixed' || x.kind === 'debt' || x.kind === 'expense');
          const hasDoc = evs.some(x => x.kind === 'doc');
          const dots = [
            hasExp ? '<span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>' : '',
            hasRec ? '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>' : '',
            hasDue ? '<span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>' : '',
            hasDoc ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>' : ''
          ].join('');
          cells += `<div class="rounded-xl border ${evs.length ? 'border-slate-300 bg-white' : 'border-slate-100 bg-slate-50/60'} p-1 min-h-[40px] flex flex-col items-center justify-between">
            <span class="font-semibold text-slate-700">${d}</span>
            <div class="flex gap-0.5">${dots}</div>
          </div>`;
        }
        document.getElementById('fin-calendar-grid').innerHTML = headers + cells;

        const daysSorted = Object.keys(eventsByDay).map(Number).sort((a, b) => a - b);
        const badgeCls = {
          expected: 'bg-indigo-100 text-indigo-700',
          received: 'bg-emerald-100 text-emerald-700',
          fixed: 'bg-amber-100 text-amber-800',
          debt: 'bg-rose-100 text-rose-700',
          expense: 'bg-rose-50 text-rose-600',
          doc: 'bg-amber-100 text-amber-800'
        };
        document.getElementById('fin-calendar-events').innerHTML = daysSorted.length === 0
          ? '<p class="text-slate-400 text-center py-3">Nenhum evento financeiro neste mês.</p>'
          : daysSorted.map(d => eventsByDay[d].map(ev => `
              <div class="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="px-1.5 py-0.5 rounded font-bold shrink-0 ${badgeCls[ev.kind] || 'bg-slate-100 text-slate-700'}">Dia ${String(d).padStart(2, '0')}</span>
                  <span class="truncate text-slate-800 font-medium">${esc(ev.label)}</span>
                </div>
                ${ev.amountText ? `<span class="font-bold tabular-nums money-val shrink-0">${esc(ev.amountText)}</span>` : ''}
              </div>
            `).join('')).join('');
      }
