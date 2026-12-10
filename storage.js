// Meu Hub - State Persistence & History

      const STORAGE_KEY = 'meu_ponto_empresas_v1';

      function getDefaultState() {
        return {
          userName: '',
          theme: 'auto',
          liquidGlass: false,
          accent: 'indigo',
          companies: [],
          records: [],
          history: [],
          dependents: [],
          finance: {
            accounts: [],
            transactions: [],
            investments: [],
            goals: []
          },
          payments: [],
          expenses: []
        };
      }

      function getDemoState() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        return {
          userName: state.userName || '',
          theme: state.theme || 'auto',
          accent: state.accent || 'indigo',
          companies: [
            {
              id: 'comp_1', name: 'Logística Takaoka', image: '', currency: '¥', hourlyRate: 1350,
              closingDay: 'last', goalHours: 160, overtimePct: 25, stackRule: 'highest',
              normalHours: 7, normalMins: 50, nightPct: 25, nightStart: '22:00', nightEnd: '05:00',
              satPct: 0, sunPct: 35, bonusPerHour: 50, bonusRent: 15000, bonusFuel: 5000,
              bonusAttendance: 10000, bonusOther: 0, breakDayMin: 70, breakDayExtraMin: 30,
              breakNightMin: 70, breakNightExtraMin: 30
            },
            {
              id: 'comp_2', name: 'Mercado Central', image: '', currency: '¥', hourlyRate: 1150,
              closingDay: 'last', goalHours: 80, overtimePct: 25, stackRule: 'highest',
              normalHours: 8, normalMins: 0, nightPct: 25, nightStart: '22:00', nightEnd: '05:00',
              satPct: 10, sunPct: 25, bonusPerHour: 0, bonusRent: 0, bonusFuel: 3000,
              bonusAttendance: 5000, bonusOther: 0, breakDayMin: 60, breakDayExtraMin: 0,
              breakNightMin: 60, breakNightExtraMin: 0
            }
          ],
          records: [
            { id: 'r_1', companyId: 'comp_1', shift: 'day', start: `${y}-${m}-01T08:00`, end: `${y}-${m}-01T17:00`, breakNormalMin: 70, breakExtraMin: 0, note: 'Horário normal (7h50)' },
            { id: 'r_2', companyId: 'comp_1', shift: 'day', start: `${y}-${m}-02T08:00`, end: `${y}-${m}-02T21:00`, breakNormalMin: 70, breakExtraMin: 30, note: 'Normal 7h50 + Extra 3h30' },
            { id: 'r_3', companyId: 'comp_2', shift: 'night', start: `${y}-${m}-03T20:00`, end: `${y}-${m}-04T05:00`, breakNormalMin: 60, breakExtraMin: 0, note: 'Turno noturno' }
          ],
          history: [],
          dependents: [],
          finance: {
            accounts: [
              { id: 'acc_1', name: 'Carteira', balance: 25000 },
              { id: 'acc_2', name: 'Conta Banco', balance: 180000 }
            ],
            transactions: [
              { id: 'tx_1', type: 'expense', date: `${y}-${m}-03`, desc: 'Supermercado', amount: 8500, category: 'Alimentação', accountId: 'acc_1' },
              { id: 'tx_2', type: 'expense', date: `${y}-${m}-05`, desc: 'Internet / Celular', amount: 5200, category: 'Moradia', accountId: 'acc_2' }
            ],
            investments: [
              { id: 'inv_1', name: 'NISA Índice Global', type: 'NISA / Ações', amount: 120000, rate: 7.5 },
              { id: 'inv_2', name: 'Reserva Renda Fixa', type: 'Renda Fixa', amount: 80000, rate: 4.0 }
            ],
            goals: [
              { id: 'g_1', name: 'Reserva de Emergência', target: 500000, saved: 150000 }
            ]
          },
          payments: [
            { id: 'p_1', companyId: 'comp_1', date: `${y}-${m}-05`, amount: 15000, note: 'Adiantamento' }
          ],
          expenses: []
        };
      }

      function loadState() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.companies)) { if (!Array.isArray(parsed.history)) parsed.history = []; if (!Array.isArray(parsed.dependents)) parsed.dependents = []; if (!Array.isArray(parsed.expenses)) parsed.expenses = []; if (!parsed.finance) parsed.finance = getDefaultState().finance; if (!Array.isArray(parsed.finance.investments)) parsed.finance.investments = []; return parsed; }
          }
        } catch (e) {}
        return getDefaultState();
      }

      function esc(v) {
        return String(v ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function saveState() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          const lbl = document.getElementById('last-saved-label');
          if (lbl) lbl.textContent = `Salvo em ${new Date().toLocaleTimeString('pt-BR')}`;
          return true;
        } catch (e) {
          showToast('Falha ao salvar no navegador! Faça um backup agora.', 'error');
          return false;
        }
      }

      function logHistory(companyId, action, summary, snapshotBefore = null, recordId = null) {
        if (!Array.isArray(state.history)) state.history = [];
        state.history.unshift({
          id: `h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          companyId,
          at: new Date().toISOString(),
          action,
          summary,
          recordId,
          snapshotBefore: snapshotBefore ? JSON.parse(JSON.stringify(snapshotBefore)) : null
        });
        if (state.history.length > 100) state.history = state.history.slice(0, 100);
      }

      let state = loadState();
