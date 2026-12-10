// Meu Hub - UI & Domain Controllers
(function () {

      // Clean personal state on first launch (no fake data)

      // Optional demo dataset for testing

      let activeCompanyId = null;
      let activeCompanyTab = 'ponto';
      let selectedShift = 'day';
      let viewDate = new Date();
      let genViewDate = new Date();
      let tempCompanyImage = '';
      let companyDailyChartInstance = null;
      let generalChartInstance = null;
      let indivAnnualChartInstance = null;
      let indivReportMode = 'monthly';
      let genReportMode = 'monthly';
      let confirmCallback = null;





      function showToast(msg, type = 'info') {
        const container = document.getElementById('toast-container');
        const el = document.createElement('div');
        const colors = type === 'error' ? 'bg-rose-600 text-white' : type === 'success' ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white';
        el.className = `${colors} px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold text-center transition-opacity duration-300`;
        el.textContent = msg;
        container.appendChild(el);
        setTimeout(() => {
          el.style.opacity = '0';
          setTimeout(() => el.remove(), 300);
        }, 2600);
      }

      const ALL_MAIN_VIEWS = ['view-dashboard', 'view-home', 'view-company', 'view-general-report', 'view-finance-hub', 'view-docs-hub'];
      function showMainView(targetId) {
        ALL_MAIN_VIEWS.forEach(id => {
          const el = document.getElementById(id);
          if (!el) return;
          if (id === targetId) {
            el.classList.remove('hidden');
            el.classList.add('flex');
          } else {
            el.classList.add('hidden');
            el.classList.remove('flex');
          }
        });
        window.scrollTo(0, 0);
      }

      function openConfirm(title, message, onConfirm) {
        document.getElementById('confirm-title').textContent = title;
        document.getElementById('confirm-message').textContent = message;
        confirmCallback = onConfirm;
        document.getElementById('modal-confirm').classList.remove('hidden');
      }

      function closeModal(id) {
        document.getElementById(id).classList.add('hidden');
      }

      // Formatting & Calculations











      // ==================== RENDER HOME ====================
      function updateGreetings() {
        const hour = new Date().getHours();
        const greetBase = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
        const text = state.userName ? `${greetBase}, ${state.userName}` : greetBase;
        ['dash-greeting', 'home-greeting', 'fin-greeting', 'docs-greeting'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.textContent = text;
        });
      }


      function renderHome() {
        updateGreetings();
        document.getElementById('home-company-count').textContent = `${state.companies.length} ${state.companies.length === 1 ? 'empresa' : 'empresas'}`;

        const list = document.getElementById('company-cards-list');
        list.innerHTML = '';

        if (state.companies.length === 0) {
          list.innerHTML = `<div class="text-center py-10 px-4 bg-white rounded-2xl border border-slate-200 text-slate-500 text-sm">Nenhuma empresa cadastrada ainda. Clique em <strong>Adicionar nova empresa</strong> para começar.</div>`;
          lucide.createIcons();
          return;
        }

        const now = new Date();
        state.companies.forEach(comp => {
          const activeRec = state.records.find(r => r.companyId === comp.id && !r.end);
          const monthRecs = getCompanyRecordsForPeriod(comp.id, now);
          let totalMin = 0;
          let totalGross = 0;
          let completedCount = 0;
          let hasAbsence = false;
          monthRecs.forEach(r => {
            if (r.dayType === 'absence') { hasAbsence = true; return; }
            if (r.dayType === 'off') return;
            const calc = calculateRecordMetrics(r, comp);
            totalMin += calc.netMin;
            totalGross += calc.gross;
            if (r.end) completedCount++;
          });
          totalGross += getMonthlyBonuses(comp, completedCount, hasAbsence);

          const card = document.createElement('div');
          card.className = 'bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-3 relative';

          const avatarHtml = comp.image
            ? `<img src="${comp.image}" alt="${esc(comp.name)}" class="w-full h-full object-cover" />`
            : `<span class="text-xl font-extrabold">${comp.name.slice(0, 2).toUpperCase()}</span>`;

          card.innerHTML = `
            ${activeRec ? '<span class="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>Ativo</span>' : ''}
            <div class="flex flex-col items-center text-center pt-1">
              <div class="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center overflow-hidden border border-slate-200 mb-2.5 shadow-xs">
                ${avatarHtml}
              </div>
              <h3 class="font-bold text-slate-900 text-sm leading-tight line-clamp-1 w-full">${esc(comp.name)}</h3>
              <p class="text-[11px] text-slate-500 mt-1">${formatCurrency(comp.hourlyRate, comp.currency)}/h</p>
              <p class="text-xs font-bold text-indigo-600 mt-1 tabular-nums">${formatHours(totalMin)} · ${formatCurrency(totalGross, comp.currency)}</p>
            </div>
            <div class="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
              <button type="button" data-open-company="${comp.id}" title="Abrir Ponto" aria-label="Abrir Ponto" class="py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white transition flex items-center justify-center accent-bg">
                <i data-lucide="clock" class="w-4 h-4"></i>
              </button>
              <button type="button" data-config-company="${comp.id}" title="Configurar Empresa" aria-label="Configurar Empresa" class="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition flex items-center justify-center">
                <i data-lucide="settings-2" class="w-4 h-4"></i>
              </button>
            </div>
          `;
          list.appendChild(card);
        });

        lucide.createIcons();
        renderPayslipsList();
      }

      // ==================== RENDER COMPANY VIEW ====================
      function openCompanyView(companyId) {
        activeCompanyId = companyId;
        activeCompanyTab = 'ponto';
        viewDate = new Date();
        showMainView('view-company');
        switchCompanyTab('ponto');
        renderCompanyView();
      }

      function switchCompanyTab(tab) {
        activeCompanyTab = tab;
        document.querySelectorAll('.company-tab-btn').forEach(btn => {
          const isTarget = btn.dataset.companyTab === tab;
          btn.classList.toggle('tab-active', isTarget);
          btn.classList.toggle('text-slate-600', !isTarget);
        });
        ['ponto', 'relatorio', 'graficos', 'pagamentos'].forEach(t => {
          const sec = document.getElementById(`tab-${t}`);
          sec.classList.toggle('hidden', t !== tab);
        });
        if (tab === 'relatorio') renderIndividualReport();
        if (tab === 'graficos') renderCompanyChart();
        if (tab === 'pagamentos') renderPaymentsTab();
      }

      function renderCompanyView() {
        const comp = state.companies.find(c => c.id === activeCompanyId);
        if (!comp) return;

        document.getElementById('company-header-name').textContent = comp.name;
        document.getElementById('company-header-meta').textContent = `${formatCurrency(comp.hourlyRate, comp.currency)}/h · Extra ${comp.overtimePct}% · Noturno ${comp.nightPct}%`;

        const avatarEl = document.getElementById('company-header-avatar');
        avatarEl.innerHTML = comp.image
          ? `<img src="${comp.image}" alt="${esc(comp.name)}" class="w-full h-full object-cover" />`
          : `<span>${comp.name.slice(0, 2).toUpperCase()}</span>`;

        // Active punch check
        const activeRec = state.records.find(r => r.companyId === comp.id && !r.end);
        const statusBox = document.getElementById('punch-status-box');
        const punchBtn = document.getElementById('btn-punch-action');

        if (activeRec) {
          const start = new Date(activeRec.start);
          const diffMin = Math.max(0, Math.round((new Date() - start) / 60000));
          statusBox.innerHTML = `Entrada: <strong>${start.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${start.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</strong> · Trabalhado: <strong>${formatHours(diffMin)}</strong>`;
          punchBtn.className = 'flex-1 py-3 px-4 rounded-xl font-bold text-sm bg-rose-500 hover:bg-rose-400 active:scale-[0.98] transition text-white shadow-sm flex items-center justify-center gap-2';
          punchBtn.innerHTML = '<i data-lucide="stop-circle" class="w-4 h-4"></i><span>Registrar saída</span>';
        } else {
          statusBox.textContent = 'Nenhum ponto em andamento.';
          punchBtn.className = 'flex-1 py-3 px-4 rounded-xl font-bold text-sm bg-indigo-500 hover:bg-indigo-400 active:scale-[0.98] transition text-white shadow-sm flex items-center justify-center gap-2';
          punchBtn.innerHTML = '<i data-lucide="play-circle" class="w-4 h-4"></i><span>Registrar entrada</span>';
        }

        // Month label & stats
        document.getElementById('company-month-label').textContent = viewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
        const recs = getCompanyRecordsForPeriod(comp.id, viewDate);
        let totalMin = 0;
        let totalGross = 0;
        const uniqueDays = new Set();

        let completedCount = 0;
        let hasAbsence = false;
        let workedOnlyGross = 0;
        const recordedDates = new Set();
        recs.forEach(r => {
          recordedDates.add(r.start.slice(0, 10));
          if (r.dayType === 'absence') { hasAbsence = true; return; }
          if (r.dayType === 'off') return;
          const calc = calculateRecordMetrics(r, comp);
          totalMin += calc.netMin;
          totalGross += calc.gross;
          workedOnlyGross += calc.gross;
          if (r.end) {
            uniqueDays.add(r.start.slice(0, 10));
            completedCount++;
          }
        });
        totalGross += getMonthlyBonuses(comp, completedCount, hasAbsence);

        // Salary Projection until closing day
        const { end: periodEnd } = getPeriodRange(viewDate, comp.closingDay);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        let remainingWeekdays = 0;
        if (periodEnd >= today) {
          const cursor = new Date(today.getTime() + 86400000);
          while (cursor <= periodEnd) {
            const dow = cursor.getDay();
            const iso = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
            if (dow !== 0 && dow !== 6 && !recordedDates.has(iso)) remainingWeekdays++;
            cursor.setDate(cursor.getDate() + 1);
          }
        }
        const avgDayPay = uniqueDays.size > 0
          ? (workedOnlyGross / uniqueDays.size)
          : ((getNormalLimitMinutes(comp) / 60) * ((Number(comp.hourlyRate) || 0) + (Number(comp.bonusPerHour) || 0)));
        const projectedTotal = totalGross + (remainingWeekdays * avgDayPay) + (completedCount === 0 ? getMonthlyBonuses(comp, 1, hasAbsence) : 0);
        document.getElementById('company-projection-val').textContent = formatCurrency(projectedTotal, comp.currency);
        document.getElementById('company-projection-sub').textContent = remainingWeekdays > 0
          ? `Baseado na média atual (+${remainingWeekdays} dias úteis restantes)`
          : 'Período encerrado ou sem dias úteis restantes';

        document.getElementById('stat-month-hours').textContent = formatHours(totalMin);
        document.getElementById('stat-month-days').textContent = uniqueDays.size;
        document.getElementById('stat-month-gross').textContent = formatCurrency(totalGross, comp.currency);

        // Goal progress
        const goalBox = document.getElementById('company-goal-box');
        if (Number(comp.goalHours) > 0) {
          goalBox.classList.remove('hidden');
          const pct = Math.min(100, Math.round(((totalMin / 60) / Number(comp.goalHours)) * 100));
          document.getElementById('company-goal-text').textContent = `${formatHours(totalMin)} / ${comp.goalHours}h (${pct}%)`;
          document.getElementById('company-goal-bar').style.width = `${pct}%`;
        } else {
          goalBox.classList.add('hidden');
        }

        // Render Monthly Calendar Grid
        const calGrid = document.getElementById('company-calendar-grid');
        if (calGrid) {
          const y = viewDate.getFullYear();
          const m = viewDate.getMonth();
          const firstDow = new Date(y, m, 1).getDay();
          const daysInM = new Date(y, m + 1, 0).getDate();
          const cells = [];
          for (let i = 0; i < firstDow; i++) cells.push('<div></div>');
          for (let d = 1; d <= daysInM; d++) {
            const isoPrefix = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const dayRecs = recs.filter(r => r.start.startsWith(isoPrefix));
            const hasAbsenceDay = dayRecs.some(r => r.dayType === 'absence');
            const hasOffDay = dayRecs.some(r => r.dayType === 'off');
            const workedRecs = dayRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
            let hasOt = false;
            let hasNight = false;
            workedRecs.forEach(r => {
              if (r.shift === 'night') hasNight = true;
              if (calculateRecordMetrics(r, comp).overtimeMin > 0) hasOt = true;
            });
            let cls = 'text-slate-500 hover:bg-slate-100';
            if (hasAbsenceDay) cls = 'bg-rose-100 text-rose-700 font-bold border border-rose-300';
            else if (hasOffDay && workedRecs.length === 0) cls = 'bg-slate-200 text-slate-700 font-semibold border border-slate-300';
            else if (workedRecs.length > 0) {
              if (hasNight && hasOt) cls = 'bg-slate-800 text-amber-300 font-bold border-2 border-amber-400';
              else if (hasNight) cls = 'bg-slate-800 text-white font-bold border border-slate-900';
              else cls = hasOt ? 'bg-amber-100 text-amber-800 font-bold border border-amber-300' : 'bg-indigo-100 text-indigo-800 font-bold border border-indigo-200';
            }
            cells.push(`<button type="button" data-cal-day="${isoPrefix}" class="py-1.5 rounded-lg transition ${cls}">${d}</button>`);
          }
          calGrid.innerHTML = cells.join('');
        }

        // Records list
        document.getElementById('records-count-label').textContent = `${recs.length} ${recs.length === 1 ? 'registro' : 'registros'}`;
        const list = document.getElementById('company-records-list');
        list.innerHTML = '';

        if (recs.length === 0) {
          list.innerHTML = `<div class="text-center py-8 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-500">Nenhum registro neste período.</div>`;
        } else {
          recs.forEach(r => {
            const s = new Date(r.start);
            const e = r.end ? new Date(r.end) : null;
            const calc = calculateRecordMetrics(r, comp);
            const item = document.createElement('div');
            item.className = 'w-full bg-white border border-slate-200 hover:border-indigo-300 rounded-2xl p-3.5 transition flex items-center justify-between gap-2';
            const isOff = r.dayType === 'off';
            const isAbsence = r.dayType === 'absence';
            const badge = isAbsence
              ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">Falta</span>'
              : isOff
                ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 text-slate-700">Folga</span>'
                : `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${r.shift === 'night' ? 'bg-slate-800 text-white' : 'bg-amber-100 text-amber-800'}">${r.shift === 'night' ? 'Noite' : 'Dia'}</span>`;

            item.innerHTML = `
              <button type="button" data-edit-record="${r.id}" class="flex-1 text-left min-w-0">
                <div class="flex items-center gap-2">
                  <span class="font-bold text-slate-900 text-xs">${s.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</span>
                  ${badge}
                  ${!isOff && !isAbsence && !e ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700">em andamento</span>' : ''}
                </div>
                ${isOff || isAbsence
                  ? `<p class="text-xs text-slate-500 mt-1">${isAbsence ? 'Ausência registrada (desconta bônus de assiduidade)' : 'Dia de folga'}</p>`
                  : `<p class="text-xs text-slate-500 mt-1">${s.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} → ${e ? e.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '...'}${e && calc.totalBreakMin ? ` · Int. ${calc.totalBreakMin}m` : ''}</p>`}
                ${!isOff && !isAbsence && e && calc.overtimeMin > 0 ? `<p class="text-[11px] text-amber-600 font-medium mt-0.5">Comum ${formatHours(calc.normalMin)} · Extra ${formatHours(calc.overtimeMin)}</p>` : ''}
                ${r.note ? `<p class="text-[11px] text-slate-400 truncate mt-0.5">${esc(r.note)}</p>` : ''}
              </button>
              <div class="flex items-center gap-2 shrink-0">
                <div class="text-right">
                  <p class="font-bold text-slate-900 text-sm tabular-nums">${isOff || isAbsence ? '--' : (e ? formatHours(calc.netMin) : '--')}</p>
                  <p class="text-xs font-semibold text-indigo-600 tabular-nums">${isOff || isAbsence ? '--' : (e ? formatCurrency(calc.gross, comp.currency) : '--')}</p>
                </div>
                ${!isOff && !isAbsence ? (r.hasReportPhoto
                  ? `<button type="button" data-view-daily-photo="${r.id}" title="Ver foto do relatório diário" aria-label="Ver foto do relatório diário" class="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition"><i data-lucide="file-image" class="w-4 h-4"></i></button>`
                  : `<button type="button" data-attach-daily-photo="${r.id}" title="Anexar foto do relatório diário" aria-label="Anexar foto do relatório diário" class="p-2 rounded-xl bg-slate-100 hover:bg-indigo-100 text-slate-500 hover:text-indigo-700 transition"><i data-lucide="camera" class="w-4 h-4"></i></button>`) : ''}
                ${!isOff && !isAbsence && e ? `<button type="button" data-duplicate-record="${r.id}" title="Duplicar para o dia seguinte" aria-label="Duplicar para o dia seguinte" class="p-2 rounded-xl bg-slate-100 hover:bg-indigo-100 text-slate-600 hover:text-indigo-700 transition">
                  <i data-lucide="copy" class="w-4 h-4"></i>
                </button>` : ''}
              </div>
            `;
            list.appendChild(item);
          });
        }

        if (activeCompanyTab === 'relatorio') renderIndividualReport();
        if (activeCompanyTab === 'graficos') renderCompanyChart();
        if (activeCompanyTab === 'pagamentos') renderPaymentsTab();
        lucide.createIcons();
      }

      function renderReportAdditionals(nightMin, satMin, sunMin) {
        const box = document.getElementById('indiv-report-additionals');
        if (!box) return;
        const items = [];
        if (nightMin > 0) items.push({ label: 'Noturno', val: formatHours(nightMin), cls: 'bg-slate-800 text-white border-slate-700', lblCls: 'text-slate-300' });
        if (satMin > 0) items.push({ label: 'Sábado', val: formatHours(satMin), cls: 'bg-sky-50 text-sky-900 border-sky-200', lblCls: 'text-sky-700' });
        if (sunMin > 0) items.push({ label: 'Domingo', val: formatHours(sunMin), cls: 'bg-rose-50 text-rose-900 border-rose-200', lblCls: 'text-rose-700' });
        if (!items.length) {
          box.classList.add('hidden');
          box.innerHTML = '';
          return;
        }
        box.className = `grid grid-cols-${items.length} gap-2`;
        box.innerHTML = items.map(it => `
          <div class="border rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${it.cls}">
            <span class="text-[11px] font-semibold ${it.lblCls}">${it.label}</span>
            <span class="text-xs font-extrabold tabular-nums">${it.val}</span>
          </div>
        `).join('');
      }

      function renderIndividualReport() {
        const comp = state.companies.find(c => c.id === activeCompanyId);
        if (!comp) return;
        const isAnnual = indivReportMode === 'annual';
        document.getElementById('indiv-monthly-wrap').classList.toggle('hidden', isAnnual);
        document.getElementById('indiv-annual-wrap').classList.toggle('hidden', !isAnnual);

        if (isAnnual) {
          const year = viewDate.getFullYear();
          document.getElementById('indiv-report-period').textContent = `${esc(comp.name)} · Ano ${year}`;
          const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
          let yNet = 0, yOt = 0, yNight = 0, ySat = 0, ySun = 0, yBonus = 0, yGross = 0;
          const mHours = [], mGross = [], rows = [];

          for (let m = 0; m < 12; m++) {
            const mRecs = getCompanyRecordsForPeriod(comp.id, new Date(year, m, 1));
            const workedRecs = mRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
            const hasAbs = mRecs.some(r => r.dayType === 'absence');
            let mMin = 0, mOt = 0, mG = 0;
            const dSet = new Set();
            workedRecs.forEach(r => {
              const c = calculateRecordMetrics(r, comp);
              mMin += c.netMin; mOt += c.overtimeMin; yNight += c.nightMin; ySat += c.satMin; ySun += c.sunMin; mG += c.gross;
              dSet.add(r.start.slice(0, 10));
            });
            const mBon = getMonthlyBonuses(comp, workedRecs.length, hasAbs);
            mG += mBon;
            yNet += mMin; yOt += mOt; yBonus += mBon; yGross += mG;
            mHours.push(Number((mMin / 60).toFixed(1)));
            mGross.push(Math.round(mG));
            rows.push(`<tr>
              <td class="px-3 py-2 font-semibold">${monthNames[m]}</td>
              <td class="px-3 py-2">${dSet.size}</td>
              <td class="px-3 py-2 tabular-nums">${formatHours(mMin)}</td>
              <td class="px-3 py-2 text-right font-semibold text-indigo-600 tabular-nums">${formatCurrency(mG, comp.currency)}</td>
            </tr>`);
          }

          document.getElementById('indiv-report-breakdown').innerHTML = `
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3"><p class="text-[11px] text-slate-500">Horas no Ano</p><p class="font-bold text-slate-900 text-sm mt-0.5">${formatHours(yNet)}</p></div>
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3"><p class="text-[11px] text-slate-500">Extras no Ano</p><p class="font-bold text-amber-600 text-sm mt-0.5">${formatHours(yOt)}</p></div>
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3"><p class="text-[11px] text-slate-500">Bônus no Ano</p><p class="font-bold text-emerald-600 text-sm mt-0.5">${formatCurrency(yBonus, comp.currency)}</p></div>
            <div class="bg-indigo-50 border border-indigo-200 rounded-xl p-3"><p class="text-[11px] text-indigo-700">Total Anual</p><p class="font-bold text-indigo-700 text-sm mt-0.5">${formatCurrency(yGross, comp.currency)}</p></div>
          `;
          renderReportAdditionals(yNight, ySat, ySun);
          document.getElementById('indiv-annual-tbody').innerHTML = rows.join('');

          const ctx = document.getElementById('indiv-annual-chart').getContext('2d');
          if (indivAnnualChartInstance) indivAnnualChartInstance.destroy();
          indivAnnualChartInstance = new Chart(ctx, {
            type: 'bar',
            data: { labels: monthNames, datasets: [{ label: `Estimativa (${comp.currency})`, data: mGross, backgroundColor: '#4f46e5', borderRadius: 6 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
          });
          return;
        }

        const allPeriodRecs = getCompanyRecordsForPeriod(comp.id, viewDate);
        const hasAbsence = allPeriodRecs.some(r => r.dayType === 'absence');
        const recs = allPeriodRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
        document.getElementById('indiv-report-period').textContent = `${esc(comp.name)} · ${viewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}`;

        let netMin = 0, otMin = 0, nightMin = 0, satMin = 0, sunMin = 0, gross = 0;
        recs.forEach(r => {
          const c = calculateRecordMetrics(r, comp);
          netMin += c.netMin;
          otMin += c.overtimeMin;
          nightMin += c.nightMin;
          satMin += c.satMin;
          sunMin += c.sunMin;
          gross += c.gross;
        });
        const monthlyBonus = getMonthlyBonuses(comp, recs.length, hasAbsence);
        gross += monthlyBonus;

        document.getElementById('indiv-report-breakdown').innerHTML = `
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3"><p class="text-[11px] text-slate-500">Total Líquido</p><p class="font-bold text-slate-900 text-sm mt-0.5">${formatHours(netMin)}</p></div>
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3"><p class="text-[11px] text-slate-500">Horas Extras</p><p class="font-bold text-amber-600 text-sm mt-0.5">${formatHours(otMin)}</p></div>
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3"><p class="text-[11px] text-slate-500">Bônus / Ajudas</p><p class="font-bold text-emerald-600 text-sm mt-0.5">${formatCurrency(monthlyBonus, comp.currency)}</p></div>
          <div class="bg-indigo-50 border border-indigo-200 rounded-xl p-3"><p class="text-[11px] text-indigo-700">Estimativa Bruta</p><p class="font-bold text-indigo-700 text-sm mt-0.5">${formatCurrency(gross, comp.currency)}</p></div>
        `;
        renderReportAdditionals(nightMin, satMin, sunMin);

        // Render Calendar Format Report
        const calWrap = document.getElementById('indiv-report-calendar');
        const y = viewDate.getFullYear();
        const m = viewDate.getMonth();
        const firstDow = new Date(y, m, 1).getDay();
        const daysInM = new Date(y, m + 1, 0).getDate();
        const calCells = [];
        for (let i = 0; i < firstDow; i++) calCells.push('<div></div>');
        for (let d = 1; d <= daysInM; d++) {
          const isoPrefix = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const dayAll = allPeriodRecs.filter(r => r.start && r.start.startsWith(isoPrefix));
          const hasAbs = dayAll.some(r => r.dayType === 'absence');
          const hasOff = dayAll.some(r => r.dayType === 'off');
          const dayWorked = dayAll.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
          let dayNet = 0, dayOt = 0, dayNight = false;
          dayWorked.forEach(r => {
            const c = calculateRecordMetrics(r, comp);
            dayNet += c.netMin;
            dayOt += c.overtimeMin;
            if (r.shift === 'night') dayNight = true;
          });
          const hasNote = dayAll.some(r => r.note && r.note.trim());

          let cls = 'bg-slate-50/70 text-slate-400 border-slate-100';
          let subHtml = '<span class="text-[10px] opacity-40">—</span>';
          let dotCls = 'bg-indigo-500';

          if (hasAbs) {
            cls = 'bg-rose-50 text-rose-700 border-rose-200';
            subHtml = '<span class="text-[9px] font-bold">Falta</span>';
          } else if (hasOff && dayWorked.length === 0) {
            cls = 'bg-slate-200/80 text-slate-700 border-slate-300';
            subHtml = '<span class="text-[9px] font-semibold">Folga</span>';
          } else if (dayWorked.length > 0) {
            if (dayNight && dayOt > 0) {
              cls = 'bg-slate-800 text-amber-300 border-2 border-amber-400';
              dotCls = 'bg-amber-300';
            } else if (dayNight) {
              cls = 'bg-slate-800 text-white border-slate-900';
              dotCls = 'bg-sky-400';
            } else if (dayOt > 0) {
              cls = 'bg-amber-50 text-amber-900 border-amber-300';
              dotCls = 'bg-amber-600';
            } else {
              cls = 'bg-indigo-50 text-indigo-900 border-indigo-200';
              dotCls = 'bg-indigo-600';
            }
            subHtml = `<span class="text-[10px] font-extrabold tabular-nums leading-tight">${formatHours(dayNet)}</span>${dayOt > 0 ? `<span class="text-[9px] font-semibold opacity-85 tabular-nums leading-none">+${formatHours(dayOt)}</span>` : ''}`;
          }

          calCells.push(`
            <div class="rounded-xl border p-1.5 min-h-[54px] flex flex-col justify-between ${cls}">
              <div class="flex items-center justify-between w-full">
                <span class="text-[10px] font-bold tabular-nums">${d}</span>
                ${hasNote ? `<span title="Possui observação" class="w-1.5 h-1.5 rounded-full ${dotCls}"></span>` : ''}
              </div>
              <div class="flex flex-col items-center justify-center text-center mt-0.5">${subHtml}</div>
            </div>
          `);
        }
        calWrap.innerHTML = calCells.join('');

        // Render Notes List
        const notesBox = document.getElementById('indiv-report-notes');
        const notedRecs = allPeriodRecs
          .filter(r => r.note && r.note.trim())
          .sort((a, b) => (a.start || '').localeCompare(b.start || ''));
        if (!notedRecs.length) {
          notesBox.innerHTML = '<p class="text-slate-400">Nenhuma observação registrada neste período.</p>';
        } else {
          notesBox.innerHTML = notedRecs.map(r => {
            const dt = new Date(r.start);
            const dateStr = dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', weekday: 'short' });
            const tag = r.dayType === 'absence' ? 'Falta' : r.dayType === 'off' ? 'Folga' : (r.shift === 'night' ? 'Noite' : 'Dia');
            return `<div class="flex items-start gap-2 py-1.5 border-b border-slate-100 last:border-0">
              <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px] shrink-0">${esc(dateStr)} · ${tag}</span>
              <p class="text-slate-700 leading-snug">${esc(r.note)}</p>
            </div>`;
          }).join('');
        }
      }

      function renderCompanyChart() {
        const comp = state.companies.find(c => c.id === activeCompanyId);
        if (!comp) return;
        const recs = getCompanyRecordsForPeriod(comp.id, viewDate).filter(r => r.end);
        const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
        const labels = [];
        const dataHours = [];
        const bgColors = [];

        for (let d = 1; d <= daysInMonth; d++) {
          labels.push(String(d));
          const dt = new Date(viewDate.getFullYear(), viewDate.getMonth(), d);
          const isoPrefix = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          let dayMin = 0;
          recs.filter(r => r.start.startsWith(isoPrefix)).forEach(r => {
            dayMin += calculateRecordMetrics(r, comp).netMin;
          });
          dataHours.push(Number((dayMin / 60).toFixed(2)));
          const dow = dt.getDay();
          bgColors.push(dow === 0 || dow === 6 ? '#f59e0b' : '#4f46e5');
        }

        const ctx = document.getElementById('company-daily-chart').getContext('2d');
        if (companyDailyChartInstance) companyDailyChartInstance.destroy();
        companyDailyChartInstance = new Chart(ctx, {
          type: 'bar',
          data: {
            labels,
            datasets: [{ label: 'Horas trabalhadas', data: dataHours, backgroundColor: bgColors, borderRadius: 6 }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, title: { display: true, text: 'Horas' } } }
          }
        });
      }

      function renderPaymentsTab() {
        const comp = state.companies.find(c => c.id === activeCompanyId);
        if (!comp) return;
        const allPeriodRecs = getCompanyRecordsForPeriod(comp.id, viewDate);
        const hasAbsence = allPeriodRecs.some(r => r.dayType === 'absence');
        const recs = allPeriodRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
        let baseSum = 0, otSum = 0, nightSum = 0, wkndSum = 0, gross = 0;
        recs.forEach(r => {
          const c = calculateRecordMetrics(r, comp);
          baseSum += c.basePay || 0;
          otSum += c.otExtraPay || 0;
          nightSum += c.nightExtraPay || 0;
          wkndSum += c.weekendExtraPay || 0;
          gross += c.gross;
        });
        const bonusSum = getMonthlyBonuses(comp, recs.length, hasAbsence);
        gross += bonusSum;

        const pays = state.payments
          .filter(p => p.companyId === comp.id)
          .sort((a, b) => b.date.localeCompare(a.date));
        const totalPaid = pays.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
        const diff = totalPaid - gross;

        document.getElementById('payments-reconciliation').innerHTML = `
          <div class="flex items-center justify-between font-bold text-slate-700 pb-1.5 border-b border-slate-100">
            <span>Conferência da Estimativa</span>
            <span class="text-[11px] font-medium text-slate-400">${comp.stackRule === 'sum' ? 'Percentuais somados' : 'Maior percentual (sem sobrepor)'}</span>
          </div>
          <div class="flex justify-between"><span>Horas trabalhadas + bônus/h</span><span class="font-semibold tabular-nums">${formatCurrency(baseSum, comp.currency)}</span></div>
          <div class="flex justify-between"><span>Adicional hora extra</span><span class="font-semibold tabular-nums">${formatCurrency(otSum, comp.currency)}</span></div>
          <div class="flex justify-between"><span>Adicional noturno</span><span class="font-semibold tabular-nums">${formatCurrency(nightSum, comp.currency)}</span></div>
          <div class="flex justify-between"><span>Adicional sábado / domingo</span><span class="font-semibold tabular-nums">${formatCurrency(wkndSum, comp.currency)}</span></div>
          <div class="flex justify-between"><span>Bônus e ajudas mensais ${hasAbsence ? "(assiduidade zerada)" : ""}</span><span class="font-semibold text-emerald-600 tabular-nums">${formatCurrency(bonusSum, comp.currency)}</span></div>
          <div class="flex justify-between pt-1.5 border-t border-slate-100 font-bold text-indigo-700"><span>Estimativa Bruta Total</span><span class="tabular-nums">${formatCurrency(gross, comp.currency)}</span></div>
        `;

        document.getElementById('payments-summary-cards').innerHTML = `
          <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3"><p class="text-[11px] text-slate-500">Estimativa Mês</p><p class="font-bold text-slate-900 text-sm mt-0.5">${formatCurrency(gross, comp.currency)}</p></div>
          <div class="bg-emerald-50 border border-emerald-200 rounded-2xl p-3"><p class="text-[11px] text-emerald-700">Recebido</p><p class="font-bold text-emerald-700 text-sm mt-0.5">${formatCurrency(totalPaid, comp.currency)}</p></div>
          <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3"><p class="text-[11px] text-slate-500">Diferença</p><p class="font-bold ${diff >= 0 ? 'text-emerald-600' : 'text-amber-600'} text-sm mt-0.5">${formatCurrency(diff, comp.currency)}</p></div>
        `;

        const list = document.getElementById('payments-list');
        list.innerHTML = pays.length === 0
          ? '<div class="text-center py-8 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-500">Nenhum pagamento registrado para esta empresa.</div>'
          : pays.map(p => `
              <div class="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between">
                <div>
                  <p class="font-bold text-slate-900 text-sm">${formatCurrency(p.amount, comp.currency)}</p>
                  <p class="text-xs text-slate-500">${new Date(p.date + 'T12:00:00').toLocaleDateString('pt-BR')} ${p.note ? `· ${esc(p.note)}` : ''}</p>
                </div>
                <button type="button" data-delete-payment="${p.id}" class="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition">
                  <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
              </div>
            `).join('');
        lucide.createIcons();
      }

      // ==================== GENERAL REPORT VIEW ====================
      function openGeneralReportView() {
        showMainView('view-general-report');

        const filterSel = document.getElementById('gen-company-filter');
        const currentVal = filterSel.value || 'all';
        filterSel.innerHTML = '<option value="all">Todas as empresas</option>' +
          state.companies.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
        filterSel.value = state.companies.some(c => c.id === currentVal) ? currentVal : 'all';

        renderGeneralReport();
      }

      function renderGeneralReport() {
        const isAnnual = genReportMode === 'annual';
        const year = genViewDate.getFullYear();
        document.getElementById('gen-month-label').textContent = isAnnual
          ? `Ano ${year}`
          : genViewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
        const filterId = document.getElementById('gen-company-filter').value;
        const targetCompanies = filterId === 'all' ? state.companies : state.companies.filter(c => c.id === filterId);

        let grandMin = 0;
        let grandDays = 0;
        const labels = [];
        const hoursData = [];
        const rowsHtml = [];

        if (isAnnual) {
          const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
          for (let m = 0; m < 12; m++) {
            let mMin = 0, mDays = 0;
            targetCompanies.forEach(comp => {
              const recs = getCompanyRecordsForPeriod(comp.id, new Date(year, m, 1))
                .filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
              const dSet = new Set();
              recs.forEach(r => {
                mMin += calculateRecordMetrics(r, comp).netMin;
                dSet.add(r.start.slice(0, 10));
              });
              mDays += dSet.size;
            });
            grandMin += mMin; grandDays += mDays;
            labels.push(monthNames[m]);
            hoursData.push(Number((mMin / 60).toFixed(1)));
            rowsHtml.push(`<div class="p-3.5 flex items-center justify-between gap-3">
              <p class="font-bold text-slate-900 text-xs">${monthNames[m]} / ${year}</p>
              <p class="text-xs text-slate-500">${mDays} dias · <strong class="text-indigo-600">${formatHours(mMin)}</strong></p>
            </div>`);
          }
        } else {
        targetCompanies.forEach(comp => {
          const allRecs = getCompanyRecordsForPeriod(comp.id, genViewDate);
          const hasAbs = allRecs.some(r => r.dayType === 'absence');
          const recs = allRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
          let compMin = 0;
          let compGross = 0;
          const days = new Set();
          recs.forEach(r => {
            const calc = calculateRecordMetrics(r, comp);
            compMin += calc.netMin;
            compGross += calc.gross;
            days.add(r.start.slice(0, 10));
          });
          compGross += getMonthlyBonuses(comp, recs.length, hasAbs);
          grandMin += compMin;
          grandDays += days.size;
          labels.push(comp.name);
          hoursData.push(Number((compMin / 60).toFixed(2)));

          rowsHtml.push(`
            <div class="p-4 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="font-bold text-slate-900 text-sm truncate">${esc(comp.name)}</p>
                <p class="text-xs text-slate-500">${days.size} dias · ${recs.length} registros</p>
              </div>
              <div class="text-right shrink-0">
                <p class="font-bold text-slate-900 text-sm tabular-nums">${formatHours(compMin)}</p>
                <p class="text-xs font-semibold text-indigo-600 tabular-nums">${formatCurrency(compGross, comp.currency)}</p>
              </div>
            </div>
          `);
        });
        }

        document.getElementById('gen-totals-grid').innerHTML = `
          <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3"><p class="text-[11px] text-slate-500">Empresas</p><p class="text-lg font-extrabold text-slate-900 mt-0.5">${targetCompanies.length}</p></div>
          <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3"><p class="text-[11px] text-slate-500">Total Horas</p><p class="text-lg font-extrabold text-indigo-600 mt-0.5 tabular-nums">${formatHours(grandMin)}</p></div>
          <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3"><p class="text-[11px] text-slate-500">Dias Somados</p><p class="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">${grandDays}</p></div>
        `;

        document.getElementById('gen-company-breakdown-list').innerHTML = rowsHtml.length
          ? rowsHtml.join('')
          : '<p class="p-5 text-center text-xs text-slate-400">Nenhuma empresa encontrada.</p>';

        const paysList = state.payments
          .filter(p => filterId === 'all' || p.companyId === filterId)
          .sort((a, b) => b.date.localeCompare(a.date));
        document.getElementById('gen-payments-list').innerHTML = paysList.length
          ? paysList.map(p => {
              const comp = state.companies.find(c => c.id === p.companyId);
              const cName = comp ? comp.name : 'Empresa';
              const cCurr = comp ? comp.currency : '¥';
              return `<div class="p-3.5 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <p class="font-bold text-slate-900 text-xs truncate">${esc(cName)}</p>
                  <p class="text-[11px] text-slate-500">${new Date(p.date + 'T12:00:00').toLocaleDateString('pt-BR')} ${p.note ? `· ${esc(p.note)}` : ''}</p>
                </div>
                <p class="font-bold text-emerald-600 text-sm tabular-nums shrink-0">${formatCurrency(p.amount, cCurr)}</p>
              </div>`;
            }).join('')
          : '<p class="p-5 text-center text-xs text-slate-400">Nenhum pagamento registrado.</p>';

        const ctx = document.getElementById('general-companies-chart').getContext('2d');
        if (generalChartInstance) generalChartInstance.destroy();
        generalChartInstance = new Chart(ctx, {
          type: 'bar',
          data: {
            labels,
            datasets: [{ label: 'Horas no mês', data: hoursData, backgroundColor: '#4f46e5', borderRadius: 8 }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true } }
          }
        });
      }

      // ==================== CSV EXPORT ====================
      function downloadFile(filename, content, mime = 'text/csv;charset=utf-8;') {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }

      function exportCsv(companiesList, refDate, filename) {
        const lines = ['Empresa,Data,Turno,Entrada,Saida,Intervalo(min),Liquido(min),Noturno(min),Sabado(min),Domingo(min),Estimativa,Moeda,Observacao'];
        companiesList.forEach(comp => {
          const recs = getCompanyRecordsForPeriod(comp.id, refDate).filter(r => r.end);
          recs.forEach(r => {
            const c = calculateRecordMetrics(r, comp);
            lines.push([
              `"${esc(comp.name)}"`,
              r.start.slice(0, 10),
              r.shift === 'night' ? 'Noite' : 'Dia',
              r.start.slice(11, 16),
              r.end.slice(11, 16),
              c.totalBreakMin || 0,
              c.netMin,
              c.nightMin || 0,
              c.satMin || 0,
              c.sunMin || 0,
              c.gross.toFixed(2),
              comp.currency,
              `"${(r.note || '').replace(/"/g, '""')}"`
            ].join(','));
          });
        });
        downloadFile(filename, lines.join('\n'));
        showToast('CSV exportado!', 'success');
      }

      // ==================== COMPANY MODAL ====================
      function openCompanyModal(companyId = null) {
        const isEdit = Boolean(companyId);
        const comp = isEdit ? state.companies.find(c => c.id === companyId) : null;
        document.getElementById('modal-company-title').textContent = isEdit ? `Configurar: ${esc(comp.name)}` : 'Nova Empresa';
        document.getElementById('comp-id').value = comp ? comp.id : '';
        document.getElementById('comp-name').value = comp ? comp.name : '';
        document.getElementById('comp-currency').value = comp ? comp.currency : '¥';
        document.getElementById('comp-hourly-rate').value = comp ? comp.hourlyRate : 1200;
        document.getElementById('comp-closing-day').value = comp ? comp.closingDay : 'last';
        document.getElementById('comp-goal-hours').value = comp ? comp.goalHours : 160;
        document.getElementById('comp-ot-pct').value = comp ? comp.overtimePct : 25;
        document.getElementById('comp-normal-hours').value = comp ? (comp.normalHours !== undefined ? comp.normalHours : Math.floor(comp.overtimeAfter || 8)) : 7;
        document.getElementById('comp-normal-mins').value = comp ? (comp.normalMins !== undefined ? comp.normalMins : 0) : 50;
        document.getElementById('comp-night-pct').value = comp ? comp.nightPct : 25;
        document.getElementById('comp-bonus-hour').value = comp ? (comp.bonusPerHour || 0) : 0;
        document.getElementById('comp-bonus-rent').value = comp ? (comp.bonusRent || 0) : 0;
        document.getElementById('comp-bonus-fuel').value = comp ? (comp.bonusFuel || 0) : 0;
        document.getElementById('comp-bonus-fuel-daily').value = comp ? (comp.bonusFuelDaily || 0) : 0;
        document.getElementById('comp-bonus-attendance').value = comp ? (comp.bonusAttendance || 0) : 0;
        document.getElementById('comp-bonus-other').value = comp ? (comp.bonusOther || 0) : 0;
        document.getElementById('comp-sat-pct').value = comp ? comp.satPct : 0;
        document.getElementById('comp-sun-pct').value = comp ? comp.sunPct : 35;
        document.getElementById('comp-night-start').value = comp ? comp.nightStart : '22:00';
        document.getElementById('comp-night-end').value = comp ? comp.nightEnd : '05:00';
        document.getElementById('comp-stack-rule').value = comp ? (comp.stackRule || 'highest') : 'highest';
        document.getElementById('comp-break-day').value = comp ? (comp.breakDayMin !== undefined ? comp.breakDayMin : 70) : 70;
        document.getElementById('comp-break-day-extra').value = comp ? (comp.breakDayExtraMin !== undefined ? comp.breakDayExtraMin : 30) : 30;
        document.getElementById('comp-break-night').value = comp ? (comp.breakNightMin !== undefined ? comp.breakNightMin : 70) : 70;
        document.getElementById('comp-break-night-extra').value = comp ? (comp.breakNightExtraMin !== undefined ? comp.breakNightExtraMin : 30) : 30;
        document.getElementById('comp-break-night-inside').value = comp ? (comp.breakNightInsideMin !== undefined && comp.breakNightInsideMin !== null ? comp.breakNightInsideMin : '') : 60;

        tempCompanyImage = comp ? (comp.image || '') : '';
        document.getElementById('comp-img-search-panel').classList.add('hidden');
        document.getElementById('comp-img-results').innerHTML = '';
        document.getElementById('comp-img-search-status').classList.add('hidden');
        document.getElementById('comp-img-url-input').value = tempCompanyImage.startsWith('http') ? tempCompanyImage : '';
        document.getElementById('comp-img-query').value = comp ? comp.name : '';
        updateCompanyImagePreview();

        document.getElementById('btn-delete-company').classList.toggle('hidden', !isEdit);
        document.getElementById('modal-company').classList.remove('hidden');
        lucide.createIcons();
      }

      function updateCompanyImagePreview() {
        const prev = document.getElementById('comp-image-preview');
        const removeBtn = document.getElementById('btn-remove-comp-image');
        if (tempCompanyImage) {
          prev.innerHTML = `<img src="${tempCompanyImage}" alt="Logo" class="w-full h-full object-cover" />`;
          removeBtn.classList.remove('hidden');
        } else {
          prev.innerHTML = '<i data-lucide="building-2" class="w-7 h-7"></i>';
          removeBtn.classList.add('hidden');
          lucide.createIcons();
        }
      }

      // ==================== RECORD MODAL ====================
      function updateRecordLivePreview() {
        const comp = state.companies.find(c => c.id === activeCompanyId);
        const box = document.getElementById('rec-live-preview');
        const startVal = document.getElementById('rec-start').value;
        const endVal = document.getElementById('rec-end').value;
        if (!comp || !startVal || !endVal) { box.classList.add('hidden'); return; }
        const fakeRec = {
          start: startVal,
          end: endVal,
          shift: document.getElementById('rec-shift').value,
          breakNormalMin: Number(document.getElementById('rec-break-normal').value) || 0,
          breakExtraMin: Number(document.getElementById('rec-break-extra').value) || 0
        };
        const c = calculateRecordMetrics(fakeRec, comp);
        box.textContent = `Comum: ${formatHours(c.normalMin)} · Extra: ${formatHours(c.overtimeMin)} · Total: ${formatHours(c.netMin)} (Int. ${c.totalBreakMin}m)`;
        box.classList.remove('hidden');
      }

      ['rec-start', 'rec-end', 'rec-break-normal', 'rec-break-extra', 'rec-shift'].forEach(id => {
        document.getElementById(id).addEventListener('input', updateRecordLivePreview);
      });

      function toggleRecordDayTypeFields() {
        const dt = document.getElementById('rec-day-type').value;
        const isWorked = dt === 'worked';
        document.getElementById('rec-shift-wrap').classList.toggle('hidden', !isWorked);
        document.getElementById('rec-work-fields').classList.toggle('hidden', !isWorked);
        document.getElementById('rec-start').required = isWorked;
        if (!isWorked) document.getElementById('rec-live-preview').classList.add('hidden');
        else updateRecordLivePreview();
      }
      document.getElementById('rec-day-type').addEventListener('change', toggleRecordDayTypeFields);

      document.getElementById('indiv-mode-monthly').addEventListener('click', () => {
        indivReportMode = 'monthly';
        document.getElementById('indiv-mode-monthly').className = 'px-3 py-1.5 rounded-lg bg-white text-slate-900 shadow-xs transition';
        document.getElementById('indiv-mode-annual').className = 'px-3 py-1.5 rounded-lg text-slate-600 transition';
        renderIndividualReport();
      });
      document.getElementById('indiv-mode-annual').addEventListener('click', () => {
        indivReportMode = 'annual';
        document.getElementById('indiv-mode-annual').className = 'px-3 py-1.5 rounded-lg bg-white text-slate-900 shadow-xs transition';
        document.getElementById('indiv-mode-monthly').className = 'px-3 py-1.5 rounded-lg text-slate-600 transition';
        renderIndividualReport();
      });

      document.getElementById('gen-mode-monthly').addEventListener('click', () => {
        genReportMode = 'monthly';
        document.getElementById('gen-mode-monthly').className = 'px-2.5 py-1.5 rounded-lg bg-white text-slate-900 shadow-xs transition';
        document.getElementById('gen-mode-annual').className = 'px-2.5 py-1.5 rounded-lg text-slate-600 transition';
        renderGeneralReport();
      });
      document.getElementById('gen-mode-annual').addEventListener('click', () => {
        genReportMode = 'annual';
        document.getElementById('gen-mode-annual').className = 'px-2.5 py-1.5 rounded-lg bg-white text-slate-900 shadow-xs transition';
        document.getElementById('gen-mode-monthly').className = 'px-2.5 py-1.5 rounded-lg text-slate-600 transition';
        renderGeneralReport();
      });

      function openRecordModal(recordId = null) {
        const comp = state.companies.find(c => c.id === activeCompanyId);
        if (!comp) return;
        const isEdit = Boolean(recordId);
        const rec = isEdit ? state.records.find(r => r.id === recordId) : null;
        document.getElementById('modal-record-title').textContent = isEdit ? 'Editar Registro' : 'Novo Registro';
        document.getElementById('rec-id').value = rec ? rec.id : '';
        document.getElementById('rec-day-type').value = rec && rec.dayType ? rec.dayType : 'worked';
        document.getElementById('rec-shift').value = rec ? rec.shift : selectedShift;
        toggleRecordDayTypeFields();
        document.getElementById('rec-start').value = rec ? rec.start : toLocalInputValue(new Date());
        document.getElementById('rec-end').value = rec && rec.end ? rec.end : '';
        const defNormal = selectedShift === 'night' ? (comp.breakNightMin ?? 70) : (comp.breakDayMin ?? 70);
        document.getElementById('rec-break-normal').value = rec ? (rec.breakNormalMin !== undefined ? rec.breakNormalMin : (rec.breakMin ?? defNormal)) : defNormal;
        document.getElementById('rec-break-extra').value = rec ? (rec.breakExtraMin ?? 0) : 0;
        document.getElementById('rec-note').value = rec ? (rec.note || '') : '';
        updateRecordLivePreview();
        document.getElementById('btn-delete-record').classList.toggle('hidden', !isEdit);
        document.getElementById('btn-duplicate-modal-record').classList.toggle('hidden', !(isEdit && rec && rec.end));
        loadModalRecordDailyPhoto(rec);
        document.getElementById('modal-record').classList.remove('hidden');
      }

      function duplicateRecord(recordId) {
        const orig = state.records.find(r => r.id === recordId);
        if (!orig || !orig.start || !orig.end) return;
        const nextStart = new Date(orig.start);
        nextStart.setDate(nextStart.getDate() + 1);
        const nextEnd = new Date(orig.end);
        nextEnd.setDate(nextEnd.getDate() + 1);
        state.records.push({
          id: `r_${Date.now()}`,
          companyId: orig.companyId,
          shift: orig.shift,
          start: toLocalInputValue(nextStart),
          end: toLocalInputValue(nextEnd),
          breakNormalMin: orig.breakNormalMin !== undefined ? orig.breakNormalMin : (orig.breakMin || 0),
          breakExtraMin: orig.breakExtraMin || 0,
          rateSnapshot: orig.rateSnapshot || buildRateSnapshot(state.companies.find(c => c.id === orig.companyId)),
          note: orig.note || ''
        });
        logHistory(orig.companyId, 'Duplicação', `Duplicado para ${toLocalInputValue(nextStart).slice(0, 10)}`, null, state.records[state.records.length - 1].id);
        saveState();
        renderCompanyView();
        showToast('Registro duplicado para o dia seguinte!', 'success');
      }

      function renderHistoryModal() {
        const list = document.getElementById('history-list');
        const items = (state.history || []).filter(h => h.companyId === activeCompanyId);
        if (items.length === 0) {
          list.innerHTML = '<p class="text-center text-slate-400 py-8">Nenhuma alteração registrada ainda.</p>';
          return;
        }
        list.innerHTML = items.map(h => `
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700">${esc(h.action)}</span>
                <span class="text-[11px] text-slate-400">${new Date(h.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <p class="text-xs font-medium text-slate-700 mt-1">${esc(h.summary)}</p>
            </div>
            ${h.snapshotBefore ? `<button type="button" data-restore-history="${h.id}" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-indigo-50 text-indigo-600 font-semibold text-[11px] shrink-0">Restaurar</button>` : ''}
          </div>
        `).join('');
      }

      document.getElementById('btn-open-history').addEventListener('click', () => {
        renderHistoryModal();
        document.getElementById('modal-history').classList.remove('hidden');
      });

      document.addEventListener('click', (e) => {
        const calBtn = e.target.closest('[data-cal-day]');
        if (calBtn) {
          const day = calBtn.dataset.calDay;
          const existing = state.records.find(r => r.companyId === activeCompanyId && r.start.startsWith(day));
          if (existing) {
            openRecordModal(existing.id);
          } else {
            openRecordModal(null);
            document.getElementById('rec-start').value = `${day}T08:00`;
            document.getElementById('rec-end').value = `${day}T17:00`;
            updateRecordLivePreview();
          }
          return;
        }
        const restBtn = e.target.closest('[data-restore-history]');
        if (restBtn) {
          const h = (state.history || []).find(x => x.id === restBtn.dataset.restoreHistory);
          if (!h || !h.snapshotBefore) return;
          const snap = JSON.parse(JSON.stringify(h.snapshotBefore));
          const idx = state.records.findIndex(r => r.id === snap.id);
          if (idx !== -1) state.records[idx] = snap;
          else state.records.push(snap);
          logHistory(activeCompanyId, 'Restauração', `Restaurado registro de ${snap.start.slice(0, 10)}`, null, snap.id);
          saveState();
          renderCompanyView();
          renderHistoryModal();
          showToast('Registro restaurado!', 'success');
        }
      });

      // ==================== INDEXEDDB PAYSLIPS ====================
      const IDB_NAME = 'meu_ponto_files_db';
      const IDB_STORE = 'payslips';
      let memoryPayslipsFallback = [];

      function openPayslipDB() {
        return new Promise((resolve, reject) => {
          if (!window.indexedDB) return reject(new Error('No IndexedDB'));
          const req = indexedDB.open(IDB_NAME, 1);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) {
              db.createObjectStore(IDB_STORE, { keyPath: 'id' });
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      }

      async function savePayslipRecord(item) {
        try {
          const db = await openPayslipDB();
          await new Promise((res, rej) => {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).put(item);
            tx.oncomplete = res;
            tx.onerror = rej;
          });
        } catch (e) {
          memoryPayslipsFallback.push(item);
        }
      }

      async function listPayslipsByCompany(companyId) {
        try {
          const db = await openPayslipDB();
          const all = await new Promise((res, rej) => {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).getAll();
            req.onsuccess = () => res(req.result || []);
            req.onerror = rej;
          });
          return all.filter(x => x.companyId === companyId && x.kind !== 'daily_report').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        } catch (e) {
          return memoryPayslipsFallback.filter(x => x.companyId === companyId);
        }
      }

      async function deletePayslipById(id) {
        try {
          const db = await openPayslipDB();
          await new Promise((res, rej) => {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).delete(id);
            tx.oncomplete = res;
            tx.onerror = rej;
          });
        } catch (e) {
          memoryPayslipsFallback = memoryPayslipsFallback.filter(x => x.id !== id);
        }
      }

      async function renderPayslipsList() {
        const list = document.getElementById('payslips-list');
        if (!list || !activeCompanyId) return;
        const items = await listPayslipsByCompany(activeCompanyId);
        if (items.length === 0) {
          list.innerHTML = '<p class="text-center py-4 text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">Nenhum holerite anexado.</p>';
          return;
        }
        list.innerHTML = items.map(item => `
          <div class="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <p class="font-semibold text-slate-900 text-xs truncate">${esc(item.name)}</p>
              <p class="text-[11px] text-slate-400">${new Date(item.createdAt).toLocaleDateString('pt-BR')} · ${(item.size / 1024).toFixed(0)} KB</p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" data-view-payslip="${item.id}" class="p-2 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition" title="Visualizar">
                <i data-lucide="eye" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" data-del-payslip="${item.id}" class="p-2 rounded-lg text-rose-500 hover:bg-rose-50 transition" title="Excluir">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
        `).join('');
        lucide.createIcons();
      }

      // ==================== EXCEL (.XLSX) EXPORT ====================
      function exportExcel(companiesList, refDate, filename) {
        if (typeof XLSX === 'undefined') {
          exportCsv(companiesList, refDate, filename.replace(/\.xlsx$/i, '.csv'));
          return;
        }
        const rows = [];
        const summaryRows = [];
        companiesList.forEach(comp => {
          const allRecs = getCompanyRecordsForPeriod(comp.id, refDate);
          const hasAbs = allRecs.some(r => r.dayType === 'absence');
          const recs = allRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
          let sumMin = 0, sumOt = 0, sumNight = 0, sumSat = 0, sumSun = 0, sumGross = 0;
          recs.forEach(r => {
            const c = calculateRecordMetrics(r, comp);
            sumMin += c.netMin; sumOt += c.overtimeMin; sumNight += c.nightMin; sumSat += c.satMin; sumSun += c.sunMin; sumGross += c.gross;
            rows.push({
              Empresa: comp.name,
              Data: r.start.slice(0, 10),
              Turno: r.shift === 'night' ? 'Noite' : 'Dia',
              Entrada: r.start.slice(11, 16),
              Saida: r.end.slice(11, 16),
              Intervalo_min: c.totalBreakMin,
              Horas_Liquidas: formatHours(c.netMin),
              Horas_Extras: formatHours(c.overtimeMin),
              Noturno: formatHours(c.nightMin),
              Sabado: formatHours(c.satMin),
              Domingo: formatHours(c.sunMin),
              Estimativa: Number(c.gross.toFixed(2)),
              Moeda: comp.currency,
              Observacao: r.note || ''
            });
          });
          const bonus = getMonthlyBonuses(comp, recs.length, hasAbs);
          summaryRows.push({
            Empresa: comp.name,
            Total_Horas: formatHours(sumMin),
            Horas_Extras: formatHours(sumOt),
            Noturno: formatHours(sumNight),
            Sabado: formatHours(sumSat),
            Domingo: formatHours(sumSun),
            Bonus_Mensais: bonus,
            Estimativa_Total: Number((sumGross + bonus).toFixed(2)),
            Moeda: comp.currency
          });
        });

        const wb = XLSX.utils.book_new();
        const ws1 = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Aviso: 'Sem registros no período' }]);
        const ws2 = XLSX.utils.json_to_sheet(summaryRows.length ? summaryRows : [{ Aviso: 'Sem resumo' }]);
        XLSX.utils.book_append_sheet(wb, ws1, 'Registros');
        XLSX.utils.book_append_sheet(wb, ws2, 'Resumo');
        XLSX.writeFile(wb, filename);
        showToast('Excel (.xlsx) exportado!', 'success');
      }

      // ==================== DEPENDENTES E DESPESAS ====================
      function renderFinanceModal() {
        const deps = state.dependents || [];
        const exps = state.expenses || [];
        const totalExp = exps.reduce((acc, x) => acc + (Number(x.amount) || 0), 0);
        const now = new Date();
        let totalEstGross = 0;
        state.companies.forEach(comp => {
          const allRecs = getCompanyRecordsForPeriod(comp.id, now);
          const hasAbs = allRecs.some(r => r.dayType === 'absence');
          const recs = allRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
          recs.forEach(r => { totalEstGross += calculateRecordMetrics(r, comp).gross; });
          totalEstGross += getMonthlyBonuses(comp, recs.length, hasAbs);
        });
        const mainCurrency = state.companies[0] ? state.companies[0].currency : '¥';
        document.getElementById('finance-summary-banner').innerHTML = `
          <div><p class="text-indigo-700 font-medium">Despesas Mensais</p><p class="text-base font-extrabold text-rose-600 tabular-nums">${formatCurrency(totalExp, mainCurrency)}</p></div>
          <div><p class="text-indigo-700 font-medium">Dependentes / Saldo Est.</p><p class="text-base font-extrabold text-indigo-700 tabular-nums">${deps.length} · ${formatCurrency(totalEstGross - totalExp, mainCurrency)}</p></div>
        `;

        document.getElementById('dependents-list').innerHTML = deps.length
          ? deps.map(d => `
              <div class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                <span><strong>${esc(d.name)}</strong> · ${esc(d.relation)}</span>
                <button type="button" data-del-dep="${d.id}" class="text-rose-500 hover:text-rose-700 p-1"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
              </div>
            `).join('')
          : '<p class="text-xs text-slate-400">Nenhum dependente cadastrado.</p>';

        document.getElementById('expenses-list').innerHTML = exps.length
          ? exps.map(x => `
              <div class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                <span><strong>${esc(x.name)}</strong> (${esc(x.category)})</span>
                <div class="flex items-center gap-2">
                  <span class="font-bold text-slate-800 tabular-nums">${formatCurrency(x.amount, mainCurrency)}</span>
                  <button type="button" data-del-exp="${x.id}" class="text-rose-500 hover:text-rose-700 p-1"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
              </div>
            `).join('')
          : '<p class="text-xs text-slate-400">Nenhuma despesa cadastrada.</p>';
        lucide.createIcons();
      }

      // ==================== EVENT LISTENERS ====================
      document.addEventListener('click', (e) => {
        const closeTarget = e.target.closest('[data-close-modal]');
        if (closeTarget) {
          closeModal(closeTarget.dataset.closeModal);
          return;
        }
        const openCompBtn = e.target.closest('[data-open-company]');
        if (openCompBtn) {
          openCompanyView(openCompBtn.dataset.openCompany);
          return;
        }
        const cfgCompBtn = e.target.closest('[data-config-company]');
        if (cfgCompBtn) {
          openCompanyModal(cfgCompBtn.dataset.configCompany);
          return;
        }
        const dupRecBtn = e.target.closest('[data-duplicate-record]');
        if (dupRecBtn) {
          duplicateRecord(dupRecBtn.dataset.duplicateRecord);
          return;
        }
        const editRecBtn = e.target.closest('[data-edit-record]');
        if (editRecBtn) {
          openRecordModal(editRecBtn.dataset.editRecord);
          return;
        }
        const delPayBtn = e.target.closest('[data-delete-payment]');
        if (delPayBtn) {
          const id = delPayBtn.dataset.deletePayment;
          openConfirm('Excluir pagamento', 'Deseja remover este registro de pagamento?', () => {
            state.payments = state.payments.filter(p => p.id !== id);
            if (state.finance && Array.isArray(state.finance.transactions)) { state.finance.transactions = state.finance.transactions.filter(t => t.linkedPaymentId !== id); }
            saveState();
            renderPaymentsTab();
            showToast('Pagamento removido.');
          });
        }
      });

      document.getElementById('btn-add-company-top').addEventListener('click', () => openCompanyModal(null));
      document.getElementById('btn-add-company-bottom').addEventListener('click', () => openCompanyModal(null));
      document.getElementById('btn-edit-current-company').addEventListener('click', () => openCompanyModal(activeCompanyId));

      document.getElementById('btn-back-home').addEventListener('click', () => {
        showMainView('view-home');
        renderHome();
      });

      function openDrawer() {
        document.getElementById('side-drawer-overlay').classList.remove('hidden');
      }
      function closeDrawer() {
        document.getElementById('side-drawer-overlay').classList.add('hidden');
      }
      document.getElementById('btn-open-drawer').addEventListener('click', openDrawer);
      document.getElementById('btn-close-drawer').addEventListener('click', closeDrawer);
      document.getElementById('side-drawer-overlay').addEventListener('click', (e) => {
        if (e.target.id === 'side-drawer-overlay') closeDrawer();
      });

      document.getElementById('drawer-relatorio').addEventListener('click', () => {
        closeDrawer();
        openGeneralReportView();
      });
      document.getElementById('drawer-graficos').addEventListener('click', () => {
        closeDrawer();
        openGeneralReportView();
        document.getElementById('general-companies-chart').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      document.getElementById('drawer-pagamentos').addEventListener('click', () => {
        closeDrawer();
        openGeneralReportView();
        document.getElementById('gen-payments-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      document.getElementById('drawer-pdf').addEventListener('click', () => {
        closeDrawer();
        openGeneralReportView();
        setTimeout(() => window.print(), 250);
      });
      document.getElementById('drawer-csv').addEventListener('click', () => {
        closeDrawer();
        exportCsv(state.companies, new Date(), 'relatorio_geral_empresas.csv');
      });
      document.getElementById('drawer-ajustes').addEventListener('click', () => {
        closeDrawer();
        document.getElementById('global-user-name').value = state.userName || '';
        document.getElementById('global-theme').value = state.theme || 'auto';
        document.getElementById('global-liquid-glass').checked = Boolean(state.liquidGlass);
        updatePinUI();
        applyTheme();
        document.getElementById('modal-general-settings').classList.remove('hidden');
      });

      document.getElementById('btn-back-from-general-report').addEventListener('click', () => {
        showMainView('view-home');
        renderHome();
      });

      const ACCENT_PALETTES = {
        indigo:  { primary: '#4f46e5', hover: '#4338ca', from: '#4f46e5', via: '#4338ca', to: '#6d28d9' },
        emerald: { primary: '#059669', hover: '#047857', from: '#059669', via: '#047857', to: '#0f766e' },
        rose:    { primary: '#e11d48', hover: '#be123c', from: '#e11d48', via: '#be123c', to: '#9f1239' },
        amber:   { primary: '#d97706', hover: '#b45309', from: '#d97706', via: '#b45309', to: '#c2410c' },
        slate:   { primary: '#334155', hover: '#1e293b', from: '#334155', via: '#1e293b', to: '#0f172a' }
      };

      function applyTheme() {
        const theme = state.theme || 'auto';
        const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        const isDark = theme === 'dark' || (theme === 'auto' && prefersDark);
        document.documentElement.classList.toggle('dark-theme', isDark);
        document.documentElement.classList.toggle('liquid-glass', Boolean(state.liquidGlass));

        const pal = ACCENT_PALETTES[state.accent] || ACCENT_PALETTES.indigo;
        const root = document.documentElement.style;
        root.setProperty('--accent-primary', pal.primary);
        root.setProperty('--accent-hover', pal.hover);
        root.setProperty('--accent-grad-from', pal.from);
        root.setProperty('--accent-grad-via', pal.via);
        root.setProperty('--accent-grad-to', pal.to);

        document.querySelectorAll('#accent-picker [data-accent]').forEach(btn => {
          const active = btn.dataset.accent === (state.accent || 'indigo');
          btn.classList.toggle('ring-2', active);
          btn.classList.toggle('ring-offset-2', active);
          btn.classList.toggle('ring-slate-900', active);
        });
      }

      if (window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
          if ((state.theme || 'auto') === 'auto') applyTheme();
        });
      }

      document.getElementById('global-theme').addEventListener('change', (e) => {
        state.theme = e.target.value;
        applyTheme();
      });
      document.getElementById('global-liquid-glass').addEventListener('change', (e) => {
        state.liquidGlass = e.target.checked;
        applyTheme();
      });

      document.querySelectorAll('#accent-picker [data-accent]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.accent = btn.dataset.accent;
          applyTheme();
        });
      });

      document.getElementById('btn-save-general-settings').addEventListener('click', () => {
        state.userName = document.getElementById('global-user-name').value.trim();
        state.theme = document.getElementById('global-theme').value;
        state.liquidGlass = document.getElementById('global-liquid-glass').checked;
        saveState();
        applyTheme();
        closeModal('modal-general-settings');
        updateGreetings();
        renderHome();
        renderDashboard();
        showToast('Ajustes salvos!', 'success');
      });

      document.getElementById('btn-toggle-img-search').addEventListener('click', () => {
        const panel = document.getElementById('comp-img-search-panel');
        panel.classList.toggle('hidden');
        if (!panel.classList.contains('hidden') && !document.getElementById('comp-img-query').value.trim()) {
          document.getElementById('comp-img-query').value = document.getElementById('comp-name').value.trim();
        }
        lucide.createIcons();
      });

      document.getElementById('btn-run-img-search').addEventListener('click', async () => {
        const q = document.getElementById('comp-img-query').value.trim() || document.getElementById('comp-name').value.trim();
        if (!q) { showToast('Digite um nome para pesquisar.', 'error'); return; }
        const resultsEl = document.getElementById('comp-img-results');
        const statusEl = document.getElementById('comp-img-search-status');
        resultsEl.innerHTML = '';
        statusEl.textContent = 'Buscando imagens...';
        statusEl.classList.remove('hidden');

        try {
          const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|mime&iiurlwidth=240&format=json&origin=*`;
          const res = await fetch(url);
          if (!res.ok) throw new Error('Erro na busca');
          const data = await res.json();
          const pages = data && data.query && data.query.pages ? Object.values(data.query.pages) : [];
          const imgs = pages
            .map(p => p.imageinfo && p.imageinfo[0])
            .filter(info => info && (info.thumburl || info.url) && /^image\//i.test(info.mime || 'image/'));

          if (imgs.length === 0) {
            statusEl.textContent = 'Nenhuma imagem encontrada. Tente outro termo ou use o Google Imagens abaixo.';
            return;
          }
          statusEl.classList.add('hidden');
          imgs.forEach(info => {
            const thumb = info.thumburl || info.url;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'aspect-square rounded-xl overflow-hidden border border-slate-200 hover:border-indigo-500 hover:ring-2 hover:ring-indigo-400 bg-white transition';
            btn.innerHTML = `<img src="${thumb}" alt="Resultado" class="w-full h-full object-contain p-1" />`;
            btn.addEventListener('click', () => {
              tempCompanyImage = thumb;
              document.getElementById('comp-img-url-input').value = thumb;
              updateCompanyImagePreview();
              showToast('Imagem selecionada!', 'success');
            });
            resultsEl.appendChild(btn);
          });
        } catch (err) {
          statusEl.textContent = 'Não foi possível buscar online agora. Cole o link da imagem abaixo ou envie do aparelho.';
        }
      });

      document.getElementById('btn-apply-img-url').addEventListener('click', () => {
        const val = document.getElementById('comp-img-url-input').value.trim();
        if (!val) return;
        tempCompanyImage = val;
        updateCompanyImagePreview();
        showToast('Imagem aplicada!', 'success');
      });

      document.getElementById('btn-open-google-images').addEventListener('click', () => {
        const q = document.getElementById('comp-img-query').value.trim() || document.getElementById('comp-name').value.trim() || 'logo empresa';
        window.open(`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`, '_blank', 'noopener');
      });

      document.getElementById('comp-image-input').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          tempCompanyImage = reader.result;
          updateCompanyImagePreview();
        };
        reader.readAsDataURL(file);
      });

      document.getElementById('btn-remove-comp-image').addEventListener('click', () => {
        tempCompanyImage = '';
        document.getElementById('comp-image-input').value = '';
        updateCompanyImagePreview();
      });

      document.getElementById('form-company').addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('comp-id').value;
        const payload = {
          id: id || `comp_${Date.now()}`,
          name: document.getElementById('comp-name').value.trim(),
          image: tempCompanyImage,
          currency: document.getElementById('comp-currency').value,
          hourlyRate: Number(document.getElementById('comp-hourly-rate').value) || 0,
          closingDay: document.getElementById('comp-closing-day').value,
          goalHours: Number(document.getElementById('comp-goal-hours').value) || 0,
          overtimePct: Number(document.getElementById('comp-ot-pct').value) || 0,
          normalHours: Number(document.getElementById('comp-normal-hours').value) || 0,
          normalMins: Number(document.getElementById('comp-normal-mins').value) || 0,
          nightPct: Number(document.getElementById('comp-night-pct').value) || 0,
          bonusPerHour: Number(document.getElementById('comp-bonus-hour').value) || 0,
          bonusRent: Number(document.getElementById('comp-bonus-rent').value) || 0,
          bonusFuel: Number(document.getElementById('comp-bonus-fuel').value) || 0,
          bonusFuelDaily: Number(document.getElementById('comp-bonus-fuel-daily').value) || 0,
          bonusAttendance: Number(document.getElementById('comp-bonus-attendance').value) || 0,
          bonusOther: Number(document.getElementById('comp-bonus-other').value) || 0,
          satPct: Number(document.getElementById('comp-sat-pct').value) || 0,
          sunPct: Number(document.getElementById('comp-sun-pct').value) || 0,
          nightStart: document.getElementById('comp-night-start').value || '22:00',
          nightEnd: document.getElementById('comp-night-end').value || '05:00',
          stackRule: document.getElementById('comp-stack-rule').value || 'highest',
          breakDayMin: Number(document.getElementById('comp-break-day').value) || 0,
          breakDayExtraMin: Number(document.getElementById('comp-break-day-extra').value) || 0,
          breakNightMin: Number(document.getElementById('comp-break-night').value) || 0,
          breakNightExtraMin: Number(document.getElementById('comp-break-night-extra').value) || 0,
          breakNightInsideMin: document.getElementById('comp-break-night-inside').value.trim() === '' ? null : (Number(document.getElementById('comp-break-night-inside').value) || 0)
        };

        if (id) {
          const idx = state.companies.findIndex(c => c.id === id);
          if (idx !== -1) state.companies[idx] = payload;
        } else {
          state.companies.push(payload);
        }
        saveState();
        closeModal('modal-company');
        renderHome();
        if (activeCompanyId === payload.id) renderCompanyView();
        showToast('Empresa salva!', 'success');
      });

      document.getElementById('btn-delete-company').addEventListener('click', () => {
        const id = document.getElementById('comp-id').value;
        openConfirm('Excluir empresa', 'Todos os registros e pagamentos dessa empresa também serão removidos. Continuar?', () => {
          state.companies = state.companies.filter(c => c.id !== id);
          state.records = state.records.filter(r => r.companyId !== id);
          state.payments = state.payments.filter(p => p.companyId !== id);
          saveState();
          closeModal('modal-company');
          if (activeCompanyId === id) {
            activeCompanyId = null;
            document.getElementById('view-company').classList.add('hidden');
            document.getElementById('view-home').classList.remove('hidden');
          }
          renderHome();
          showToast('Empresa excluída.');
        });
      });

      // Tabs inside company
      document.querySelectorAll('.company-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchCompanyTab(btn.dataset.companyTab));
      });

      // Shift selector
      document.getElementById('shift-day-btn').addEventListener('click', () => {
        selectedShift = 'day';
        document.getElementById('shift-day-btn').className = 'shift-btn px-3.5 py-2 rounded-lg transition bg-white text-slate-900 flex items-center justify-center';
        document.getElementById('shift-night-btn').className = 'shift-btn px-3.5 py-2 rounded-lg transition text-slate-200 hover:text-white flex items-center justify-center';
      });
      document.getElementById('shift-night-btn').addEventListener('click', () => {
        selectedShift = 'night';
        document.getElementById('shift-night-btn').className = 'shift-btn px-3.5 py-2 rounded-lg transition bg-white text-slate-900 flex items-center justify-center';
        document.getElementById('shift-day-btn').className = 'shift-btn px-3.5 py-2 rounded-lg transition text-slate-200 hover:text-white flex items-center justify-center';
      });

      // Punch In / Out
      document.getElementById('btn-punch-action').addEventListener('click', () => {
        const comp = state.companies.find(c => c.id === activeCompanyId);
        if (!comp) return;
        const activeRec = state.records.find(r => r.companyId === comp.id && !r.end);
        const nowStr = toLocalInputValue(new Date());

        if (!activeRec) {
          const newRec = {
            id: `r_${Date.now()}`,
            companyId: comp.id,
            shift: selectedShift,
            start: nowStr,
            end: '',
            breakNormalMin: selectedShift === 'night' ? (comp.breakNightMin ?? 70) : (comp.breakDayMin ?? 70),
            breakExtraMin: 0,
            note: ''
          };
          state.records.push(newRec);
          logHistory(comp.id, 'Entrada', `Ponto iniciado em ${nowStr.replace('T', ' ')}`, null, newRec.id);
          saveState();
          renderCompanyView();
          showToast('Entrada registrada!', 'success');
        } else {
          openConfirm('Registrar saída', `Deseja encerrar o ponto em aberto na empresa ${esc(comp.name)}?`, () => {
            const snap = JSON.parse(JSON.stringify(activeRec));
            activeRec.end = nowStr;
            if (!activeRec.rateSnapshot) activeRec.rateSnapshot = buildRateSnapshot(comp);
            const totalMin = Math.max(0, Math.round((new Date(nowStr) - new Date(activeRec.start)) / 60000));
            const bNorm = activeRec.breakNormalMin !== undefined ? activeRec.breakNormalMin : (activeRec.breakMin || 0);
            const normalSpan = getNormalLimitMinutes(comp) + bNorm;
            const defExtraBreak = activeRec.shift === 'night' ? (comp.breakNightExtraMin ?? 0) : (comp.breakDayExtraMin ?? 0);
            if (totalMin - normalSpan > defExtraBreak && defExtraBreak > 0) {
              activeRec.breakExtraMin = defExtraBreak;
            }
            logHistory(comp.id, 'Saída', `Ponto encerrado em ${nowStr.replace('T', ' ')}`, snap, activeRec.id);
            saveState();
            renderCompanyView();
            showToast('Saída registrada!', 'success');
          });
        }
      });

      // Month Navigation
      document.getElementById('btn-prev-month').addEventListener('click', () => {
        viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
        renderCompanyView();
      });
      document.getElementById('btn-next-month').addEventListener('click', () => {
        viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1);
        renderCompanyView();
      });

      document.getElementById('btn-gen-prev-month').addEventListener('click', () => {
        genViewDate = new Date(genViewDate.getFullYear(), genViewDate.getMonth() - 1, 1);
        renderGeneralReport();
      });
      document.getElementById('btn-gen-next-month').addEventListener('click', () => {
        genViewDate = new Date(genViewDate.getFullYear(), genViewDate.getMonth() + 1, 1);
        renderGeneralReport();
      });
      document.getElementById('gen-company-filter').addEventListener('change', renderGeneralReport);

      // Manual Record
      document.getElementById('btn-add-manual-record').addEventListener('click', () => openRecordModal(null));
      document.getElementById('form-record').addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('rec-id').value;
        const dayType = document.getElementById('rec-day-type').value;
        let startVal = document.getElementById('rec-start').value;
        let endVal = document.getElementById('rec-end').value;
        if (dayType !== 'worked') {
          const dayPart = (startVal || toLocalInputValue(new Date())).slice(0, 10);
          startVal = `${dayPart}T08:00`;
          endVal = '';
        } else if (endVal && new Date(endVal) < new Date(startVal)) {
          showToast('A saída não pode ser anterior à entrada.', 'error');
          return;
        }
        const compObj = state.companies.find(c => c.id === activeCompanyId);
        const existingRec = id ? state.records.find(r => r.id === id) : null;
        const payload = {
          id: id || `r_${Date.now()}`,
          companyId: activeCompanyId,
          dayType,
          shift: document.getElementById('rec-shift').value,
          start: startVal,
          end: endVal,
          breakNormalMin: dayType === 'worked' ? (Number(document.getElementById('rec-break-normal').value) || 0) : 0,
          breakExtraMin: dayType === 'worked' ? (Number(document.getElementById('rec-break-extra').value) || 0) : 0,
          rateSnapshot: existingRec && existingRec.rateSnapshot ? existingRec.rateSnapshot : buildRateSnapshot(compObj),
          hasReportPhoto: existingRec ? Boolean(existingRec.hasReportPhoto) : false,
          note: document.getElementById('rec-note').value.trim()
        };
        if (id) {
          const idx = state.records.findIndex(r => r.id === id);
          if (idx !== -1) {
            logHistory(activeCompanyId, 'Edição', `Editado registro de ${startVal.slice(0, 10)}`, state.records[idx], id);
            state.records[idx] = payload;
          }
        } else {
          state.records.push(payload);
          logHistory(activeCompanyId, 'Criação', `Criado registro manual em ${startVal.slice(0, 10)}`, null, payload.id);
        }
        saveState();
        if (pendingModalPhotoRemoved && id) {
          removeDailyReportPhoto(id).then(() => renderCompanyView());
          pendingModalPhotoRemoved = false;
        } else if (pendingModalPhotoDataUrl) {
          const dUrl = pendingModalPhotoDataUrl;
          pendingModalPhotoDataUrl = null;
          saveDailyReportPhoto(payload, dUrl).then(() => renderCompanyView());
        }
        closeModal('modal-record');
        renderCompanyView();
        showToast('Registro salvo!', 'success');
      });

      document.getElementById('btn-duplicate-modal-record').addEventListener('click', () => {
        const id = document.getElementById('rec-id').value;
        closeModal('modal-record');
        duplicateRecord(id);
      });

      document.getElementById('btn-delete-record').addEventListener('click', () => {
        const id = document.getElementById('rec-id').value;
        openConfirm('Excluir registro', 'Tem certeza que deseja excluir este registro de ponto?', () => {
          const target = state.records.find(r => r.id === id);
          if (target) logHistory(activeCompanyId, 'Exclusão', `Excluído registro de ${target.start.slice(0, 10)}`, target, id);
          removeDailyReportPhoto(id);
          state.records = state.records.filter(r => r.id !== id);
          saveState();
          closeModal('modal-record');
          renderCompanyView();
          showToast('Registro excluído.');
        });
      });

      // Payments
      document.getElementById('btn-open-add-payment').addEventListener('click', () => {
        document.getElementById('pay-date').value = new Date().toISOString().slice(0, 10);
        document.getElementById('pay-amount').value = '';
        document.getElementById('pay-note').value = '';
        const accs = (state.finance && state.finance.accounts) ? state.finance.accounts : [];
        const box = document.getElementById('pay-sync-fin-box');
        const sel = document.getElementById('pay-fin-account');
        if (accs.length > 0) {
          box.classList.remove('hidden');
          sel.innerHTML = accs.map(a => `<option value="${a.id}">${a.name}</option>`).join('');
          document.getElementById('pay-sync-fin').checked = true;
        } else {
          box.classList.add('hidden');
          document.getElementById('pay-sync-fin').checked = false;
        }
        document.getElementById('modal-payment').classList.remove('hidden');
      });

      document.getElementById('form-payment').addEventListener('submit', (e) => {
        e.preventDefault();
        const payId = `p_${Date.now()}`;
        const payDate = document.getElementById('pay-date').value;
        const payAmt = Number(document.getElementById('pay-amount').value) || 0;
        const payNote = document.getElementById('pay-note').value.trim();
        state.payments.push({ id: payId, companyId: activeCompanyId, date: payDate, amount: payAmt, note: payNote });

        if (document.getElementById('pay-sync-fin').checked) {
          const accId = document.getElementById('pay-fin-account').value;
          const comp = state.companies.find(c => c.id === activeCompanyId);
          if (!state.finance) state.finance = { accounts: [], transactions: [], goals: [], investments: [] };
          state.finance.transactions.push({
            id: `tx_pay_${payId}`,
            type: 'income',
            date: payDate,
            desc: `Salário · ${comp ? comp.name : 'Empresa'}${payNote ? ' (' + payNote + ')' : ''}`,
            amount: payAmt,
            category: 'Outros',
            accountId: accId,
            linkedPaymentId: payId
          });
        }

        saveState();
        closeModal('modal-payment');
        renderPaymentsTab();
        showToast('Pagamento registrado!', 'success');
      });

      // Exports & Print
      document.getElementById('btn-export-company-xlsx').addEventListener('click', () => {
        const comp = state.companies.find(c => c.id === activeCompanyId);
        if (comp) exportExcel([comp], viewDate, `relatorio_${comp.name.toLowerCase().replace(/\s+/g, '_')}.xlsx`);
      });

      document.getElementById('btn-export-general-xlsx').addEventListener('click', () => {
        const filterId = document.getElementById('gen-company-filter').value;
        const list = filterId === 'all' ? state.companies : state.companies.filter(c => c.id === filterId);
        exportExcel(list, genViewDate, 'relatorio_geral_empresas.xlsx');
      });

      document.getElementById('drawer-xlsx').addEventListener('click', () => {
        closeDrawer();
        exportExcel(state.companies, new Date(), 'relatorio_geral_empresas.xlsx');
      });

      document.getElementById('drawer-finance').addEventListener('click', () => {
        closeDrawer();
        renderFinanceModal();
        document.getElementById('modal-finance').classList.remove('hidden');
      });

      document.getElementById('form-add-dependent').addEventListener('submit', (e) => {
        e.preventDefault();
        state.dependents = state.dependents || [];
        state.dependents.push({
          id: `dep_${Date.now()}`,
          name: document.getElementById('dep-name').value.trim(),
          relation: document.getElementById('dep-relation').value
        });
        document.getElementById('dep-name').value = '';
        saveState();
        renderFinanceModal();
        showToast('Dependente adicionado!', 'success');
      });

      document.getElementById('form-add-expense').addEventListener('submit', (e) => {
        e.preventDefault();
        state.expenses = state.expenses || [];
        state.expenses.push({
          id: `exp_${Date.now()}`,
          name: document.getElementById('exp-name').value.trim(),
          category: document.getElementById('exp-category').value,
          amount: Number(document.getElementById('exp-amount').value) || 0
        });
        document.getElementById('exp-name').value = '';
        document.getElementById('exp-amount').value = '';
        saveState();
        renderFinanceModal();
        showToast('Despesa adicionada!', 'success');
      });

      document.getElementById('input-attach-payslip').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file || !activeCompanyId) return;
        const reader = new FileReader();
        reader.onload = async () => {
          await savePayslipRecord({
            id: `ps_${Date.now()}`,
            companyId: activeCompanyId,
            name: file.name,
            type: file.type,
            size: file.size,
            dataUrl: reader.result,
            createdAt: new Date().toISOString()
          });
          renderPayslipsList();
          showToast('Holerite anexado!', 'success');
        };
        reader.readAsDataURL(file);
        e.target.value = '';
      });

      document.addEventListener('click', async (e) => {
        const delDep = e.target.closest('[data-del-dep]');
        if (delDep) {
          state.dependents = (state.dependents || []).filter(d => d.id !== delDep.dataset.delDep);
          saveState(); renderFinanceModal(); return;
        }
        const delExp = e.target.closest('[data-del-exp]');
        if (delExp) {
          state.expenses = (state.expenses || []).filter(x => x.id !== delExp.dataset.delExp);
          saveState(); renderFinanceModal(); return;
        }
        const viewPs = e.target.closest('[data-view-payslip]');
        if (viewPs) {
          const items = await listPayslipsByCompany(activeCompanyId);
          const item = items.find(x => x.id === viewPs.dataset.viewPayslip);
          if (!item) return;
          document.getElementById('payslip-preview-title').textContent = item.name;
          const footer = document.getElementById('payslip-preview-footer');
          if (footer) footer.classList.add('hidden');
          const body = document.getElementById('payslip-preview-body');
          if ((item.type || '').startsWith('image/')) {
            body.innerHTML = `<img src="${item.dataUrl}" alt="${esc(item.name)}" class="max-w-full max-h-[70vh] rounded-xl object-contain" />`;
          } else {
            body.innerHTML = `<div class="text-center space-y-3 py-6"><p class="text-xs text-slate-600">Arquivo PDF anexado: <strong>${esc(item.name)}</strong></p><a href="${item.dataUrl}" download="${esc(item.name)}" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">Baixar PDF</a></div>`;
          }
          document.getElementById('modal-payslip-preview').classList.remove('hidden');
          return;
        }
        const delPs = e.target.closest('[data-del-payslip]');
        if (delPs) {
          const id = delPs.dataset.delPayslip;
          openConfirm('Excluir holerite', 'Deseja remover este holerite anexado?', async () => {
            await deletePayslipById(id);
            renderPayslipsList();
            showToast('Holerite removido.');
          });
        }
      });

      document.getElementById('btn-export-company-csv').addEventListener('click', () => {
        const comp = state.companies.find(c => c.id === activeCompanyId);
        if (comp) exportCsv([comp], viewDate, `relatorio_${comp.name.toLowerCase().replace(/\s+/g, '_')}.csv`);
      });
      document.getElementById('btn-print-company-report').addEventListener('click', () => window.print());

      document.getElementById('btn-export-general-csv').addEventListener('click', () => {
        const filterId = document.getElementById('gen-company-filter').value;
        const list = filterId === 'all' ? state.companies : state.companies.filter(c => c.id === filterId);
        exportCsv(list, genViewDate, 'relatorio_geral_empresas.csv');
      });
      document.getElementById('btn-print-general-report').addEventListener('click', () => window.print());

      // Backup & Restore
      document.getElementById('btn-load-demo-data').addEventListener('click', () => {
        openConfirm('Carregar dados de exemplo', 'Isso substituirá os dados atuais por empresas, registros e finanças de exemplo para teste. Continuar?', () => {
          state = getDemoState();
          saveState();
          applyTheme();
          closeModal('modal-general-settings');
          renderHome();
          renderDashboard();
          showToast('Dados de demonstração carregados!', 'success');
        });
      });

      document.getElementById('btn-reset-finance-data').addEventListener('click', () => {
        openConfirm('Zerar Finanças', 'Isso apagará todas as contas, lançamentos, investimentos, metas e despesas fixas. Continuar?', () => {
          state.finance = { accounts: [], transactions: [], investments: [], goals: [] };
          state.expenses = [];
          saveState();
          closeModal('modal-general-settings');
          if (!document.getElementById('view-finance-hub').classList.contains('hidden')) renderFinanceHub();
          showToast('Dados de Finanças zerados!', 'success');
        });
      });

      // ==================== BACKUP UNIFICADO CRIPTOGRAFADO (.MHBK) ====================
      const MHBK_MAGIC = 'MHBK1';

      function askEncryptedBackupPass(isCreate, onRun) {
        document.getElementById('enc-pass-title').textContent = isCreate ? 'Criar Backup Criptografado' : 'Restaurar Backup Criptografado';
        document.getElementById('enc-pass-help').textContent = isCreate
          ? 'Use 8 ou mais caracteres. Sem essa senha não é possível recuperar o arquivo.'
          : 'Digite a senha usada ao gerar este backup (.mhbk).';
        document.getElementById('enc-pass-2-wrap').classList.toggle('hidden', !isCreate);
        document.getElementById('enc-pass-1').value = '';
        document.getElementById('enc-pass-2').value = '';
        document.getElementById('enc-pass-msg').textContent = '';
        document.getElementById('btn-enc-pass-ok').disabled = false;

        document.getElementById('btn-enc-pass-ok').onclick = async () => {
          const p1 = document.getElementById('enc-pass-1').value;
          const p2 = document.getElementById('enc-pass-2').value;
          if (isCreate && p1.length < 8) { document.getElementById('enc-pass-msg').textContent = 'A senha precisa ter 8+ caracteres.'; return; }
          if (isCreate && p1 !== p2) { document.getElementById('enc-pass-msg').textContent = 'As senhas não conferem.'; return; }
          document.getElementById('btn-enc-pass-ok').disabled = true;
          document.getElementById('enc-pass-msg').textContent = 'Processando...';
          try {
            await onRun(p1);
            closeModal('modal-enc-pass');
          } catch (err) {
            document.getElementById('btn-enc-pass-ok').disabled = false;
            document.getElementById('enc-pass-msg').textContent = isCreate ? 'Erro ao gerar backup.' : 'Senha incorreta ou arquivo inválido.';
          }
        };
        document.getElementById('modal-enc-pass').classList.remove('hidden');
      }

      async function createUnifiedEncryptedBackup(pass) {
        const allDocs = await docsTx('readonly', s => s.getAll()) || [];
        let allPayslips = [];
        try {
          const db = await openPayslipDB();
          allPayslips = await new Promise((res, rej) => {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).getAll();
            req.onsuccess = () => res(req.result || []);
            req.onerror = rej;
          });
        } catch (e) { allPayslips = memoryPayslipsFallback || []; }

        const blobs = [];
        const docMeta = allDocs.map(r => ({
          ...r,
          pages: Array.from(r.pages || [], b => { if (!b) return 0; blobs.push(b); return b.size; })
        }));

        const payload = { state, payslips: allPayslips, docs: docMeta };
        const jsonBytes = te.encode(JSON.stringify(payload));
        const rawBuf = await new Blob([new Uint32Array([jsonBytes.length]), jsonBytes, ...blobs]).arrayBuffer();
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveAesKey(pass, salt), rawBuf);
        const fileBlob = new Blob([MHBK_MAGIC, salt, iv, cipher], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(fileBlob);
        const a = document.createElement('a');
        a.href = url; a.download = `meu-hub-backup_${new Date().toISOString().slice(0, 10)}.mhbk`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast('Backup criptografado salvo!', 'success');
      }

      async function restoreUnifiedEncryptedBackup(file, pass) {
        const buf = new Uint8Array(await file.arrayBuffer());
        if (td.decode(buf.slice(0, 5)) !== MHBK_MAGIC) throw new Error('formato');
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(21, 33) }, await deriveAesKey(pass, buf.slice(5, 21)), buf.slice(33));
        const jsonLen = new DataView(plain).getUint32(0, true);
        const info = JSON.parse(td.decode(plain.slice(4, 4 + jsonLen)));
        let pos = 4 + jsonLen;

        if (info.state && Array.isArray(info.state.companies)) {
          state = info.state;
          saveState();
        }
        if (Array.isArray(info.payslips)) {
          for (const ps of info.payslips) await savePayslipRecord(ps);
        }
        if (Array.isArray(info.docs)) {
          for (const d of info.docs) {
            const pages = (d.pages || []).map(sz => {
              if (!sz) return null;
              const b = new Blob([plain.slice(pos, pos + sz)], { type: 'image/jpeg' });
              pos += sz;
              return b;
            });
            const rec = { ...d, pages };
            memoryDocsFallback = [...memoryDocsFallback.filter(x => x.id !== rec.id), rec];
            await docsTx('readwrite', s => s.put(rec));
          }
        }
        applyTheme();
        renderHome();
        if (!document.getElementById('view-finance-hub').classList.contains('hidden')) renderFinanceHub();
        if (!document.getElementById('view-docs-hub').classList.contains('hidden')) loadAndRenderDocs();
        showToast('Backup completo restaurado!', 'success');
      }

      document.getElementById('btn-export-enc-backup').addEventListener('click', () => {
        askEncryptedBackupPass(true, createUnifiedEncryptedBackup);
      });
      document.getElementById('input-restore-enc-backup').addEventListener('change', (e) => {
        const f = e.target.files[0]; e.target.value = '';
        if (f) askEncryptedBackupPass(false, (p) => restoreUnifiedEncryptedBackup(f, p));
      });

      document.getElementById('btn-export-backup').addEventListener('click', () => {
        downloadFile(`backup_meu_ponto_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state, null, 2), 'application/json');
        showToast('Backup baixado!', 'success');
      });

      document.getElementById('input-restore-backup').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            if (!parsed || !Array.isArray(parsed.companies)) throw new Error('Formato inválido');
            openConfirm('Restaurar backup', 'Isso substituirá os dados atuais pelos dados do arquivo. Continuar?', () => {
              state = parsed;
              saveState();
              closeModal('modal-general-settings');
              renderHome();
              showToast('Backup restaurado com sucesso!', 'success');
            });
          } catch (err) {
            showToast('Arquivo de backup inválido.', 'error');
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });

      // Custom Confirm Modal Handlers
      document.getElementById('btn-confirm-cancel').addEventListener('click', () => {
        confirmCallback = null;
        closeModal('modal-confirm');
      });
      document.getElementById('btn-confirm-ok').addEventListener('click', () => {
        const cb = confirmCallback;
        confirmCallback = null;
        closeModal('modal-confirm');
        if (cb) cb();
      });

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
        ['resumo', 'categorias', 'investimentos', 'metas'].forEach(t => {
          document.getElementById(`fin-tab-${t}`).classList.toggle('hidden', t !== tab);
        });
        if (tab === 'categorias') renderFinCategories();
        if (tab === 'investimentos') renderFinInvestments();
        if (tab === 'metas') renderFinGoals();
      }

      function renderFinanceHub() {
        const fin = state.finance || { accounts: [], transactions: [], goals: [] };
        const mainCurrency = state.companies[0] ? state.companies[0].currency : '¥';
        document.getElementById('fin-month-label').textContent = finViewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

        const y = finViewDate.getFullYear();
        const m = String(finViewDate.getMonth() + 1).padStart(2, '0');
        const ymPrefix = `${y}-${m}`;

        // Ponto income (either estimated gross or received payments)
        const srcMode = document.getElementById('fin-ponto-source').value;
        let pontoIncome = 0;
        if (srcMode === 'received') {
          state.payments.filter(p => p.date.startsWith(ymPrefix)).forEach(p => { pontoIncome += Number(p.amount) || 0; });
        } else {
          state.companies.forEach(comp => {
            const allRecs = getCompanyRecordsForPeriod(comp.id, finViewDate);
            const hasAbs = allRecs.some(r => r.dayType === 'absence');
            const recs = allRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
            recs.forEach(r => { pontoIncome += calculateRecordMetrics(r, comp).gross; });
            pontoIncome += getMonthlyBonuses(comp, recs.length, hasAbs);
          });
        }

        const monthTxs = (fin.transactions || []).filter(t => t.date.startsWith(ymPrefix)).sort((a, b) => b.date.localeCompare(a.date));
        let extraIncome = 0;
        let varExpense = 0;
        monthTxs.forEach(t => {
          if (t.type === 'income') {
            if (!t.linkedPaymentId) extraIncome += Number(t.amount) || 0;
          } else if (t.type === 'expense') {
            varExpense += Number(t.amount) || 0;
          }
        });
        const fixedExpense = (state.expenses || []).reduce((acc, x) => acc + (Number(x.amount) || 0), 0);

        const totalIncome = pontoIncome + extraIncome;
        const totalExpense = varExpense + fixedExpense;
        const balance = totalIncome - totalExpense;

        document.getElementById('fin-stat-income').textContent = formatCurrency(totalIncome, mainCurrency);
        document.getElementById('fin-stat-expense').textContent = formatCurrency(totalExpense, mainCurrency);
        const balEl = document.getElementById('fin-stat-balance');
        balEl.textContent = formatCurrency(balance, mainCurrency);
        balEl.className = `text-base font-extrabold mt-0.5 tabular-nums truncate ${balance >= 0 ? 'text-emerald-600' : 'text-rose-600'}`;

        const expPct = totalIncome > 0 ? Math.round((totalExpense / totalIncome) * 100) : 0;
        document.getElementById('fin-stat-expense-pct').textContent = `${expPct}%`;
        const totalInvested = (fin.investments || []).reduce((acc, inv) => acc + (Number(inv.amount) || 0), 0);
        document.getElementById('fin-stat-invested').textContent = formatCurrency(totalInvested, mainCurrency);

        // Accounts
        document.getElementById('fin-accounts-grid').innerHTML = (fin.accounts || []).map(acc => {
          let accBal = Number(acc.balance) || 0;
          (fin.transactions || []).forEach(t => {
            if (t.accountId === acc.id) accBal += t.type === 'income' ? (Number(t.amount) || 0) : -(Number(t.amount) || 0);
            if (t.type === 'transfer' && t.toAccountId === acc.id) accBal += (Number(t.amount) || 0);
          });
          return `<div class="bg-white border border-slate-200 rounded-xl p-2.5 flex items-start justify-between gap-1">
            <button type="button" data-edit-account="${acc.id}" class="text-left min-w-0 flex-1">
              <p class="text-[11px] text-slate-500 truncate">${esc(acc.name)}</p>
              <p class="text-xs font-bold text-slate-900 mt-0.5 tabular-nums">${formatCurrency(accBal, mainCurrency)}</p>
            </button>
            <button type="button" data-del-account="${acc.id}" title="Excluir conta" aria-label="Excluir conta" class="p-1 text-slate-400 hover:text-rose-600 rounded-lg shrink-0">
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
              return `<div class="bg-white border border-slate-200 rounded-2xl p-3 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <p class="font-bold text-slate-900 text-xs truncate">${esc(t.desc)}</p>
                  <p class="text-[11px] text-slate-500">${new Date(t.date + 'T12:00:00').toLocaleDateString('pt-BR')} · ${isTr ? 'Transferência' : esc(t.category)}</p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <span class="font-bold text-xs tabular-nums ${isTr ? 'text-indigo-600' : (isInc ? 'text-emerald-600' : 'text-rose-600')}">${isTr ? '⇄ ' : (isInc ? '+' : '-')}${formatCurrency(t.amount, mainCurrency)}</span>
                  <button type="button" data-del-tx="${t.id}" class="p-1.5 text-slate-400 hover:text-rose-600"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
              </div>`;
            }).join('');

        if (activeFinTab === 'categorias') renderFinCategories();
        if (activeFinTab === 'investimentos') renderFinInvestments();
        if (activeFinTab === 'metas') renderFinGoals();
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
        const invs = (state.finance && state.finance.investments) ? state.finance.investments : [];
        const mainCurrency = state.companies[0] ? state.companies[0].currency : '¥';
        let totalAmt = 0;
        let estAnnualReturn = 0;
        const typeMap = {};
        invs.forEach(inv => {
          const amt = Number(inv.amount) || 0;
          const rate = Number(inv.rate) || 0;
          totalAmt += amt;
          estAnnualReturn += amt * (rate / 100);
          typeMap[inv.type] = (typeMap[inv.type] || 0) + amt;
        });

        document.getElementById('fin-inv-summary-cards').innerHTML = `
          <div class="bg-indigo-50 border border-indigo-200 rounded-xl p-2.5"><p class="text-[10px] text-indigo-700">Investido</p><p class="text-xs font-extrabold text-indigo-700 mt-0.5 tabular-nums truncate">${formatCurrency(totalAmt, mainCurrency)}</p></div>
          <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5"><p class="text-[10px] text-emerald-700">Rend. / mês</p><p class="text-xs font-extrabold text-emerald-700 mt-0.5 tabular-nums truncate">+${formatCurrency(estAnnualReturn / 12, mainCurrency)}</p></div>
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-2.5"><p class="text-[10px] text-slate-500">Rend. / ano</p><p class="text-xs font-extrabold text-slate-900 mt-0.5 tabular-nums truncate">+${formatCurrency(estAnnualReturn, mainCurrency)}</p></div>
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
          : invs.map(inv => `
              <div class="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <p class="font-bold text-slate-900 text-sm truncate">${esc(inv.name)}</p>
                  <p class="text-[11px] text-slate-500">${esc(inv.type)} · ${inv.rate}% ao ano</p>
                  <button type="button" data-add-inv-deposit="${inv.id}" class="text-[11px] font-semibold text-indigo-600 hover:underline mt-1">+ Aportar 10.000</button>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <span class="font-bold text-slate-900 text-sm tabular-nums">${formatCurrency(inv.amount, mainCurrency)}</span>
                  <button type="button" data-del-inv="${inv.id}" class="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                </div>
              </div>
            `).join('');
        lucide.createIcons();
      }

      document.getElementById('btn-open-add-investment').addEventListener('click', () => {
        document.getElementById('inv-name').value = '';
        document.getElementById('inv-amount').value = '';
        document.getElementById('inv-rate').value = '6';
        document.getElementById('modal-investment').classList.remove('hidden');
      });

      document.getElementById('form-investment').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!state.finance) state.finance = { accounts: [], transactions: [], goals: [], investments: [] };
        if (!Array.isArray(state.finance.investments)) state.finance.investments = [];
        state.finance.investments.push({
          id: `inv_${Date.now()}`,
          name: document.getElementById('inv-name').value.trim(),
          type: document.getElementById('inv-type').value,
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
          if (inv) { inv.amount = (Number(inv.amount) || 0) + 10000; saveState(); renderFinInvestments(); renderFinanceHub(); showToast('Aporte registrado!', 'success'); }
        }
      });

      function renderFinGoals() {
        const goals = (state.finance && state.finance.goals) ? state.finance.goals : [];
        const mainCurrency = state.companies[0] ? state.companies[0].currency : '¥';
        document.getElementById('fin-goals-list').innerHTML = goals.length === 0
          ? '<p class="text-center py-6 text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">Nenhuma meta cadastrada.</p>'
          : goals.map(g => {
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
                        <span class="font-bold text-emerald-600 tabular-nums">+${formatCurrency(d.amount, mainCurrency)}</span>
                        <button type="button" data-del-goal-dep="${g.id}:${d.id}" class="text-slate-400 hover:text-rose-600 p-0.5" title="Remover depósito"><i data-lucide="x" class="w-3 h-3"></i></button>
                      </div>
                    </div>
                  `).join('');
              const planHtml = computeGoalPlanHtml(g, mainCurrency);
              return `<div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <p class="font-bold text-slate-900 text-sm truncate">${esc(g.name)}</p>
                  <div class="flex items-center gap-1 shrink-0">
                    <button type="button" data-edit-goal="${g.id}" title="Editar meta" class="text-slate-400 hover:text-indigo-600 p-1"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                    <button type="button" data-del-goal="${g.id}" title="Excluir meta" class="text-rose-500 p-1"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                  </div>
                </div>
                <div class="flex justify-between text-xs text-slate-500">
                  <span>${formatCurrency(g.saved, mainCurrency)} / ${formatCurrency(g.target, mainCurrency)}</span>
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
      document.getElementById('btn-fin-open-drawer').addEventListener('click', openDrawer);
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
        showToast('Categoria adicionada!', 'success');
      });

      document.getElementById('btn-add-transaction-top').addEventListener('click', () => {
        document.getElementById('tx-date').value = new Date().toISOString().slice(0, 10);
        document.getElementById('tx-desc').value = '';
        document.getElementById('tx-amount').value = '';
        document.getElementById('tx-installments').value = '1';
        document.getElementById('tx-new-cat-box').classList.add('hidden');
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
        if (type === 'transfer' && accId === toAccId) {
          showToast('Escolha contas diferentes para transferir.', 'warning');
          return;
        }
        const nInst = type === 'transfer' ? 1 : Math.max(1, Number(document.getElementById('tx-installments').value) || 1);
        const baseDate = new Date(document.getElementById('tx-date').value + 'T12:00:00');
        const totalAmt = Number(document.getElementById('tx-amount').value) || 0;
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
            category: type === 'transfer' ? 'Transferência' : document.getElementById('tx-category').value,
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
        document.getElementById('modal-account').classList.remove('hidden');
      });
      document.getElementById('form-account').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!state.finance) state.finance = { accounts: [], transactions: [], goals: [], investments: [] };
        const id = document.getElementById('acc-id').value;
        const payload = { id: id || `acc_${Date.now()}`, name: document.getElementById('acc-name').value.trim(), balance: Number(document.getElementById('acc-balance').value) || 0 };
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
        const curr = state.companies[0] ? state.companies[0].currency : '¥';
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
          }
          showToast('Meta atualizada!', 'success');
        } else {
          const todayStr = new Date().toISOString().slice(0, 10);
          state.finance.goals.push({
            id: `g_${Date.now()}`,
            name: gName,
            target: targetVal,
            saved: initSaved,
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

      // ==================== DOCUMENTS / SCANNER ENGINE (ETAPA 1) ====================
      const DOCS_DB_NAME = 'meu_ponto_docs_db';
      const DOCS_STORE = 'docs';
      const SCAN_SIZE = { a4: [1654, 2339], a5: [1165, 1654], card: [1348, 850] };
      const DOC_BASE_CATS = ['Pessoais', 'Holerites', 'Saúde', 'Casa', 'Contas', 'Banco', 'Outros'];
      const DOC_MODE_NAMES = { a4: 'Folha A4', a5: 'Folha A5', card: 'Cartão' };
      const TRASH_DAYS_MS = 30 * 864e5;

      let scanMode = 'a4';
      let scanDocsSession = { a4: [], a5: [], card: [] };
      let scanSesId = {};
      let scanSides = 2;
      let scanQueue = [];
      let scanSlot = null;
      let scanSrc = null;
      let scanPts = [];
      let scanFilter = 'magic';
      let scanStream = null;
      let scanCamId = 0;
      let scanBox = null;
      let scanFromCam = false;
      let scanBusy = false;
      let scanScale = 1;
      let scanDrag = -1;

      let docAll = [];
      let docActiveCat = 'Todos';
      let docViewerRec = null;
      let activeManageDocId = null;
      let docViewerPageIdx = 0;
      let docViewerUrl = null;
      let docThumbUrls = [];
      let memoryDocsFallback = [];

      function openDocsDB() {
        return new Promise((resolve, reject) => {
          if (!window.indexedDB) return reject(new Error('No IDB'));
          const req = indexedDB.open(DOCS_DB_NAME, 1);
          req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains(DOCS_STORE)) {
              req.result.createObjectStore(DOCS_STORE, { keyPath: 'id' });
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      }

      async function docsTx(modeStr, fn) {
        try {
          const db = await openDocsDB();
          return await new Promise((res, rej) => {
            const t = db.transaction(DOCS_STORE, modeStr);
            const r = fn(t.objectStore(DOCS_STORE));
            t.oncomplete = () => res(r.result);
            t.onerror = t.onabort = () => rej(t.error);
          });
        } catch (e) {
          if (modeStr === 'readonly') return memoryDocsFallback;
          return null;
        }
      }

      function mkCanvas(w, h) {
        return Object.assign(document.createElement('canvas'), { width: w, height: h });
      }

      function docStamp() {
        return new Date().toLocaleString('sv').replace(/\D/g, '');
      }

      function docDateBR(s) {
        return `${s.slice(6, 8)}/${s.slice(4, 6)}/${s.slice(0, 4)}`;
      }

      function docNameOf(r) {
        return r.name || `${DOC_MODE_NAMES[r.mode] || 'Doc'} ${docDateBR(r.session)}`;
      }

      function docDaysTo(v) {
        const [a, m, d] = v.split('-').map(Number);
        const h = new Date();
        return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(h.getFullYear(), h.getMonth(), h.getDate())) / 864e5);
      }

      function docValText(v) {
        const d = docDaysTo(v);
        const br = v.split('-').reverse().join('/');
        return d < 0 ? `Vencido em ${br}` : d === 0 ? 'Vence hoje' : d <= 30 ? `Vence em ${d} dia(s) (${br})` : `Válido até ${br}`;
      }

      function openDocsHub() {
        showMainView('view-docs-hub');
        updateGreetings();
        loadAndRenderDocs();
      }

      async function loadAndRenderDocs() {
        try {
          const all = await docsTx('readonly', s => s.getAll());
          docAll = Array.isArray(all) ? all : memoryDocsFallback;
        } catch (e) {
          docAll = memoryDocsFallback;
        }
        docAll.sort((a, b) => (b.session || '').localeCompare(a.session || ''));
        renderDocsHub();
      }

      function renderDocsHub() {
        const cats = ['Todos', '★ Favoritos', '⚠ Vencidos', ...DOC_BASE_CATS, 'Lixeira'];
        if (!cats.includes(docActiveCat)) docActiveCat = 'Todos';
        document.getElementById('doc-category-chips').innerHTML = cats.map(c => `
          <button type="button" data-doc-cat="${c}" class="px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition ${c === docActiveCat ? 'bg-indigo-600 text-white accent-bg' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'}">${c}</button>
        `).join('');

        // Validity alerts
        const isDocExpiredOrSoon = r => Boolean(r.expired) || (Boolean(r.val) && docDaysTo(r.val) <= 30);
        const expiring = docAll.filter(r => !r.del && isDocExpiredOrSoon(r)).sort((a, b) => (a.val || '0000').localeCompare(b.val || '0000'));
        const vencBanner = document.getElementById('doc-venc-banner');
        if (expiring.length > 0) {
          vencBanner.classList.remove('hidden');
          document.getElementById('doc-venc-list').innerHTML = expiring.map(r => `
            <button type="button" data-open-doc="${r.id}" class="block w-full text-left font-semibold text-rose-700 hover:underline">${esc(docNameOf(r))}: ${r.expired ? 'Documento vencido' : docValText(r.val)}</button>
          `).join('');
        } else {
          vencBanner.classList.add('hidden');
        }

        const q = (document.getElementById('doc-search-input').value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const isTrash = docActiveCat === 'Lixeira';
        const filtered = docAll.filter(r => {
          if (Boolean(r.del) !== isTrash) return false;
          if (!isTrash && docActiveCat !== 'Todos') {
            if (docActiveCat === '★ Favoritos' && !r.fav) return false;
            else if (docActiveCat === '⚠ Vencidos' && !(r.expired || (r.val && docDaysTo(r.val) < 0))) return false;
            else if (docActiveCat !== '★ Favoritos' && docActiveCat !== '⚠ Vencidos' && (r.cat || 'Outros') !== docActiveCat) return false;
          }
          const nm = docNameOf(r).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          const tx = (r.texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          return nm.includes(q) || tx.replace(/\s/g, '').includes(q.replace(/\s/g, ''));
        });
        filtered.sort((a, b) => isTrash ? (b.del - a.del) : ((b.fav ? 1 : 0) - (a.fav ? 1 : 0)));

        docThumbUrls.forEach(u => URL.revokeObjectURL(u));
        docThumbUrls = [];
        const grid = document.getElementById('doc-cards-grid');

        if (filtered.length === 0) {
          grid.innerHTML = `<div class="col-span-2 text-center py-10 px-4 bg-white rounded-2xl border border-slate-200 text-xs text-slate-500">${isTrash ? 'A lixeira está vazia.' : 'Nenhum documento aqui ainda. Toque no botão da câmera para digitalizar.'}</div>`;
          lucide.createIcons();
          return;
        }

        grid.innerHTML = filtered.map(r => {
          const firstBlob = (r.pages || []).find(Boolean);
          const thumbUrl = firstBlob ? URL.createObjectURL(firstBlob) : '';
          if (thumbUrl) docThumbUrls.push(thumbUrl);
          const valWarn = !isTrash && (r.expired || (r.val && docDaysTo(r.val) <= 30));
          const valWarnTxt = r.expired ? 'Documento vencido' : (r.val ? docValText(r.val) : '');
          const pageCount = (r.pages || []).filter(Boolean).length;

          return `<div class="bg-white rounded-2xl border border-slate-200 p-2.5 flex flex-col gap-2 shadow-xs hover:shadow-md transition relative">
            <button type="button" data-open-doc="${r.id}" class="w-full text-left space-y-2">
              <div class="aspect-[4/3] w-full rounded-xl bg-slate-100 overflow-hidden border border-slate-200 flex items-center justify-center">
                ${thumbUrl ? `<img src="${thumbUrl}" alt="${esc(docNameOf(r))}" class="w-full h-full object-cover" />` : '<i data-lucide="file-text" class="w-6 h-6 text-slate-400"></i>'}
              </div>
              <div>
                <p class="font-bold text-slate-900 text-xs truncate">${esc(docNameOf(r))}</p>
                <p class="text-[10px] text-slate-500">${r.cat || 'Outros'} · ${pageCount} pág.</p>
                ${valWarn ? `<p class="text-[10px] font-bold text-rose-600 mt-0.5">${valWarnTxt}</p>` : (r.indet ? '<p class="text-[10px] font-semibold text-emerald-600 mt-0.5">Validade indeterminada</p>' : '')}
              </div>
            </button>
            ${isTrash
              ? `<div class="grid grid-cols-2 gap-1 pt-1 border-t border-slate-100">
                  <button type="button" data-doc-restore="${r.id}" class="py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-[10px] font-bold">Restaurar</button>
                  <button type="button" data-doc-purge="${r.id}" class="py-1.5 rounded-lg bg-rose-50 text-rose-600 text-[10px] font-bold">Apagar</button>
                </div>`
              : `<button type="button" data-doc-fav="${r.id}" class="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-white/90 shadow ${r.fav ? 'text-amber-500' : 'text-slate-400'}" title="Favoritar">
                  <i data-lucide="star" class="w-3.5 h-3.5"></i>
                </button>`}
          </div>`;
        }).join('');
        lucide.createIcons();
      }

      // Camera & Capture
      function closeScanCamera() {
        scanCamId++;
        if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; }
        document.getElementById('modal-doc-camera').classList.add('hidden');
      }

      function layoutScanFrame() {
        const v = document.getElementById('scan-video');
        const W = v.videoWidth, H = v.videoHeight;
        if (!W || !H) return;
        const r = scanMode === 'card' ? 1.586 : 1 / 1.414;
        const w = Math.min(W * 0.86, H * 0.84 * r);
        const h = w / r;
        scanBox = { x: (W - w) / 2, y: (H - h) / 2, w, h };
        Object.assign(document.getElementById('scan-frame').style, {
          width: (w / W * 100) + '%',
          height: (h / H * 100) + '%'
        });
      }

      async function openScanCamera(slotIdx) {
        scanSlot = slotIdx;
        closeScanCamera();
        const id = scanCamId;
        const v = document.getElementById('scan-video');
        const isCard = scanMode === 'card';
        document.getElementById('scan-cam-title').textContent = isCard ? `Fotografando: ${['Frente', 'Verso'][slotIdx]}` : `Fotografando: Folha ${slotIdx + 1}`;
        document.getElementById('scan-cam-hint').textContent = isCard ? 'Encaixe o cartão deitado dentro da moldura.' : 'Encaixe a folha em pé dentro da moldura.';
        document.getElementById('btn-scan-cam-close').textContent = !isCard && slotIdx > 0 ? 'Concluir' : 'Cancelar';
        document.getElementById('btn-scan-shot').disabled = true;
        document.getElementById('modal-doc-camera').classList.remove('hidden');

        try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('No camera API');
          const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } } });
          if (id !== scanCamId) { s.getTracks().forEach(t => t.stop()); return; }
          scanStream = s;
          v.srcObject = s;
          await v.play();
          layoutScanFrame();
          document.getElementById('btn-scan-shot').disabled = false;
        } catch (e) {
          if (id !== scanCamId) return;
          closeScanCamera();
          showToast('Câmera indisponível aqui. Selecione uma foto da galeria.', 'info');
          document.getElementById('scan-file-cam-fallback').click();
        }
      }

      function takeScanShot() {
        const v = document.getElementById('scan-video');
        layoutScanFrame();
        if (!scanBox) return;
        const mx = Math.min(scanBox.x, scanBox.w * 0.08);
        const my = Math.min(scanBox.y, scanBox.h * 0.12);
        const c = mkCanvas(Math.round(scanBox.w + 2 * mx), Math.round(scanBox.h + 2 * my));
        c.getContext('2d').drawImage(v, scanBox.x - mx, scanBox.y - my, c.width, c.height, 0, 0, c.width, c.height);
        const i = scanSlot;
        closeScanCamera();
        scanSlot = i;
        scanFromCam = true;
        scanSrc = c;
        scanPts = [[mx, my], [mx + scanBox.w, my], [mx + scanBox.w, my + scanBox.h], [mx, my + scanBox.h]];
        openScanEditor();
      }

      // Edge Detection (Otsu) + Magnifier + Homography + Filters
      function scanInset() {
        const w = scanSrc.width, h = scanSrc.height, a = w * 0.06, b = h * 0.06;
        return [[a, b], [w - a, b], [w - a, h - b], [a, h - b]];
      }

      function detectScanEdges() {
        const k = 300 / Math.max(scanSrc.width, scanSrc.height);
        const w = Math.round(scanSrc.width * k), h = Math.round(scanSrc.height * k);
        const c = mkCanvas(w, h), x = c.getContext('2d');
        x.drawImage(scanSrc, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h), hs = Array(256).fill(0);
        let sum = 0;
        const bd = [[], [], []];
        for (let i = 0; i < g.length; i++) {
          const a = i % w, y = (i / w) | 0;
          if (a < 3 || y < 3 || a > w - 4 || y > h - 4) for (let j = 0; j < 3; j++) bd[j].push(d[i * 4 + j]);
        }
        const fundo = bd.map(v => v.sort((p, q) => p - q)[v.length >> 1]);
        for (let i = 0; i < g.length; i++) {
          g[i] = Math.min(255, Math.hypot(d[i * 4] - fundo[0], d[i * 4 + 1] - fundo[1], d[i * 4 + 2] - fundo[2]));
          hs[g[i]]++; sum += g[i];
        }
        let n = 0, s = 0, best = 0, t = 128;
        for (let v = 0; v < 256; v++) {
          n += hs[v]; s += v * hs[v]; const m = g.length - n;
          if (!n || !m) continue;
          const q = n * m * (s / n - (sum - s) / m) ** 2;
          if (q > best) { best = q; t = v; }
        }
        t = Math.min(t, 60);
        const seen = new Uint8Array(w * h); let big = [];
        for (let i = 0; i < g.length; i++) {
          if (seen[i] || g[i] <= t) continue;
          const st = [i], reg = []; seen[i] = 1;
          while (st.length) {
            const p = st.pop(); reg.push(p); const px = p % w;
            for (const q of [px ? p - 1 : -1, px < w - 1 ? p + 1 : -1, p - w, p + w]) {
              if (q >= 0 && q < g.length && !seen[q] && g[q] > t) { seen[q] = 1; st.push(q); }
            }
          }
          if (reg.length > big.length) big = reg;
        }
        if (big.length < w * h * 0.12 || big.length > w * h * 0.96) return scanInset();
        const fs = [(a, b) => -a - b, (a, b) => a - b, (a, b) => a + b, (a, b) => b - a];
        return fs.map(f => {
          let m = -1e9, r;
          for (const p of big) { const a = p % w, b = (p / w) | 0, v = f(a, b); if (v > m) { m = v; r = [a / k, b / k]; } }
          return r;
        });
      }

      function drawScanCanvas() {
        const cv = document.getElementById('scan-cv');
        const maxW = Math.min(window.innerWidth - 32, 560), maxH = window.innerHeight * 0.54;
        scanScale = Math.min(maxW / scanSrc.width, maxH / scanSrc.height);
        cv.width = scanSrc.width * scanScale;
        cv.height = scanSrc.height * scanScale;
        const x = cv.getContext('2d');
        x.drawImage(scanSrc, 0, 0, cv.width, cv.height);
        x.strokeStyle = '#10b981'; x.lineWidth = 3; x.beginPath();
        scanPts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0] * scanScale, p[1] * scanScale));
        x.closePath(); x.stroke();
        for (const p of scanPts) {
          x.beginPath(); x.arc(p[0] * scanScale, p[1] * scanScale, 11, 0, 7);
          x.fillStyle = 'rgba(16,185,129,0.55)'; x.fill(); x.stroke();
        }
        document.querySelectorAll('#scan-filters [data-sf]').forEach(b => {
          const act = b.dataset.sf === scanFilter;
          b.classList.toggle('bg-indigo-600', act);
          b.classList.toggle('bg-white/10', !act);
        });
        if (scanDrag >= 0) drawScanMagnifier(x, cv);
      }

      function drawScanMagnifier(x, cv) {
        const [px, py] = scanPts[scanDrag];
        const r = Math.min(72, cv.width * 0.22, cv.height * 0.3), z = scanScale * 3;
        const cx = px * scanScale > cv.width / 2 ? r + 6 : cv.width - r - 6, cy = r + 6;
        x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip();
        x.fillStyle = '#000'; x.fillRect(cx - r, cy - r, r * 2, r * 2);
        x.translate(cx, cy); x.scale(z, z); x.translate(-px, -py); x.drawImage(scanSrc, 0, 0);
        x.strokeStyle = '#10b981'; x.lineWidth = 2 / z; x.beginPath();
        for (const j of [(scanDrag + 3) % 4, (scanDrag + 1) % 4]) { x.moveTo(px, py); x.lineTo(...scanPts[j]); }
        x.stroke(); x.restore();
        x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
        x.strokeStyle = '#f43f5e'; x.lineWidth = 1.5; x.beginPath();
        x.moveTo(cx - 14, cy); x.lineTo(cx + 14, cy); x.moveTo(cx, cy - 14); x.lineTo(cx, cy + 14); x.stroke();
      }

      function computeHomography(W, H, q) {
        const A = [];
        [[0, 0], [W, 0], [W, H], [0, H]].forEach(([u, v], i) => {
          const [x, y] = q[i];
          A.push([u, v, 1, 0, 0, 0, -u * x, -v * x, x], [0, 0, 0, u, v, 1, -u * y, -v * y, y]);
        });
        for (let c = 0; c < 8; c++) {
          let m = c;
          for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r;
          [A[c], A[m]] = [A[m], A[c]];
          for (let r = 0; r < 8; r++) if (r !== c) {
            const f = A[r][c] / A[c][c];
            for (let j = c; j < 9; j++) A[r][j] -= f * A[c][j];
          }
        }
        return A.map((r, i) => r[8] / r[i]);
      }

      function warpScanDocument() {
        const L = (a, b) => Math.hypot(scanPts[a][0] - scanPts[b][0], scanPts[a][1] - scanPts[b][1]);
        let [W, H] = SCAN_SIZE[scanMode];
        const wide = L(0, 1) + L(3, 2) > L(0, 3) + L(1, 2);
        if (wide !== W > H) [W, H] = [H, W];
        const h = computeHomography(W, H, scanPts), sw = scanSrc.width, sh = scanSrc.height;
        const s = scanSrc.getContext('2d').getImageData(0, 0, sw, sh).data;
        const c = mkCanvas(W, H), x = c.getContext('2d'), o = x.createImageData(W, H);
        for (let v = 0, i = 0; v < H; v++) for (let u = 0; u < W; u++, i += 4) {
          const z = h[6] * u + h[7] * v + 1;
          const X = Math.max(0, Math.min(sw - 1.001, (h[0] * u + h[1] * v + h[2]) / z));
          const Y = Math.max(0, Math.min(sh - 1.001, (h[3] * u + h[4] * v + h[5]) / z));
          const x0 = X | 0, y0 = Y | 0, a = X - x0, b = Y - y0, p = (y0 * sw + x0) * 4, q = p + sw * 4;
          for (let k = 0; k < 3; k++) o.data[i + k] = (s[p + k] * (1 - a) + s[p + 4 + k] * a) * (1 - b) + (s[q + k] * (1 - a) + s[q + 4 + k] * a) * b;
          o.data[i + 3] = 255;
        }
        if (scanFilter === 'beauty') beautifyScan(o);
        else if (scanFilter !== 'orig') enhanceScan(o);
        x.putImageData(o, 0, 0);
        return c;
      }

      function enhanceScan(o) {
        const { width: W, height: H, data: d } = o;
        const sm = mkCanvas(48, 64), sx = sm.getContext('2d'), tmp = mkCanvas(W, H);
        tmp.getContext('2d').putImageData(o, 0, 0);
        sx.drawImage(tmp, 0, 0, 48, 64);
        const a = sx.getImageData(0, 0, 48, 64), copy = a.data.slice();
        for (let y = 0; y < 64; y++) for (let x = 0; x < 48; x++) {
          let m = 0;
          for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
            const p = (Math.max(0, Math.min(63, y + j)) * 48 + Math.max(0, Math.min(47, x + i))) * 4;
            m = Math.max(m, (copy[p] * 3 + copy[p + 1] * 6 + copy[p + 2]) / 10);
          }
          const p = (y * 48 + x) * 4; a.data[p] = a.data[p + 1] = a.data[p + 2] = m;
        }
        sx.putImageData(a, 0, 0);
        const bg = mkCanvas(W, H), bx = bg.getContext('2d');
        bx.drawImage(sm, 0, 0, W, H);
        const l = bx.getImageData(0, 0, W, H).data;
        for (let i = 0; i < d.length; i += 4) {
          const gain = scanMode === 'card' ? 1 : 255 / Math.max(60, l[i]);
          for (let k = 0; k < 3; k++) d[i + k] = (d[i + k] * gain - 128) * 1.18 + 132;
          if (scanFilter !== 'magic') {
            let g = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
            if (scanFilter === 'bw') g = g > 165 ? 255 : 0;
            d[i] = d[i + 1] = d[i + 2] = g;
          }
        }
      }

      function beautifyScan(o) {
        const { width: W, height: H, data: d } = o, hs = Array(256).fill(0);
        const lum = i => (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
        for (let i = 0; i < d.length; i += 4) hs[lum(i) | 0]++;
        const pct = f => { let n = 0, v = 0; while (v < 255 && (n += hs[v]) < W * H * f) v++; return v; };
        const lo = Math.min(pct(0.01), 70), hi = Math.max(pct(0.97), 180);
        for (let i = 0; i < d.length; i += 4) {
          for (let k = 0; k < 3; k++) d[i + k] = (d[i + k] - lo) * 255 / (hi - lo);
          const g = lum(i);
          for (let k = 0; k < 3; k++) d[i + k] = g + (d[i + k] - g) * 1.12;
        }
      }

      function checkScanSharpness() {
        const xs = scanPts.map(p => p[0]), ys = scanPts.map(p => p[1]);
        const x0 = Math.max(0, Math.min(...xs)), y0 = Math.max(0, Math.min(...ys));
        const bw = Math.min(scanSrc.width, Math.max(...xs)) - x0, bh = Math.min(scanSrc.height, Math.max(...ys)) - y0;
        if (bw < 20 || bh < 20) { document.getElementById('scan-blur-alert').classList.add('hidden'); return; }
        const k = Math.min(1, 1200 / Math.max(bw, bh));
        const w = Math.max(3, Math.round(bw * k)), h = Math.max(3, Math.round(bh * k)), c = mkCanvas(w, h);
        c.getContext('2d').drawImage(scanSrc, x0, y0, bw, bh, 0, 0, w, h);
        const d = c.getContext('2d').getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
        for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
        const tons = Array.from(g).sort((a, b) => a - b);
        const contraste = tons[(tons.length * 0.995) | 0] - tons[(tons.length * 0.005) | 0];
        let blurry = false;
        if (contraste >= 40) {
          const mx = Math.round(w * 0.04) + 9, my = Math.round(h * 0.04) + 9;
          const dir = s => {
            const v = [];
            for (let y = my; y < h - my; y++) for (let a = mx; a < w - mx; a++) {
              const i = y * w + a, df = Math.abs(g[i + s] - g[i]);
              if (df < contraste * 0.04 || df < Math.abs(g[i] - g[i - s]) || df < Math.abs(g[i + 2 * s] - g[i + s])) continue;
              let lo = 255, hi = 0;
              for (let kk = -8; kk <= 8; kk++) { const q = g[i + kk * s]; if (q < lo) lo = q; if (q > hi) hi = q; }
              if (hi - lo > contraste * 0.2) v.push(df / (hi - lo));
            }
            if (v.length < 60) return null;
            v.sort((a, b) => a - b);
            return v[(v.length * 0.75) | 0];
          };
          const res = [dir(1), dir(w)].filter(n => n !== null);
          if (res.length && Math.min(...res) < 0.45) blurry = true;
        }
        document.getElementById('scan-blur-alert').classList.toggle('hidden', !blurry);
        document.getElementById('btn-scan-retake').classList.toggle('hidden', !scanFromCam);
      }

      function openScanEditor() {
        const curExisting = docAll.find(x => x.id === (activeManageDocId || `${scanMode}_${scanSesId[scanMode]}`));
        document.getElementById('scan-edit-name').value = curExisting && curExisting.name ? curExisting.name : '';
        document.getElementById('scan-edit-cat').value = curExisting && curExisting.cat ? curExisting.cat : 'Outros';
        document.getElementById('scan-edit-val').value = curExisting && curExisting.val ? curExisting.val : '';
        document.getElementById('scan-edit-expired').checked = Boolean(curExisting && curExisting.expired);
        document.getElementById('scan-edit-indet').checked = Boolean(curExisting && curExisting.indet);
        document.getElementById('scan-edit-val').disabled = Boolean(curExisting && curExisting.indet);
        document.getElementById('modal-doc-edit').classList.remove('hidden');
        document.getElementById('btn-scan-more').classList.toggle('hidden', !(scanMode !== 'card' && scanFromCam));
        document.getElementById('btn-scan-save').textContent = scanMode !== 'card' ? (scanQueue.length ? 'Salvar e continuar' : 'Concluir') : 'Salvar digitalização';
        drawScanCanvas();
        checkScanSharpness();
      }

      async function nextScanInQueue() {
        const f = scanQueue.shift();
        if (!f) {
          scanSlot = null;
          document.getElementById('modal-doc-edit').classList.add('hidden');
          loadAndRenderDocs();
          return;
        }
        const img = new Image(), u = URL.createObjectURL(f);
        img.src = u;
        try { await img.decode(); } catch (e) { URL.revokeObjectURL(u); showToast('Use uma imagem JPG ou PNG.', 'error'); return nextScanInQueue(); }
        const k = Math.min(1, 2800 / Math.max(img.width, img.height));
        scanSrc = mkCanvas(Math.round(img.width * k), Math.round(img.height * k));
        scanSrc.getContext('2d').drawImage(img, 0, 0, scanSrc.width, scanSrc.height);
        URL.revokeObjectURL(u);
        scanFromCam = false;
        scanPts = detectScanEdges();
        openScanEditor();
      }

      async function persistScanSession() {
        const m = scanMode, L = scanDocsSession[m];
        scanSesId[m] = scanSesId[m] || docStamp();
        const session = scanSesId[m], id = activeManageDocId || `${m}_${session}`;
        const pages = Array.from(L, p => p ? p.blob : null);
        const old = docAll.find(x => x.id === id);
        if (pages.some(Boolean)) {
          const edName = document.getElementById('scan-edit-name') ? document.getElementById('scan-edit-name').value.trim() : '';
          const edCat = document.getElementById('scan-edit-cat') ? document.getElementById('scan-edit-cat').value : 'Outros';
          const edVal = document.getElementById('scan-edit-val') ? document.getElementById('scan-edit-val').value : '';
          const edExp = document.getElementById('scan-edit-expired') ? document.getElementById('scan-edit-expired').checked : false;
          const edIndet = document.getElementById('scan-edit-indet') ? document.getElementById('scan-edit-indet').checked : false;
          const rec = {
            ...old,
            id,
            mode: m,
            session,
            pages,
            name: edName || (old && old.name ? old.name : ''),
            cat: edCat || (old && old.cat ? old.cat : 'Outros'),
            val: edIndet ? '' : (edVal || (old && old.val ? old.val : '')),
            indet: edIndet,
            expired: edIndet ? false : (edExp || (old && old.expired ? old.expired : false)),
            texto: old ? (old.texto || '') : ''
          };
          memoryDocsFallback = [...memoryDocsFallback.filter(x => x.id !== id), rec];
          await docsTx('readwrite', s => s.put(rec));
        } else if (old) {
          const rec = { ...old, del: Date.now() };
          memoryDocsFallback = [...memoryDocsFallback.filter(x => x.id !== id), rec];
          await docsTx('readwrite', s => s.put(rec));
          delete scanSesId[m];
        }
      }

      async function commitScan(more) {
        if (scanBusy) return;
        scanBusy = true;
        document.getElementById('btn-scan-save').textContent = 'Processando...';
        await new Promise(r => setTimeout(r, 40));
        try {
          const warped = warpScanDocument();
          const blob = await new Promise(r => warped.toBlob(r, 'image/jpeg', 0.92));
          const item = { blob, url: URL.createObjectURL(blob) };
          const L = scanDocsSession[scanMode];
          if (scanMode === 'card') {
            const idx = scanSlot !== null ? scanSlot : (scanSides === 2 && L[0] ? 1 : 0);
            if (L[idx]) URL.revokeObjectURL(L[idx].url);
            L[idx] = item;
            scanSlot = null;
          } else {
            L.push(item);
          }
          await persistScanSession();
          const again = scanFromCam && (scanMode === 'card' ? (scanSides === 2 && L[0] && !L[1]) : more === true);
          scanFromCam = false;
          await nextScanInQueue();
          if (again) openScanCamera(scanMode === 'card' ? 1 : L.length);
          else showToast('Documento digitalizado!', 'success');
        } catch (e) {
          showToast('Ajuste os cantos e tente novamente.', 'error');
        }
        scanBusy = false;
      }

      // Native PDF Generator (for Document Viewer & Card A4 Sheet)
      async function makeNativePdf(pgs) {
        const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
        const add = v => { const b = typeof v === 'string' ? enc.encode(v) : v; parts.push(b); len += b.length; };
        const obj = (n, ...v) => { offs[n] = len; add(n + ' 0 obj\n'); v.forEach(add); add('\nendobj\n'); };
        add('%PDF-1.4\n');
        obj(1, '<</Type/Catalog/Pages 2 0 R>>');
        obj(2, `<</Type/Pages/Kids[${pgs.map((p, i) => (3 + i * 3) + ' 0 R').join(' ')}]/Count ${pgs.length}>>`);
        for (let i = 0; i < pgs.length; i++) {
          const p = pgs[i], n = 3 + i * 3, jpg = new Uint8Array(await p.blob.arrayBuffer());
          const kFit = Math.min(p.pw / p.w, p.ph / p.h);
          const dw = (p.w * kFit).toFixed(2), dh = (p.h * kFit).toFixed(2);
          const dx = ((p.pw - dw) / 2).toFixed(2), dy = ((p.ph - dh) / 2).toFixed(2);
          const draw = `q ${dw} 0 0 ${dh} ${dx} ${dy} cm /I Do Q`;
          obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${p.pw} ${p.ph}]/Resources<</XObject<</I ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`);
          obj(n + 1, `<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`, jpg, '\nendstream');
          obj(n + 2, `<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
        }
        const start = len, total = offs.length;
        add(`xref\n0 ${total}\n0000000000 65535 f \n` + offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${total}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
        return new Blob(parts, { type: 'application/pdf' });
      }

      async function buildCardA4Sheet(blobs) {
        const px = mm => mm * 300 / 25.4, c = mkCanvas(2480, 3508), x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        const im = await Promise.all(blobs.map(b => createImageBitmap(b)));
        const sizes = im.map(i => i.width >= i.height ? [px(85.6), px(54)] : [px(54), px(85.6)]);
        const gap = px(18);
        let y = (c.height - sizes.reduce((a, s) => a + s[1], 0) - gap * (im.length - 1)) / 2;
        im.forEach((img, n) => {
          const [w, h] = sizes[n], left = (c.width - w) / 2, r = px(3.18);
          const k = Math.min(w / img.width, h / img.height);
          const dw = img.width * k, dh = img.height * k;
          const ox = left + (w - dw) / 2, oy = y + (h - dh) / 2;
          x.save(); x.beginPath(); x.moveTo(left + r, y); x.arcTo(left + w, y, left + w, y + h, r);
          x.arcTo(left + w, y + h, left, y + h, r); x.arcTo(left, y + h, left, y, r); x.arcTo(left, y, left + w, y, r);
          x.closePath(); x.clip();
          x.fillStyle = '#fff'; x.fillRect(left, y, w, h);
          x.drawImage(img, ox, oy, dw, dh);
          x.restore();
          x.strokeStyle = '#bbb'; x.lineWidth = 2; x.stroke();
          // Marcas de corte externas (estilo cartão digitalizado em folha A4)
          x.strokeStyle = '#666'; x.lineWidth = 2; x.beginPath();
          const a = px(1.5), b = px(6);
          for (const [cx, dx] of [[left, -1], [left + w, 1]]) {
            for (const [cy, dy] of [[y, -1], [y + h, 1]]) {
              x.moveTo(cx + dx * a, cy); x.lineTo(cx + dx * b, cy);
              x.moveTo(cx, cy + dy * a); x.lineTo(cx, cy + dy * b);
            }
          }
          x.stroke();
          y += h + gap;
        });
        return c;
      }

      async function exportDocPdf(rec, forceCardSheet = false) {
        const blobs = (rec.pages || []).filter(Boolean);
        if (!blobs.length) return;
        let pdfBlob;
        if (rec.mode === 'card' || forceCardSheet) {
          const c = await buildCardA4Sheet(blobs.slice(0, 2));
          const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
          pdfBlob = await makeNativePdf([{ blob: b, w: c.width, h: c.height, pw: 595.28, ph: 841.89 }]);
        } else {
          const pgs = [];
          for (const blob of blobs) {
            const img = await createImageBitmap(blob);
            let [pw, ph] = rec.mode === 'a5' ? [419.53, 595.28] : [595.28, 841.89];
            if (img.width > img.height) [pw, ph] = [ph, pw];
            pgs.push({ blob, w: img.width, h: img.height, pw, ph });
            img.close();
          }
          pdfBlob = await makeNativePdf(pgs);
        }
        const url = URL.createObjectURL(pdfBlob);
        const a = document.createElement('a');
        a.href = url; a.download = `${docNameOf(rec).replace(/[^a-zA-Z0-9_-]+/g, '_')}_${docStamp().slice(-6)}.pdf`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast('PDF baixado!', 'success');
      }

      // Viewer & Manage Pages
      function openDocViewer(rec) {
        docViewerRec = rec;
        docViewerPageIdx = 0;
        document.getElementById('doc-viewer-title').textContent = docNameOf(rec);
        document.getElementById('btn-doc-viewer-fav').classList.toggle('text-amber-400', Boolean(rec.fav));
        document.getElementById('modal-doc-viewer').classList.remove('hidden');
        renderDocViewerPage();
      }

      function renderDocViewerPage() {
        const pages = (docViewerRec.pages || []).filter(Boolean);
        if (docViewerUrl) URL.revokeObjectURL(docViewerUrl);
        if (!pages.length) return;
        docViewerUrl = URL.createObjectURL(pages[docViewerPageIdx]);
        document.getElementById('doc-viewer-img').src = docViewerUrl;
        document.getElementById('doc-viewer-nav').classList.toggle('hidden', pages.length < 2);
        document.getElementById('doc-viewer-page-num').textContent = `${docViewerPageIdx + 1} de ${pages.length}`;
        document.getElementById('btn-doc-v-prev').disabled = docViewerPageIdx === 0;
        document.getElementById('btn-doc-v-next').disabled = docViewerPageIdx === pages.length - 1;
        lucide.createIcons();
      }

      function renderDocManageModal() {
        const isCard = scanMode === 'card';
        const L = scanDocsSession[scanMode];
        document.getElementById('doc-card-sides-row').classList.toggle('hidden', !isCard);
        document.getElementById('doc-card-extra-actions').classList.toggle('hidden', !(isCard && scanSides === 2 && L[0] && L[1]));
        const n = isCard ? scanSides : L.length;
        const grid = document.getElementById('doc-manage-pages-grid');
        grid.innerHTML = '';
        for (let i = 0; i < n; i++) {
          const item = L[i];
          const label = isCard ? ['Frente', 'Verso'][i] : `Folha ${i + 1}`;
          const card = document.createElement('div');
          card.className = 'bg-slate-50 border border-slate-200 rounded-2xl p-2.5 flex flex-col gap-2';
          card.innerHTML = `<p class="font-bold text-xs text-slate-800">${label}</p>` +
            (item
              ? `<img src="${item.url}" class="w-full h-36 object-contain rounded-xl bg-white" /><button type="button" data-del-scan-page="${i}" class="py-1.5 rounded-lg bg-rose-50 text-rose-600 text-xs font-semibold">Remover</button>`
              : `<button type="button" data-scan-slot="${i}" class="py-8 rounded-xl border border-dashed border-slate-300 text-indigo-600 text-xs font-semibold">+ Escanear</button>`);
          grid.appendChild(card);
        }
      }

      // Wire up Document & Scanner listeners
      document.getElementById('btn-nav-docs').addEventListener('click', openDocsHub);
      document.getElementById('btn-fin-nav-docs').addEventListener('click', openDocsHub);
      document.getElementById('btn-docs-nav-ponto').addEventListener('click', () => {
        showMainView('view-home');
        renderHome();
      });
      document.getElementById('btn-docs-nav-financas').addEventListener('click', openFinanceHub);
      document.getElementById('btn-docs-nav-docs').addEventListener('click', openDocsHub);
      document.getElementById('btn-docs-open-drawer').addEventListener('click', openDrawer);
      document.getElementById('drawer-go-docs').addEventListener('click', () => { closeDrawer(); openDocsHub(); });

      document.getElementById('btn-scan-menu-top').addEventListener('click', () => document.getElementById('modal-doc-mode').classList.remove('hidden'));
      document.getElementById('btn-doc-fab-scan').addEventListener('click', () => document.getElementById('modal-doc-mode').classList.remove('hidden'));
      document.getElementById('btn-doc-quick-gallery').addEventListener('click', () => {
        activeManageDocId = null; scanMode = 'a4'; scanFilter = 'magic'; scanDocsSession.a4 = []; delete scanSesId.a4; scanSlot = null;
        document.getElementById('scan-file-gallery').click();
      });
      document.getElementById('doc-search-input').addEventListener('input', renderDocsHub);

      document.querySelectorAll('[data-start-scan]').forEach(b => {
        b.addEventListener('click', () => {
          closeModal('modal-doc-mode');
          activeManageDocId = null; scanMode = b.dataset.startScan;
          scanFilter = scanMode === 'card' ? 'beauty' : 'magic';
          scanDocsSession[scanMode] = []; delete scanSesId[scanMode];
          openScanCamera(0);
        });
      });

      document.querySelectorAll('[data-start-gallery]').forEach(b => {
        b.addEventListener('click', () => {
          closeModal('modal-doc-mode');
          activeManageDocId = null; scanMode = b.dataset.startGallery;
          scanFilter = scanMode === 'card' ? 'beauty' : 'magic';
          scanDocsSession[scanMode] = []; delete scanSesId[scanMode];
          scanSlot = null;
          document.getElementById('scan-file-gallery').click();
        });
      });

      ['scan-file-gallery', 'scan-file-cam-fallback'].forEach(fid => {
        document.getElementById(fid).addEventListener('change', (e) => {
          scanQueue = [...e.target.files];
          if (scanMode === 'card') scanQueue = scanQueue.slice(0, scanSlot !== null ? 1 : scanSides);
          e.target.value = '';
          if (scanQueue.length) nextScanInQueue();
        });
      });

      document.getElementById('btn-scan-cam-close').addEventListener('click', () => { closeScanCamera(); loadAndRenderDocs(); });
      document.getElementById('btn-scan-shot').addEventListener('click', takeScanShot);
      document.getElementById('btn-scan-retake').addEventListener('click', () => {
        document.getElementById('modal-doc-edit').classList.add('hidden');
        openScanCamera(scanMode === 'card' ? scanSlot : scanDocsSession[scanMode].length);
      });
      document.getElementById('btn-scan-rot').addEventListener('click', () => {
        const c = mkCanvas(scanSrc.height, scanSrc.width), x = c.getContext('2d'), h = scanSrc.height;
        x.translate(h, 0); x.rotate(Math.PI / 2); x.drawImage(scanSrc, 0, 0);
        const p = scanPts.map(([a, b]) => [h - b, a]);
        scanPts = [p[3], p[0], p[1], p[2]]; scanSrc = c; drawScanCanvas();
      });
      document.getElementById('btn-scan-auto').addEventListener('click', () => { scanPts = detectScanEdges(); drawScanCanvas(); });
      document.getElementById('btn-scan-full').addEventListener('click', () => { scanPts = [[0, 0], [scanSrc.width, 0], [scanSrc.width, scanSrc.height], [0, scanSrc.height]]; drawScanCanvas(); });
      document.querySelectorAll('#scan-filters [data-sf]').forEach(b => {
        b.addEventListener('click', () => { scanFilter = b.dataset.sf; drawScanCanvas(); });
      });
      document.getElementById('btn-scan-cancel').addEventListener('click', nextScanInQueue);
      document.getElementById('btn-scan-save').addEventListener('click', () => commitScan(false));
      document.getElementById('btn-scan-more').addEventListener('click', () => commitScan(true));

      const scanCv = document.getElementById('scan-cv');
      const getScanPos = e => { const r = scanCv.getBoundingClientRect(); return [(e.clientX - r.left) * scanCv.width / r.width / scanScale, (e.clientY - r.top) * scanCv.height / r.height / scanScale]; };
      scanCv.addEventListener('pointerdown', e => {
        const p = getScanPos(e), ds = scanPts.map(q => Math.hypot(q[0] - p[0], q[1] - p[1])), m = Math.min(...ds);
        if (m < 45 / scanScale) { scanDrag = ds.indexOf(m); scanCv.setPointerCapture(e.pointerId); drawScanCanvas(); }
      });
      scanCv.addEventListener('pointermove', e => {
        if (scanDrag < 0) return;
        const p = getScanPos(e);
        scanPts[scanDrag] = [Math.max(0, Math.min(scanSrc.width, p[0])), Math.max(0, Math.min(scanSrc.height, p[1]))];
        drawScanCanvas();
      });
      scanCv.addEventListener('pointerup', () => { if (scanDrag >= 0) { scanDrag = -1; drawScanCanvas(); } });
      scanCv.addEventListener('pointercancel', () => { if (scanDrag >= 0) { scanDrag = -1; drawScanCanvas(); } });

      // Viewer & Metadata listeners
      document.getElementById('btn-doc-viewer-close').addEventListener('click', () => { document.getElementById('modal-doc-viewer').classList.add('hidden'); loadAndRenderDocs(); });
      document.getElementById('btn-doc-v-prev').addEventListener('click', () => { if (docViewerPageIdx > 0) { docViewerPageIdx--; renderDocViewerPage(); } });
      document.getElementById('btn-doc-v-next').addEventListener('click', () => { docViewerPageIdx++; renderDocViewerPage(); });
      document.getElementById('btn-doc-viewer-fav').addEventListener('click', async () => {
        if (!docViewerRec) return;
        docViewerRec.fav = !docViewerRec.fav;
        await docsTx('readwrite', s => s.put(docViewerRec));
        document.getElementById('btn-doc-viewer-fav').classList.toggle('text-amber-400', Boolean(docViewerRec.fav));
      });
      document.getElementById('btn-doc-v-pdf').addEventListener('click', () => {
        if (!docViewerRec) return;
        const pages = (docViewerRec.pages || []).filter(Boolean);
        if (docViewerRec.mode === 'card' && pages.length >= 2) {
          document.getElementById('modal-card-pdf-choice').classList.remove('hidden');
          return;
        }
        exportDocPdf(docViewerRec);
      });
      document.getElementById('btn-card-pdf-both').addEventListener('click', () => {
        closeModal('modal-card-pdf-choice');
        if (docViewerRec) exportDocPdf(docViewerRec, true);
      });
      document.getElementById('btn-card-pdf-front').addEventListener('click', () => {
        closeModal('modal-card-pdf-choice');
        if (!docViewerRec) return;
        const pages = (docViewerRec.pages || []).filter(Boolean);
        if (pages.length) exportDocPdf({ ...docViewerRec, pages: [pages[0]] }, true);
      });
      document.getElementById('btn-doc-v-edit').addEventListener('click', () => {
        if (!docViewerRec) return;
        document.getElementById('doc-meta-id').value = docViewerRec.id;
        document.getElementById('doc-meta-name').value = docNameOf(docViewerRec);
        document.getElementById('doc-meta-cat').value = docViewerRec.cat || 'Outros';
        document.getElementById('doc-meta-val').value = docViewerRec.val || '';
        document.getElementById('doc-meta-expired').checked = Boolean(docViewerRec.expired);
        document.getElementById('doc-meta-indet').checked = Boolean(docViewerRec.indet);
        document.getElementById('doc-meta-val').disabled = Boolean(docViewerRec.indet);
        document.getElementById('modal-doc-meta').classList.remove('hidden');
      });
      document.getElementById('scan-edit-indet').addEventListener('change', (e) => {
        document.getElementById('scan-edit-val').disabled = e.target.checked;
        if (e.target.checked) { document.getElementById('scan-edit-val').value = ''; document.getElementById('scan-edit-expired').checked = false; }
      });
      document.getElementById('scan-edit-expired').addEventListener('change', (e) => {
        if (e.target.checked) { document.getElementById('scan-edit-indet').checked = false; document.getElementById('scan-edit-val').disabled = false; }
      });
      document.getElementById('doc-meta-indet').addEventListener('change', (e) => {
        document.getElementById('doc-meta-val').disabled = e.target.checked;
        if (e.target.checked) { document.getElementById('doc-meta-val').value = ''; document.getElementById('doc-meta-expired').checked = false; }
      });
      document.getElementById('doc-meta-expired').addEventListener('change', (e) => {
        if (e.target.checked) { document.getElementById('doc-meta-indet').checked = false; document.getElementById('doc-meta-val').disabled = false; }
      });

      document.getElementById('form-doc-meta').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('doc-meta-id').value;
        const r = docAll.find(x => x.id === id) || docViewerRec;
        if (!r) return;
        r.name = document.getElementById('doc-meta-name').value.trim();
        r.cat = document.getElementById('doc-meta-cat').value;
        r.val = document.getElementById('doc-meta-val').value;
        r.indet = document.getElementById('doc-meta-indet').checked;
        r.expired = r.indet ? false : document.getElementById('doc-meta-expired').checked;
        if (r.indet) r.val = '';
        await docsTx('readwrite', s => s.put(r));
        if (docViewerRec && docViewerRec.id === r.id) document.getElementById('doc-viewer-title').textContent = docNameOf(r);
        closeModal('modal-doc-meta');
        loadAndRenderDocs();
        showToast('Detalhes salvos!', 'success');
      });

      document.getElementById('btn-doc-v-pages').addEventListener('click', () => {
        if (!docViewerRec) return;
        activeManageDocId = docViewerRec.id;
        scanMode = docViewerRec.mode || 'a4';
        scanSesId[scanMode] = docViewerRec.session;
        scanDocsSession[scanMode] = (docViewerRec.pages || []).map(b => b ? { blob: b, url: URL.createObjectURL(b) } : undefined);
        if (scanMode === 'card') scanSides = docViewerRec.pages[1] ? 2 : 1;
        document.getElementById('modal-doc-viewer').classList.add('hidden');
        renderDocManageModal();
        document.getElementById('modal-doc-manage').classList.remove('hidden');
      });
      document.getElementById('btn-doc-manage-done').addEventListener('click', () => { closeModal('modal-doc-manage'); loadAndRenderDocs(); });
      document.getElementById('btn-manage-add-cam').addEventListener('click', () => { closeModal('modal-doc-manage'); openScanCamera(scanDocsSession[scanMode].length); });
      document.getElementById('btn-manage-add-gal').addEventListener('click', () => { closeModal('modal-doc-manage'); scanSlot = null; document.getElementById('scan-file-gallery').click(); });
      document.getElementById('btn-card-pdf-a4').addEventListener('click', () => {
        const blobs = scanDocsSession.card.filter(Boolean).map(p => p.blob);
        exportDocPdf({ mode: 'card', session: scanSesId.card || docStamp(), pages: blobs });
      });
      document.getElementById('btn-card-join-img').addEventListener('click', async () => {
        const im = await Promise.all(scanDocsSession.card.filter(Boolean).map(async p => { const i = new Image(); i.src = p.url; await i.decode(); return i; }));
        if (im.length < 2) return;
        const W = Math.max(...im.map(i => i.width)), m = 60, c = mkCanvas(W + m * 2, im[0].height + im[1].height + m * 3), x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        let y = m; for (const i of im) { x.drawImage(i, m + (W - i.width) / 2, y); y += i.height + m; }
        const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
        const url = URL.createObjectURL(b), a = document.createElement('a');
        a.href = url; a.download = 'cartao_frente_verso.jpg'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      });

      document.getElementById('btn-doc-v-del').addEventListener('click', () => {
        if (!docViewerRec) return;
        openConfirm('Mover para lixeira', 'Você terá 30 dias para restaurar este documento.', async () => {
          docViewerRec.del = Date.now();
          await docsTx('readwrite', s => s.put(docViewerRec));
          document.getElementById('modal-doc-viewer').classList.add('hidden');
          loadAndRenderDocs();
          showToast('Movido para a lixeira.');
        });
      });

      // Link Document -> Ponto Company Payslips
      document.getElementById('btn-doc-v-link-ponto').addEventListener('click', () => {
        if (!docViewerRec || state.companies.length === 0) { showToast('Cadastre uma empresa no Ponto primeiro.', 'error'); return; }
        document.getElementById('doc-link-company-sel').innerHTML = state.companies.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
        document.getElementById('modal-doc-link-ponto').classList.remove('hidden');
      });
      document.getElementById('form-doc-link-ponto').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!docViewerRec) return;
        const compId = document.getElementById('doc-link-company-sel').value;
        const firstBlob = (docViewerRec.pages || []).find(Boolean);
        if (!firstBlob) return;
        const reader = new FileReader();
        reader.onload = async () => {
          await savePayslipRecord({
            id: `ps_${Date.now()}`,
            companyId: compId,
            name: `${docNameOf(docViewerRec)}.jpg`,
            type: 'image/jpeg',
            size: firstBlob.size,
            dataUrl: reader.result,
            createdAt: new Date().toISOString()
          });
          closeModal('modal-doc-link-ponto');
          showToast('Holerite vinculado à empresa no Ponto!', 'success');
        };
        reader.readAsDataURL(firstBlob);
      });

      // Delegated clicks for Document Grid & Manage Modal
      document.addEventListener('click', async (e) => {
        const catBtn = e.target.closest('[data-doc-cat]');
        if (catBtn) { docActiveCat = catBtn.dataset.docCat; renderDocsHub(); return; }
        const openBtn = e.target.closest('[data-open-doc]');
        if (openBtn) {
          const rec = docAll.find(x => x.id === openBtn.dataset.openDoc);
          if (rec) openDocViewer(rec);
          return;
        }
        const favBtn = e.target.closest('[data-doc-fav]');
        if (favBtn) {
          const rec = docAll.find(x => x.id === favBtn.dataset.docFav);
          if (rec) { rec.fav = !rec.fav; await docsTx('readwrite', s => s.put(rec)); renderDocsHub(); }
          return;
        }
        const restBtn = e.target.closest('[data-doc-restore]');
        if (restBtn) {
          const rec = docAll.find(x => x.id === restBtn.dataset.docRestore);
          if (rec) { delete rec.del; await docsTx('readwrite', s => s.put(rec)); loadAndRenderDocs(); showToast('Documento restaurado!', 'success'); }
          return;
        }
        const purgeBtn = e.target.closest('[data-doc-purge]');
        if (purgeBtn) {
          const id = purgeBtn.dataset.docPurge;
          openConfirm('Apagar permanentemente', 'Não será possível recuperar após apagar. Continuar?', async () => {
            memoryDocsFallback = memoryDocsFallback.filter(x => x.id !== id);
            await docsTx('readwrite', s => s.delete(id));
            loadAndRenderDocs();
            showToast('Documento apagado.');
          });
          return;
        }
        const slotBtn = e.target.closest('[data-scan-slot]');
        if (slotBtn) { closeModal('modal-doc-manage'); openScanCamera(Number(slotBtn.dataset.scanSlot)); return; }
        const delPgBtn = e.target.closest('[data-del-scan-page]');
        if (delPgBtn) {
          const idx = Number(delPgBtn.dataset.delScanPage);
          const L = scanDocsSession[scanMode];
          if (L[idx]) URL.revokeObjectURL(L[idx].url);
          if (scanMode === 'card') L[idx] = undefined; else L.splice(idx, 1);
          await persistScanSession();
          renderDocManageModal();
        }
      });

      // Clean expired trash (> 30 days) on startup
      (async () => {
        try {
          const all = await docsTx('readonly', s => s.getAll());
          if (Array.isArray(all)) {
            const expired = all.filter(r => r.del && Date.now() - r.del >= TRASH_DAYS_MS);
            for (const r of expired) await docsTx('readwrite', s => s.delete(r.id));
          }
        } catch (e) {}
      })();

      // ==================== ETAPA 2: PREPARAR ENVIO, ASSINATURA, OCR & PIN ====================
      let prepState = null, prepSel = null, prepMove = null;

      async function openDocPrep(rec) {
        const pages = [];
        for (const b of (rec.pages || [])) {
          if (b) pages.push({ img: await createImageBitmap(b), items: [] });
        }
        if (!pages.length) return;
        prepState = { rec, pages, n: 0 };
        prepSel = null;
        document.getElementById('prep-wm').value = '';
        document.getElementById('modal-doc-viewer').classList.add('hidden');
        document.getElementById('modal-doc-prep').classList.remove('hidden');
        paintPrepCanvas();
      }

      function closeDocPrep() {
        if (prepState) prepState.pages.forEach(p => p.img.close());
        prepState = null;
        document.getElementById('modal-doc-prep').classList.add('hidden');
        loadAndRenderDocs();
      }

      function composePrep(c, pg, showSel) {
        const { img, items } = pg, W = img.width, H = img.height;
        c.width = W; c.height = H;
        const x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        for (const it of items) {
          if (it.img) x.drawImage(it.img, it.x, it.y, it.w, it.h);
          else { x.fillStyle = '#000'; x.fillRect(it.x, it.y, it.w, it.h); }
        }
        const t = document.getElementById('prep-wm').value.trim();
        if (t) {
          x.save();
          const f = Math.round(Math.min(W, H) / 18);
          x.font = `bold ${f}px sans-serif`;
          x.fillStyle = 'rgba(190,20,60,0.3)';
          x.translate(W / 2, H / 2); x.rotate(-Math.PI / 6);
          const d = Math.hypot(W, H) / 2, passo = x.measureText(t).width + f * 3;
          for (let y = -d, l = 0; y < d; y += f * 4, l++) {
            for (let a = -d - (l % 2) * passo / 2; a < d; a += passo) x.fillText(t, a, y);
          }
          x.restore();
        }
        if (showSel && prepSel) {
          x.strokeStyle = '#f43f5e'; x.lineWidth = Math.max(3, W / 200);
          x.strokeRect(prepSel.x, prepSel.y, prepSel.w, prepSel.h);
        }
      }

      function paintPrepCanvas() {
        if (!prepState) return;
        const pg = prepState.pages[prepState.n], c = document.getElementById('prep-cv');
        composePrep(c, pg, true);
        document.getElementById('prep-page-num').textContent = `Página ${prepState.n + 1} de ${prepState.pages.length}`;
        document.getElementById('btn-prep-prev').disabled = prepState.n === 0;
        document.getElementById('btn-prep-next').disabled = prepState.n === prepState.pages.length - 1;
        document.getElementById('prep-sel-box').classList.toggle('hidden', !prepSel);
        if (prepSel) {
          document.getElementById('prep-sel-h-wrap').classList.toggle('hidden', Boolean(prepSel.img));
          document.getElementById('prep-sel-w').value = (prepSel.w / c.width) * 100;
          document.getElementById('prep-sel-h').value = (prepSel.h / c.height) * 100;
        }
      }

      function addPrepItem(img, fw) {
        if (!prepState) return;
        const pg = prepState.pages[prepState.n], W = pg.img.width, H = pg.img.height;
        const w = W * fw, h = img ? w * img.height / img.width : H * 0.04;
        prepSel = { img, w, h, x: (W - w) / 2, y: (H - h) / 2 };
        pg.items.push(prepSel);
        paintPrepCanvas();
      }

      const prepCv = document.getElementById('prep-cv');
      const prepAt = e => { const r = prepCv.getBoundingClientRect(); return [(e.clientX - r.left) * prepCv.width / r.width, (e.clientY - r.top) * prepCv.height / r.height]; };
      prepCv.addEventListener('pointerdown', e => {
        if (!prepState) return;
        const [a, b] = prepAt(e), m = prepCv.width * 0.025;
        prepSel = [...prepState.pages[prepState.n].items].reverse().find(i => a >= i.x - m && a <= i.x + i.w + m && b >= i.y - m && b <= i.y + i.h + m) || null;
        prepMove = prepSel ? [a - prepSel.x, b - prepSel.y] : null;
        if (prepSel) prepCv.setPointerCapture(e.pointerId);
        paintPrepCanvas();
      });
      prepCv.addEventListener('pointermove', e => {
        if (!prepMove || !prepState) return;
        const [a, b] = prepAt(e);
        prepSel.x = a - prepMove[0]; prepSel.y = b - prepMove[1];
        composePrep(prepCv, prepState.pages[prepState.n], true);
      });
      prepCv.addEventListener('pointerup', () => { prepMove = null; });
      prepCv.addEventListener('pointercancel', () => { prepMove = null; });

      document.getElementById('prep-sel-w').addEventListener('input', e => {
        if (!prepSel) return;
        const w = prepCv.width * e.target.value / 100;
        if (prepSel.img) prepSel.h *= w / prepSel.w;
        prepSel.w = w;
        composePrep(prepCv, prepState.pages[prepState.n], true);
      });
      document.getElementById('prep-sel-h').addEventListener('input', e => {
        if (!prepSel) return;
        prepSel.h = prepCv.height * e.target.value / 100;
        composePrep(prepCv, prepState.pages[prepState.n], true);
      });
      document.getElementById('btn-prep-sel-del').addEventListener('click', () => {
        if (!prepState || !prepSel) return;
        const arr = prepState.pages[prepState.n].items;
        arr.splice(arr.indexOf(prepSel), 1); prepSel = null; paintPrepCanvas();
      });
      document.getElementById('btn-prep-prev').addEventListener('click', () => { if (prepState.n > 0) { prepState.n--; prepSel = null; paintPrepCanvas(); } });
      document.getElementById('btn-prep-next').addEventListener('click', () => { if (prepState.n < prepState.pages.length - 1) { prepState.n++; prepSel = null; paintPrepCanvas(); } });
      document.getElementById('prep-wm').addEventListener('input', paintPrepCanvas);
      document.getElementById('btn-prep-bar').addEventListener('click', () => addPrepItem(null, 0.4));
      document.getElementById('btn-prep-date').addEventListener('click', () => {
        const t = new Date().toLocaleDateString('pt-BR'), c = mkCanvas(360, 70), x = c.getContext('2d');
        x.font = '52px sans-serif'; x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 180, 35);
        addPrepItem(c, 0.25);
      });
      document.getElementById('btn-prep-cancel').addEventListener('click', closeDocPrep);
      document.getElementById('btn-prep-save').addEventListener('click', async () => {
        if (!prepState) return;
        if (!document.getElementById('prep-wm').value.trim() && !prepState.pages.some(p => p.items.length)) {
          showToast('Adicione um item ou marca d\'água antes de salvar.', 'error'); return;
        }
        const out = [];
        for (const pg of prepState.pages) {
          const c = mkCanvas(1, 1); composePrep(c, pg, false);
          out.push(await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)));
        }
        const ses = docStamp();
        const newDoc = {
          id: `${prepState.rec.mode}_${ses}_copy`,
          mode: prepState.rec.mode,
          session: ses,
          pages: out,
          name: `${docNameOf(prepState.rec)} (para envio)`,
          cat: prepState.rec.cat || 'Outros',
          texto: prepState.rec.texto || ''
        };
        memoryDocsFallback.push(newDoc);
        await docsTx('readwrite', s => s.put(newDoc));
        closeDocPrep();
        showToast('Cópia para envio salva!', 'success');
      });

      // Signature Pad + AES-GCM Encrypted Storage
      const sigCv = document.getElementById('sig-cv'), sigCtx = sigCv.getContext('2d');
      let sigInk = null, sigHasInk = false;
      const te = new TextEncoder(), td = new TextDecoder();

      async function deriveAesKey(pass, salt) {
        const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      }

      function clearSig() { sigCtx.clearRect(0, 0, sigCv.width, sigCv.height); sigHasInk = false; }
      const sigPos = e => { const r = sigCv.getBoundingClientRect(); return [(e.clientX - r.left) * sigCv.width / r.width, (e.clientY - r.top) * sigCv.height / r.height]; };
      sigCv.addEventListener('pointerdown', e => { sigInk = sigPos(e); sigCv.setPointerCapture(e.pointerId); });
      sigCv.addEventListener('pointermove', e => {
        if (!sigInk) return;
        const p = sigPos(e);
        sigCtx.strokeStyle = '#10206b'; sigCtx.lineWidth = 5; sigCtx.lineCap = 'round';
        sigCtx.beginPath(); sigCtx.moveTo(...sigInk); sigCtx.lineTo(...p); sigCtx.stroke();
        sigInk = p; sigHasInk = true;
      });
      sigCv.addEventListener('pointerup', () => { sigInk = null; });
      sigCv.addEventListener('pointercancel', () => { sigInk = null; });

      function cropSig() {
        const d = sigCtx.getImageData(0, 0, sigCv.width, sigCv.height).data;
        let a = sigCv.width, b = sigCv.height, c = -1, e = -1;
        for (let y = 0; y < sigCv.height; y++) for (let x = 0; x < sigCv.width; x++) {
          if (d[(y * sigCv.width + x) * 4 + 3] > 30) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y); }
        }
        if (!sigHasInk || c < 0) return null;
        const o = mkCanvas(c - a + 1, e - b + 1);
        o.getContext('2d').drawImage(sigCv, -a, -b);
        return o;
      }

      document.getElementById('btn-prep-sig').addEventListener('click', () => {
        clearSig();
        let hasSaved = false;
        try { hasSaved = Boolean(localStorage.getItem('meu_ponto_sig')); } catch (e) {}
        document.getElementById('sig-msg').textContent = hasSaved ? 'Há uma assinatura guardada. Digite a senha para abrir.' : '';
        document.getElementById('sig-pass').value = '';
        document.getElementById('modal-doc-sig').classList.remove('hidden');
      });
      document.getElementById('btn-sig-close').addEventListener('click', () => document.getElementById('modal-doc-sig').classList.add('hidden'));
      document.getElementById('btn-sig-clear').addEventListener('click', clearSig);
      document.getElementById('btn-sig-photo').addEventListener('click', () => document.getElementById('sig-file-input').click());
      document.getElementById('sig-file-input').addEventListener('change', async e => {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        try {
          const i = await createImageBitmap(f), k = Math.min(sigCv.width / i.width, sigCv.height / i.height);
          clearSig();
          sigCtx.drawImage(i, (sigCv.width - i.width * k) / 2, (sigCv.height - i.height * k) / 2, i.width * k, i.height * k);
          i.close();
          const o = sigCtx.getImageData(0, 0, sigCv.width, sigCv.height), d = o.data;
          const L = j => (d[j] * 3 + d[j + 1] * 6 + d[j + 2]) / 10, v = [];
          for (let j = 0; j < d.length; j += 4) if (d[j + 3]) v.push(L(j));
          v.sort((a, b) => a - b); const papel = v[(v.length * 0.7) | 0];
          for (let j = 0; j < d.length; j += 4) d[j + 3] = Math.min(d[j + 3], Math.max(0, (papel - 25 - L(j)) * 6));
          sigCtx.putImageData(o, 0, 0); sigHasInk = true;
        } catch (err) { document.getElementById('sig-msg').textContent = 'Não consegui abrir a foto.'; }
      });
      document.getElementById('btn-sig-use').addEventListener('click', () => {
        const c = cropSig();
        if (!c) { document.getElementById('sig-msg').textContent = 'Desenhe ou importe uma assinatura.'; return; }
        document.getElementById('modal-doc-sig').classList.add('hidden');
        addPrepItem(c, 0.3);
      });
      document.getElementById('btn-sig-keep').addEventListener('click', async () => {
        const c = cropSig(), s = document.getElementById('sig-pass').value;
        if (!c) { document.getElementById('sig-msg').textContent = 'Desenhe ou importe uma assinatura.'; return; }
        if (s.length < 8) { document.getElementById('sig-msg').textContent = 'A senha precisa de 8 caracteres ou mais.'; return; }
        try {
          const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
          const dados = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveAesKey(s, salt), te.encode(c.toDataURL())));
          localStorage.setItem('meu_ponto_sig', JSON.stringify([[...salt], [...iv], [...dados]]));
          document.getElementById('modal-doc-sig').classList.add('hidden');
          addPrepItem(c, 0.3);
          showToast('Assinatura guardada com senha!', 'success');
        } catch (e) { document.getElementById('sig-msg').textContent = 'Erro ao guardar assinatura.'; }
      });
      document.getElementById('btn-sig-load').addEventListener('click', async () => {
        let g = null; try { g = localStorage.getItem('meu_ponto_sig'); } catch (e) {}
        if (!g) { document.getElementById('sig-msg').textContent = 'Não há assinatura guardada.'; return; }
        try {
          const [salt, iv, dados] = JSON.parse(g).map(a => new Uint8Array(a));
          const url = td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await deriveAesKey(document.getElementById('sig-pass').value, salt), dados));
          const i = new Image(); i.src = url; await i.decode();
          document.getElementById('modal-doc-sig').classList.add('hidden');
          addPrepItem(i, 0.3);
        } catch (e) { document.getElementById('sig-msg').textContent = 'Senha incorreta.'; }
      });
      document.getElementById('btn-sig-erase').addEventListener('click', () => {
        openConfirm('Apagar assinatura', 'Deseja apagar a assinatura guardada?', () => {
          try { localStorage.removeItem('meu_ponto_sig'); } catch (e) {}
          document.getElementById('sig-msg').textContent = 'Assinatura apagada.';
        });
      });

      // OCR (Tesseract.js on demand)
      const OCR_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
      let ocrTargetRec = null, ocrJobId = 0, ocrWorker = null;

      function loadTesseract() {
        if (window.Tesseract) return Promise.resolve();
        return new Promise((res, rej) => {
          const s = document.createElement('script');
          s.src = OCR_CDN; s.crossOrigin = 'anonymous'; s.onload = res; s.onerror = () => { s.remove(); rej(new Error('net')); };
          document.head.appendChild(s);
        });
      }

      function stopOcr() {
        ocrJobId++;
        if (ocrWorker) { ocrWorker.terminate(); ocrWorker = null; }
        document.getElementById('btn-ocr-read').disabled = false;
      }

      document.getElementById('btn-doc-v-ocr').addEventListener('click', () => {
        if (!docViewerRec) return;
        stopOcr();
        ocrTargetRec = docViewerRec;
        document.getElementById('ocr-title').textContent = `Texto: ${docNameOf(docViewerRec)}`;
        document.getElementById('ocr-text').value = docViewerRec.texto || '';
        document.getElementById('ocr-status').textContent = docViewerRec.texto ? 'Texto salvo anteriormente.' : 'Escolha o idioma e toque em Ler texto.';
        document.getElementById('modal-doc-ocr').classList.remove('hidden');
      });
      document.getElementById('btn-ocr-close').addEventListener('click', () => { stopOcr(); document.getElementById('modal-doc-ocr').classList.add('hidden'); });
      document.getElementById('btn-ocr-read').addEventListener('click', async () => {
        if (!ocrTargetRec) return;
        const job = ++ocrJobId, pages = (ocrTargetRec.pages || []).filter(Boolean);
        if (!pages.length) return;
        document.getElementById('btn-ocr-read').disabled = true;
        document.getElementById('ocr-status').textContent = 'Carregando leitor OCR...';
        try {
          await loadTesseract();
          if (job !== ocrJobId) return;
          const w = await Tesseract.createWorker(document.getElementById('ocr-lang').value, 1, {
            logger: m => {
              if (job === ocrJobId && m.status === 'recognizing text') {
                document.getElementById('ocr-status').textContent = `Lendo... ${Math.round(m.progress * 100)}%`;
              }
            }
          });
          if (job !== ocrJobId) { w.terminate(); return; }
          ocrWorker = w;
          const out = [];
          for (let i = 0; i < pages.length; i++) {
            const { data } = await w.recognize(pages[i]);
            if (job !== ocrJobId) return;
            out.push(data.text.trim());
          }
          const found = out.some(Boolean);
          document.getElementById('ocr-text').value = found ? out.map((t, i) => out.length > 1 ? `--- Página ${i + 1} ---\n${t}` : t).join('\n\n') : '';
          document.getElementById('ocr-status').textContent = found ? 'Leitura concluída! Salve para pesquisar pelo texto.' : 'Nenhum texto encontrado.';
          stopOcr();
        } catch (e) {
          if (job === ocrJobId) { stopOcr(); document.getElementById('ocr-status').textContent = 'Erro ao ler. Verifique a conexão.'; }
        }
      });
      document.getElementById('btn-ocr-copy').addEventListener('click', async () => {
        const val = document.getElementById('ocr-text').value;
        try { await navigator.clipboard.writeText(val); } catch (e) { document.getElementById('ocr-text').select(); document.execCommand('copy'); }
        showToast('Texto copiado!', 'success');
      });
      document.getElementById('btn-ocr-txt').addEventListener('click', () => {
        const val = document.getElementById('ocr-text').value;
        if (val && ocrTargetRec) downloadFile(`${docNameOf(ocrTargetRec).replace(/[^a-zA-Z0-9_-]+/g, '_')}.txt`, val, 'text/plain;charset=utf-8');
      });
      document.getElementById('btn-ocr-save').addEventListener('click', async () => {
        if (!ocrTargetRec) return;
        ocrTargetRec.texto = document.getElementById('ocr-text').value;
        await docsTx('readwrite', s => s.put(ocrTargetRec));
        showToast('Texto salvo para busca!', 'success');
        loadAndRenderDocs();
      });

      document.getElementById('btn-doc-v-prep').addEventListener('click', () => {
        if (docViewerRec) openDocPrep(docViewerRec);
      });

      // Unified 6-Digit PIN Lock (PBKDF2)
      function getPinData() { try { return JSON.parse(localStorage.getItem('meu_ponto_pin')); } catch (e) { return null; } }
      async function hashPin(pin, salt) {
        const k = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveBits']);
        return Array.from(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new Uint8Array(salt), iterations: 310000, hash: 'SHA-256' }, k, 256))).join();
      }
      async function verifyPin(pin) {
        let waitUntil = 0; try { waitUntil = Number(localStorage.getItem('meu_ponto_pin_wait')) || 0; } catch (e) {}
        if (waitUntil > Date.now()) throw new Error(`Aguarde ${Math.ceil((waitUntil - Date.now()) / 1000)}s.`);
        const p = getPinData();
        if (p && await hashPin(pin, p.salt) === p.hash) {
          try { localStorage.setItem('meu_ponto_pin_err', '0'); } catch (e) {}
          return;
        }
        let errs = 0; try { errs = (Number(localStorage.getItem('meu_ponto_pin_err')) || 0) + 1; localStorage.setItem('meu_ponto_pin_err', String(errs >= 5 ? 0 : errs)); if (errs >= 5) localStorage.setItem('meu_ponto_pin_wait', String(Date.now() + 30000)); } catch (e) {}
        throw new Error('PIN incorreto.');
      }

      let pinDisableMode = false, appLocked = false, leftAt = 0;
      function updatePinUI() {
        const has = Boolean(getPinData());
        document.getElementById('pin-status-badge').textContent = has ? 'Ativado' : 'Desativado';
        document.getElementById('btn-pin-setup').textContent = has ? 'Trocar PIN' : 'Ativar PIN';
        document.getElementById('btn-pin-disable').classList.toggle('hidden', !has);
      }
      function openPinConfig(disableMode) {
        pinDisableMode = disableMode;
        const has = Boolean(getPinData());
        document.getElementById('pin-cfg-title').textContent = disableMode ? 'Desativar PIN' : (has ? 'Trocar PIN' : 'Ativar PIN');
        document.getElementById('pin-old-wrap').classList.toggle('hidden', !has);
        document.getElementById('pin-new-wrap').classList.toggle('hidden', disableMode);
        document.getElementById('pin-old-input').value = '';
        document.getElementById('pin-new-input').value = '';
        document.getElementById('pin-rep-input').value = '';
        document.getElementById('pin-cfg-msg').textContent = '';
        document.getElementById('modal-pin-config').classList.remove('hidden');
      }
      document.getElementById('btn-pin-setup').addEventListener('click', () => openPinConfig(false));
      document.getElementById('btn-pin-disable').addEventListener('click', () => openPinConfig(true));
      document.getElementById('btn-pin-cfg-ok').addEventListener('click', async () => {
        const novo = document.getElementById('pin-new-input').value;
        if (!pinDisableMode && !/^\d{6}$/.test(novo)) { document.getElementById('pin-cfg-msg').textContent = 'O PIN precisa ter 6 números.'; return; }
        if (!pinDisableMode && novo !== document.getElementById('pin-rep-input').value) { document.getElementById('pin-cfg-msg').textContent = 'Os PINs não são iguais.'; return; }
        try {
          if (getPinData()) await verifyPin(document.getElementById('pin-old-input').value);
          if (pinDisableMode) localStorage.removeItem('meu_ponto_pin');
          else {
            const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
            localStorage.setItem('meu_ponto_pin', JSON.stringify({ salt, hash: await hashPin(novo, salt) }));
          }
          closeModal('modal-pin-config');
          updatePinUI();
          showToast(pinDisableMode ? 'PIN desativado.' : 'PIN ativado!', 'success');
        } catch (e) { document.getElementById('pin-cfg-msg').textContent = e.message; }
      });

      function lockApp() {
        appLocked = true;
        document.getElementById('pin-lock-input').value = '';
        document.getElementById('pin-lock-msg').textContent = '';
        document.getElementById('modal-pin-lock').classList.remove('hidden');
      }
      document.getElementById('btn-pin-unlock').addEventListener('click', async () => {
        try {
          await verifyPin(document.getElementById('pin-lock-input').value);
          appLocked = false;
          document.getElementById('modal-pin-lock').classList.add('hidden');
        } catch (e) {
          document.getElementById('pin-lock-msg').textContent = e.message;
          document.getElementById('pin-lock-input').value = '';
        }
      });
      document.getElementById('pin-lock-input').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('btn-pin-unlock').click(); });
      document.addEventListener('visibilitychange', () => {
        if (!getPinData()) return;
        if (document.hidden) leftAt = Date.now();
        else if (appLocked || Date.now() - leftAt > 30000) lockApp();
      });
      updatePinUI();
      if (getPinData()) lockApp();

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

      async function renderDashboard() {
        updateGreetings();
        const now = new Date();
        const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, '0'), ym = `${y}-${m}`;
        document.getElementById('dash-month-badge').textContent = now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
        const mainCurr = state.companies[0] ? state.companies[0].currency : '¥';

        // 1. Ponto hours & gross estimate
        let monthWorkMin = 0, pontoEst = 0;
        const activePunches = [];
        state.companies.forEach(comp => {
          const active = state.records.find(r => r.companyId === comp.id && !r.end && r.dayType !== 'off' && r.dayType !== 'absence');
          if (active) activePunches.push({ comp, rec: active });
          const allRecs = getCompanyRecordsForPeriod(comp.id, now);
          const hasAbs = allRecs.some(r => r.dayType === 'absence');
          const recs = allRecs.filter(r => r.dayType !== 'off' && r.dayType !== 'absence' && r.end);
          recs.forEach(r => {
            const c = calculateRecordMetrics(r, comp);
            monthWorkMin += c.netMin;
            pontoEst += c.gross;
          });
          pontoEst += getMonthlyBonuses(comp, recs.length, hasAbs);
        });

        // 2. Finance: income, expenses, accounts balance, investments, goals
        const fin = state.finance || { accounts: [], transactions: [], investments: [], goals: [] };
        let pontoReceived = 0;
        state.payments.filter(p => p.date.startsWith(ym)).forEach(p => { pontoReceived += Number(p.amount) || 0; });
        let extraIncome = 0, varExp = 0;
        (fin.transactions || []).filter(t => t.date.startsWith(ym)).forEach(t => {
          if (t.type === 'income') { if (!t.linkedPaymentId) extraIncome += Number(t.amount) || 0; }
          else if (t.type === 'expense') varExp += Number(t.amount) || 0;
        });
        const fixExp = (state.expenses || []).reduce((a, x) => a + (Number(x.amount) || 0), 0);
        const totalIncome = (pontoReceived > 0 ? pontoReceived : pontoEst) + extraIncome;
        const totalExpenses = varExp + fixExp;

        let accountsBalance = 0;
        (fin.accounts || []).forEach(acc => {
          let b = Number(acc.balance) || 0;
          (fin.transactions || []).forEach(t => {
            if (t.accountId === acc.id) b += t.type === 'income' ? (Number(t.amount) || 0) : -(Number(t.amount) || 0);
            if (t.type === 'transfer' && t.toAccountId === acc.id) b += (Number(t.amount) || 0);
          });
          accountsBalance += b;
        });

        const totalInvested = (fin.investments || []).reduce((a, i) => a + (Number(i.amount) || 0), 0);
        const goals = fin.goals || [];
        const goalsPct = goals.length
          ? Math.round(goals.reduce((a, g) => a + Math.min(100, ((Number(g.saved) || 0) / Math.max(1, Number(g.target))) * 100), 0) / goals.length)
          : 0;

        // Render 6 KPI Cards
        document.getElementById('dash-kpi-grid').innerHTML = `
          <button type="button" data-main-nav="view-finance-hub" class="text-left bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 hover:shadow-sm transition">
            <p class="text-[11px] font-semibold text-emerald-700">Renda no mês</p>
            <p class="text-lg font-extrabold text-emerald-700 mt-0.5 tabular-nums money-val">${formatCurrency(totalIncome, mainCurr)}</p>
            <p class="text-[10px] text-emerald-700/75 mt-0.5">${pontoReceived > 0 ? 'Recebido + extras' : 'Estimativa Ponto + extras'}</p>
          </button>
          <button type="button" data-main-nav="view-finance-hub" class="text-left bg-rose-50 border border-rose-200 rounded-2xl p-3.5 hover:shadow-sm transition">
            <p class="text-[11px] font-semibold text-rose-700">Despesas</p>
            <p class="text-lg font-extrabold text-rose-700 mt-0.5 tabular-nums money-val">${formatCurrency(totalExpenses, mainCurr)}</p>
            <p class="text-[10px] text-rose-700/75 mt-0.5">Fixas + variáveis</p>
          </button>
          <button type="button" data-main-nav="view-finance-hub" class="text-left bg-white border border-slate-200 rounded-2xl p-3.5 hover:shadow-sm transition">
            <p class="text-[11px] font-semibold text-slate-500">Saldo disponível</p>
            <p class="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums money-val">${formatCurrency(accountsBalance, mainCurr)}</p>
            <p class="text-[10px] text-slate-400 mt-0.5">${(fin.accounts || []).length} conta(s)</p>
          </button>
          <button type="button" data-main-nav="view-finance-hub" class="text-left bg-indigo-50 border border-indigo-200 rounded-2xl p-3.5 hover:shadow-sm transition">
            <p class="text-[11px] font-semibold text-indigo-700">Patrimônio investido</p>
            <p class="text-lg font-extrabold text-indigo-700 mt-0.5 tabular-nums money-val">${formatCurrency(totalInvested, mainCurr)}</p>
            <p class="text-[10px] text-indigo-700/75 mt-0.5">${(fin.investments || []).length} ativo(s)</p>
          </button>
          <button type="button" data-main-nav="view-home" class="text-left bg-white border border-slate-200 rounded-2xl p-3.5 hover:shadow-sm transition">
            <p class="text-[11px] font-semibold text-slate-500">Trabalho no mês</p>
            <p class="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">${formatHours(monthWorkMin)}</p>
            <p class="text-[10px] text-slate-400 mt-0.5">${state.companies.length} empresa(s)</p>
          </button>
          <button type="button" data-main-nav="view-finance-hub" class="text-left bg-white border border-slate-200 rounded-2xl p-3.5 hover:shadow-sm transition">
            <p class="text-[11px] font-semibold text-slate-500">Metas financeiras</p>
            <p class="text-lg font-extrabold text-indigo-600 mt-0.5 tabular-nums">${goalsPct}%</p>
            <p class="text-[10px] text-slate-400 mt-0.5">${goals.length} objetivo(s)</p>
          </button>
        `;

        // Smart Alerts (active punch + expiring docs)
        const alerts = [];
        activePunches.forEach(({ comp }) => {
          alerts.push(`<button type="button" data-open-company="${comp.id}" class="w-full text-left bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center justify-between">
            <span>Ponto em andamento: <strong>${esc(comp.name)}</strong></span>
            <i data-lucide="chevron-right" class="w-4 h-4"></i>
          </button>`);
        });
        try {
          const allD = await docsTx('readonly', s => s.getAll()) || [];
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
        state.records.slice(-4).reverse().forEach(r => {
          const c = state.companies.find(x => x.id === r.companyId);
          feed.push({ date: r.start.slice(0, 10), icon: 'clock', title: `${c ? c.name : 'Ponto'} · ${r.dayType === 'off' ? 'Folga' : r.dayType === 'absence' ? 'Falta' : (r.end ? formatHours(calculateRecordMetrics(r, c).netMin) : 'Em andamento')}`, sub: new Date(r.start).toLocaleDateString('pt-BR') });
        });
        (fin.transactions || []).slice(-3).reverse().forEach(t => {
          feed.push({ date: t.date, icon: 'wallet', title: `${esc(t.desc)}`, sub: `${t.type === 'income' ? '+' : '-'}${formatCurrency(t.amount, mainCurr)}`, isMoney: true });
        });
        state.payments.slice(-2).reverse().forEach(p => {
          const c = state.companies.find(x => x.id === p.companyId);
          feed.push({ date: p.date, icon: 'banknote', title: `Pagamento · ${c ? c.name : 'Empresa'}`, sub: formatCurrency(p.amount, c ? c.currency : mainCurr), isMoney: true });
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
                <span class="text-slate-500 font-semibold tabular-nums shrink-0 ${f.isMoney ? 'money-val' : ''}">${f.sub}</span>
              </div>
            `).join('');

        lucide.createIcons();
      }

      document.getElementById('btn-dash-open-drawer').addEventListener('click', openDrawer);
      document.getElementById('btn-toggle-privacy').addEventListener('click', togglePrivacyMode);
      document.addEventListener('click', (e) => {
        const navBtn = e.target.closest('[data-main-nav]');
        if (!navBtn) return;
        const target = navBtn.dataset.mainNav;
        if (target === 'view-dashboard') { showMainView('view-dashboard'); renderDashboard(); }
        else if (target === 'view-home') { showMainView('view-home'); renderHome(); }
        else if (target === 'view-finance-hub') openFinanceHub();
        else if (target === 'view-docs-hub') openDocsHub();
      });

      // Live Clock
      function updateClock() {
        const now = new Date();
        const clockEl = document.getElementById('live-clock');
        const dateEl = document.getElementById('live-date');
        if (clockEl) clockEl.textContent = now.toLocaleTimeString('pt-BR');
        if (dateEl) dateEl.textContent = now.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
      }
      setInterval(updateClock, 1000);
      updateClock();

      // Init
      applyTheme();
      renderHome();
      renderDashboard();

      // ==================== FOTO DO RELATÓRIO DIÁRIO POR DIA TRABALHADO ====================
      let pendingDailyPhotoRecordId = null;
      let pendingModalPhotoDataUrl = null;
      let pendingModalPhotoRemoved = false;
      let activePreviewPhotoRecordId = null;

      async function getDailyReportPhoto(recordId) {
        if (!recordId) return null;
        const id = `dr_${recordId}`;
        try {
          const db = await openPayslipDB();
          const res = await new Promise((res, rej) => {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).get(id);
            req.onsuccess = () => res(req.result || null);
            req.onerror = rej;
          });
          if (res) return res;
        } catch (e) {}
        return memoryPayslipsFallback.find(x => x.id === id) || null;
      }

      async function saveDailyReportPhoto(rec, dataUrl) {
        if (!rec || !dataUrl) return;
        const dateFmt = rec.start ? rec.start.slice(0, 10).split('-').reverse().join('/') : '';
        await savePayslipRecord({
          id: `dr_${rec.id}`,
          companyId: rec.companyId,
          recordId: rec.id,
          kind: 'daily_report',
          name: `Relatório Diário ${dateFmt}`,
          type: 'image/jpeg',
          dataUrl,
          createdAt: new Date().toISOString()
        });
        rec.hasReportPhoto = true;
        saveState();
      }

      async function removeDailyReportPhoto(recordId) {
        if (!recordId) return;
        await deletePayslipById(`dr_${recordId}`);
        const rec = state.records.find(r => r.id === recordId);
        if (rec) {
          rec.hasReportPhoto = false;
          saveState();
        }
      }

      function compressReportImage(file) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = reject;
          reader.onload = () => {
            const img = new Image();
            img.onerror = reject;
            img.onload = () => {
              const maxSide = 1600;
              let w = img.width, h = img.height;
              if (w > maxSide || h > maxSide) {
                if (w >= h) { h = Math.round(h * maxSide / w); w = maxSide; }
                else { w = Math.round(w * maxSide / h); h = maxSide; }
              }
              const c = document.createElement('canvas');
              c.width = w; c.height = h;
              c.getContext('2d').drawImage(img, 0, 0, w, h);
              resolve(c.toDataURL('image/jpeg', 0.85));
            };
            img.src = reader.result;
          };
          reader.readAsDataURL(file);
        });
      }

      async function loadModalRecordDailyPhoto(rec) {
        pendingModalPhotoDataUrl = null;
        pendingModalPhotoRemoved = false;
        const wrap = document.getElementById('rec-daily-photo-wrap');
        const prev = document.getElementById('rec-daily-photo-preview');
        const img = document.getElementById('rec-daily-photo-img');
        const btnPick = document.getElementById('btn-rec-pick-photo');
        const btnDel = document.getElementById('btn-rec-del-photo');
        const dayType = document.getElementById('rec-day-type').value;
        wrap.classList.toggle('hidden', dayType === 'off' || dayType === 'absence');
        prev.classList.add('hidden');
        btnDel.classList.add('hidden');
        btnPick.textContent = 'Galeria';
        if (rec && rec.id) {
          const photo = await getDailyReportPhoto(rec.id);
          if (photo && photo.dataUrl) {
            img.src = photo.dataUrl;
            prev.classList.remove('hidden');
            btnDel.classList.remove('hidden');
          }
        }
      }

      async function openDailyPhotoPreview(recordId) {
        const rec = state.records.find(r => r.id === recordId);
        const photo = await getDailyReportPhoto(recordId);
        if (!photo || !photo.dataUrl) {
          if (rec) { rec.hasReportPhoto = false; saveState(); renderCompanyView(); }
          showToast('Foto não encontrada.', 'warning');
          return;
        }
        activePreviewPhotoRecordId = recordId;
        const dateFmt = rec && rec.start ? rec.start.slice(0, 10).split('-').reverse().join('/') : '';
        document.getElementById('payslip-preview-title').textContent = `Relatório Diário · ${dateFmt}`;
        document.getElementById('payslip-preview-body').innerHTML = `<img src="${photo.dataUrl}" alt="Relatório Diário" class="max-w-full max-h-[70vh] rounded-xl shadow-sm object-contain" />`;
        document.getElementById('payslip-preview-footer').classList.remove('hidden');
        document.getElementById('modal-payslip-preview').classList.remove('hidden');
        lucide.createIcons();
      }

      document.getElementById('rec-day-type').addEventListener('change', () => {
        const dt = document.getElementById('rec-day-type').value;
        document.getElementById('rec-daily-photo-wrap').classList.toggle('hidden', dt === 'off' || dt === 'absence');
      });

      document.getElementById('btn-rec-pick-camera').addEventListener('click', () => {
        pendingDailyPhotoRecordId = '__modal__';
        document.getElementById('input-daily-report-camera').click();
      });

      document.getElementById('btn-rec-pick-photo').addEventListener('click', () => {
        pendingDailyPhotoRecordId = '__modal__';
        document.getElementById('input-daily-report-photo').click();
      });

      document.getElementById('btn-rec-del-photo').addEventListener('click', () => {
        pendingModalPhotoDataUrl = null;
        pendingModalPhotoRemoved = true;
        document.getElementById('rec-daily-photo-preview').classList.add('hidden');
        document.getElementById('btn-rec-del-photo').classList.add('hidden');
        document.getElementById('btn-rec-pick-photo').textContent = 'Galeria';
      });

      document.getElementById('rec-daily-photo-img').addEventListener('click', () => {
        const src = document.getElementById('rec-daily-photo-img').src;
        if (!src) return;
        const recId = document.getElementById('rec-id').value;
        if (recId && !pendingModalPhotoDataUrl) {
          openDailyPhotoPreview(recId);
        } else {
          document.getElementById('payslip-preview-title').textContent = 'Pré-visualização do Relatório';
          document.getElementById('payslip-preview-body').innerHTML = `<img src="${src}" alt="Relatório Diário" class="max-w-full max-h-[70vh] rounded-xl shadow-sm object-contain" />`;
          document.getElementById('payslip-preview-footer').classList.add('hidden');
          document.getElementById('modal-payslip-preview').classList.remove('hidden');
        }
      });

      document.getElementById('btn-preview-replace-photo').addEventListener('click', () => {
        if (!activePreviewPhotoRecordId) return;
        pendingDailyPhotoRecordId = activePreviewPhotoRecordId;
        document.getElementById('modal-daily-photo-source').classList.remove('hidden');
        lucide.createIcons();
      });

      document.getElementById('btn-preview-delete-photo').addEventListener('click', () => {
        if (!activePreviewPhotoRecordId) return;
        const targetId = activePreviewPhotoRecordId;
        openConfirm('Excluir foto do relatório', 'Deseja remover a foto do relatório diário deste registro?', async () => {
          await removeDailyReportPhoto(targetId);
          closeModal('modal-payslip-preview');
          renderCompanyView();
          showToast('Foto removida.', 'info');
        });
      });

      document.getElementById('company-records-list').addEventListener('click', (e) => {
        const attachBtn = e.target.closest('[data-attach-daily-photo]');
        if (attachBtn) {
          e.stopPropagation();
          pendingDailyPhotoRecordId = attachBtn.dataset.attachDailyPhoto;
          document.getElementById('modal-daily-photo-source').classList.remove('hidden');
          lucide.createIcons();
          return;
        }
        const viewBtn = e.target.closest('[data-view-daily-photo]');
        if (viewBtn) {
          e.stopPropagation();
          openDailyPhotoPreview(viewBtn.dataset.viewDailyPhoto);
        }
      });

      document.getElementById('btn-daily-photo-camera').addEventListener('click', () => {
        closeModal('modal-daily-photo-source');
        document.getElementById('input-daily-report-camera').click();
      });

      document.getElementById('btn-daily-photo-gallery').addEventListener('click', () => {
        closeModal('modal-daily-photo-source');
        document.getElementById('input-daily-report-photo').click();
      });

      async function handleDailyReportFileSelection(e) {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        try {
          const dataUrl = await compressReportImage(file);
          if (pendingDailyPhotoRecordId === '__modal__') {
            pendingModalPhotoDataUrl = dataUrl;
            pendingModalPhotoRemoved = false;
            document.getElementById('rec-daily-photo-img').src = dataUrl;
            document.getElementById('rec-daily-photo-preview').classList.remove('hidden');
            document.getElementById('btn-rec-del-photo').classList.remove('hidden');
          } else if (pendingDailyPhotoRecordId) {
            const rec = state.records.find(r => r.id === pendingDailyPhotoRecordId);
            if (rec) {
              await saveDailyReportPhoto(rec, dataUrl);
              renderCompanyView();
              if (!document.getElementById('modal-payslip-preview').classList.contains('hidden')) {
                openDailyPhotoPreview(rec.id);
              }
              showToast('Foto do relatório salva!', 'success');
            }
          }
        } catch (err) {
          showToast('Não foi possível carregar a foto.', 'error');
        }
      }

      document.getElementById('input-daily-report-photo').addEventListener('change', handleDailyReportFileSelection);
      document.getElementById('input-daily-report-camera').addEventListener('change', handleDailyReportFileSelection);

})();
