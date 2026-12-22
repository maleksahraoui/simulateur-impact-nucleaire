// Historique des simulations (US-15). En bureau Qt, lit la liste via le
// moteur natif (slots listScenarios / loadScenario, appels asynchrones à
// callback) ; en navigateur autonome, replie sur localStorage. Au clic sur
// une entrée, recharge la simulation (réutilise loadScenario de app.js).

function showHistoryModal() {
  const m = document.getElementById('history-modal');
  m.style.display = 'flex';
  m.classList.remove('open'); void m.offsetWidth; m.classList.add('open');
}

function renderHistoryItems(items) {
  const body = document.getElementById('history-body');
  if (!items || !items.length) {
    body.innerHTML = '<p class="empty">Aucune simulation sauvegardée.</p>';
    return;
  }
  body.innerHTML = '<ul class="history-list">' + items.map((it, i) =>
    `<li><button class="btn ghost hist-open" data-file="${it.file || ''}" data-idx="${i}">
       <b>${it.name || it.file}</b> <span>${it.points || 0} point(s)</span></button></li>`
  ).join('') + '</ul>';
  body.querySelectorAll('.hist-open').forEach(btn => {
    btn.addEventListener('click', () =>
      openHistoryItem(btn.dataset.file, parseInt(btn.dataset.idx, 10)));
  });
}

function openHistory() {
  if (window.NATIVE_ENGINE && typeof window.NATIVE_ENGINE.listScenarios === 'function') {
    window.NATIVE_ENGINE.listScenarios(function (json) {
      let items = [];
      try { items = JSON.parse(json || '[]'); } catch (e) {}
      renderHistoryItems(items);
      showHistoryModal();
    });
  } else {
    let items = [];
    try { items = JSON.parse(localStorage.getItem('nukesim-history') || '[]'); } catch (e) {}
    renderHistoryItems(items);
    showHistoryModal();
  }
}

function openHistoryItem(file, idx) {
  const close = () => { document.getElementById('history-modal').style.display = 'none'; };
  if (window.NATIVE_ENGINE && typeof window.NATIVE_ENGINE.loadScenario === 'function' && file) {
    window.NATIVE_ENGINE.loadScenario(file, function (json) {
      try { loadScenario(JSON.parse(json)); } catch (e) { flash('Chargement impossible.'); }
      close();
    });
  } else {
    let items = [];
    try { items = JSON.parse(localStorage.getItem('nukesim-history') || '[]'); } catch (e) {}
    const it = items[idx];
    if (it && it.scenario) loadScenario(it.scenario);
    close();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const close = document.getElementById('history-close');
  if (close) close.addEventListener('click', () => {
    document.getElementById('history-modal').style.display = 'none';
  });
});
