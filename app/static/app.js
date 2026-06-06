/**
 * app.js — Student Performance Dashboard
 * Fetches data from FastAPI and renders charts + interaction.
 */

/* ─── Chart.js global defaults ─────────────────────────── */
Chart.defaults.color = '#8892b0';
Chart.defaults.borderColor = 'rgba(255,255,255,0.07)';
Chart.defaults.font.family = "'Inter', system-ui, sans-serif";

const COLORS = {
  violet: '#6c63ff',
  cyan:   '#00d4ff',
  green:  '#00e5a0',
  orange: '#ff8c42',
  red:    '#ff4f70',
};

/* ─── Utilities ─────────────────────────────────────────── */
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('visible');
  setTimeout(() => t.classList.remove('visible'), 4000);
}

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return res.json();
}

function hideLoader() {
  const ol = document.getElementById('loadingOverlay');
  ol.classList.add('hidden');
  setTimeout(() => ol.remove(), 600);
}

/* ─── Tab Navigation ────────────────────────────────────── */
function initTabs() {
  const buttons = document.querySelectorAll('.tab-btn');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.dataset.tab;
      buttons.forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      document.getElementById(`tab-${tabId}`).classList.add('active');
    });
  });
}

/* ─── Chart helpers ─────────────────────────────────────── */
function makeGradient(ctx, color, alpha1 = 0.5, alpha2 = 0.02) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 300);
  gradient.addColorStop(0, color.replace(')', `, ${alpha1})`).replace('rgb', 'rgba'));
  gradient.addColorStop(1, color.replace(')', `, ${alpha2})`).replace('rgb', 'rgba'));
  return gradient;
}

/* ─── DASHBOARD Charts ──────────────────────────────────── */
async function loadDashboard() {
  const [stats, dist, grades, importance] = await Promise.all([
    fetchJSON('/api/stats'),
    fetchJSON('/api/charts/status-distribution'),
    fetchJSON('/api/charts/grade-performance'),
    fetchJSON('/api/charts/feature-importance'),
  ]);

  // Stat cards
  document.getElementById('statTotal').textContent    = stats.total_students.toLocaleString('id-ID');
  document.getElementById('statDropout').textContent  = (stats.target_distribution['Dropout'] || 0).toLocaleString('id-ID');
  document.getElementById('statEnrolled').textContent = (stats.target_distribution['Enrolled'] || 0).toLocaleString('id-ID');
  document.getElementById('statGraduate').textContent = (stats.target_distribution['Graduate'] || 0).toLocaleString('id-ID');
  document.getElementById('statAccuracy').textContent = stats.accuracy + '%';
  document.getElementById('headerAccuracy').textContent = `Akurasi: ${stats.accuracy}%`;

  // Donut
  new Chart(document.getElementById('chartDonut'), {
    type: 'doughnut',
    data: {
      labels: dist.labels,
      datasets: [{
        data: dist.values,
        backgroundColor: [COLORS.red, COLORS.orange, COLORS.green],
        borderColor: 'rgba(255,255,255,0.05)',
        borderWidth: 2,
        hoverOffset: 8,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { padding: 16, boxWidth: 12, borderRadius: 6 } },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.label}: ${ctx.parsed.toLocaleString('id-ID')} siswa`
          }
        }
      },
    },
  });

  // horizontal bar 
  const shortLabels = importance.features.map(f => f.length > 32 ? f.slice(0, 32) + '…' : f);
  new Chart(document.getElementById('chartFeatureImportance'), {
    type: 'bar',
    data: {
      labels: shortLabels.reverse(),
      datasets: [{
        label: 'Importance',
        data: importance.importances.slice().reverse(),
        backgroundColor: importance.importances.map((_, i) =>
          `hsla(${245 + i * 8},80%,65%,0.75)`),
        borderRadius: 6,
      }],
    },
    options: {
      indexAxis: 'y',
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { callback: v => (v * 100).toFixed(1) + '%' } },
        y: { grid: { display: false }, ticks: { font: { size: 11 } } },
      },
    },
  });

  // grade chart 
  function gradeChart(canvasId, gradeKey, color, label) {
    const statuses = ['Dropout', 'Enrolled', 'Graduate'];
    const data = statuses.map(s => grades[gradeKey]?.[s] ?? 0);
    new Chart(document.getElementById(canvasId), {
      type: 'bar',
      data: {
        labels: statuses,
        datasets: [{
          label,
          data,
          backgroundColor: [
            'rgba(255,79,112,0.70)',
            'rgba(255,140,66,0.70)',
            'rgba(0,229,160,0.70)',
          ],
          borderColor: [COLORS.red, COLORS.orange, COLORS.green],
          borderWidth: 1.5,
          borderRadius: 8,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => ` Rata-rata: ${ctx.parsed.y.toFixed(2)}` } },
        },
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: 'rgba(255,255,255,0.05)' }, min: 0, max: 20,
               ticks: { callback: v => v.toFixed(0) } },
        },
      },
    });
  }

  gradeChart('chartGrade1', 'Curricular units 1st sem (grade)', COLORS.cyan,   'Nilai Sem. 1');
  gradeChart('chartGrade2', 'Curricular units 2nd sem (grade)', COLORS.green,  'Nilai Sem. 2');
}

// chart untuk segmentasi 
async function loadSegmentasi() {
  if (document.getElementById('chartCluster')._rendered) return; // lazy once

  const data = await fetchJSON('/api/clusters');
  const stats = await fetchJSON('/api/stats');

// scatter by clusters
  const colors = [
    'rgba(108,99,255,0.65)',
    'rgba(0,212,255,0.65)',
    'rgba(0,229,160,0.65)',
  ];

  const datasets = [0,1,2].map(c => ({
    label: `Cluster ${c}`,
    data: data.pca1
      .map((x, i) => data.clusters[i] === c ? { x, y: data.pca2[i] } : null)
      .filter(Boolean),
    backgroundColor: colors[c],
    pointRadius: 4,
    pointHoverRadius: 6,
  }));

  const scatter = new Chart(document.getElementById('chartCluster'), {
    type: 'scatter',
    data: { datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', labels: { boxWidth: 12, borderRadius: 6, padding: 16 } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const i = ctx.dataIndex;
              const ds = ctx.dataset;
              return ` Cluster ${ds.label.split(' ')[1]} — PCA1: ${ctx.parsed.x.toFixed(2)}, PCA2: ${ctx.parsed.y.toFixed(2)}`;
            }
          }
        },
      },
      scales: {
        x: { title: { display: true, text: 'PCA Component 1', color: '#8892b0' },
             grid: { color: 'rgba(255,255,255,0.04)' } },
        y: { title: { display: true, text: 'PCA Component 2', color: '#8892b0' },
             grid: { color: 'rgba(255,255,255,0.04)' } },
      },
    },
  });

  scatter._rendered = true;
  document.getElementById('chartCluster')._rendered = true;

  // Cluster counts
  const cd = stats.cluster_distribution;
  document.getElementById('clCount0').textContent = `${(cd['0'] || 0).toLocaleString('id-ID')} siswa`;
  document.getElementById('clCount1').textContent = `${(cd['1'] || 0).toLocaleString('id-ID')} siswa`;
  document.getElementById('clCount2').textContent = `${(cd['2'] || 0).toLocaleString('id-ID')} siswa`;
}

// evaluasi
async function loadEvaluasi() {
  if (document.getElementById('chartF1')._rendered) return;

  const report = await fetchJSON('/api/model-report');

  // Table
  const tbody = document.getElementById('reportBody');
  tbody.innerHTML = '';
  const classLabels = { Dropout: 'dropout', Enrolled: 'enrolled', Graduate: 'graduate' };
  report.per_class.forEach(row => {
    const cls = classLabels[row.class] || '';
    tbody.innerHTML += `
      <tr>
        <td><span class="badge-status ${cls}">${row.class}</span></td>
        <td>${(row.precision * 100).toFixed(1)}%</td>
        <td>${(row.recall * 100).toFixed(1)}%</td>
        <td>${(row.f1_score * 100).toFixed(1)}%</td>
        <td>${row.support.toLocaleString('id-ID')}</td>
      </tr>`;
  });

  // F1 bar chart
  const f1Colors = [COLORS.red, COLORS.orange, COLORS.green];
  new Chart(document.getElementById('chartF1'), {
    type: 'bar',
    data: {
      labels: report.per_class.map(r => r.class),
      datasets: [{
        label: 'F1-Score',
        data: report.per_class.map(r => parseFloat((r.f1_score * 100).toFixed(1))),
        backgroundColor: f1Colors.map(c => c + 'b3'),
        borderColor: f1Colors,
        borderWidth: 1.5,
        borderRadius: 10,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ` F1-Score: ${ctx.parsed.y}%` } },
      },
      scales: {
        x: { grid: { display: false } },
        y: { min: 0, max: 100, grid: { color: 'rgba(255,255,255,0.05)' },
             ticks: { callback: v => v + '%' } },
      },
    },
  });

  document.getElementById('chartF1')._rendered = true;
}

/* ─── PREDICTOR ─────────────────────────────────────────── */
function initPredictor() {
  const form = document.getElementById('predictForm');
  const btn  = document.getElementById('btnPredict');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true;
    btn.textContent = '⏳ Memproses...';

    const payload = {
      cu2_approved:     parseFloat(document.getElementById('cu2_approved').value) || 0,
      cu2_grade:        parseFloat(document.getElementById('cu2_grade').value) || 0,
      cu1_approved:     parseFloat(document.getElementById('cu1_approved').value) || 0,
      cu1_grade:        parseFloat(document.getElementById('cu1_grade').value) || 0,
      age:              parseInt(document.getElementById('age').value) || 20,
      cu2_evaluations:  parseFloat(document.getElementById('cu2_eval').value) || 0,
      tuition_up_to_date: parseInt(document.getElementById('tuition').value),
      cu1_evaluations:  parseFloat(document.getElementById('cu1_eval').value) || 0,
      course:           parseInt(document.getElementById('course').value),
      fathers_occupation: parseInt(document.getElementById('fathers_occ').value),
    };

    try {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Gagal terhubung ke server');
      const result = await res.json();
      showResult(result);
    } catch (err) {
      showToast('❌ ' + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = '🎯 Prediksi Status Siswa';
    }
  });
}

function showResult(result) {
  document.getElementById('resultPlaceholder').style.display = 'none';
  const content = document.getElementById('resultContent');
  content.classList.add('visible');

  const label = result.prediction;
  const cls   = label.toLowerCase();

  const emojis = { dropout: '😢', enrolled: '📖', graduate: '🎓' };
  const tips   = {
    dropout:  '⚠️ Siswa ini berpotensi tinggi untuk dropout. Perlu perhatian ekstra dalam monitoring akademik dan dukungan finansial.',
    enrolled: '📊 Siswa masih aktif berkuliah. Perlu pendampingan agar dapat menyelesaikan studi tepat waktu.',
    graduate: '🌟 Siswa ini diprediksi akan lulus! Pertahankan performa akademik yang baik.',
  };

  document.getElementById('resultEmoji').textContent = emojis[cls] || '🎓';
  const labelEl = document.getElementById('resultLabel');
  labelEl.textContent = label;
  labelEl.className = `result-prediction ${cls}`;

  const tipEl = document.getElementById('resultTip');
  tipEl.textContent = tips[cls] || '';
  tipEl.className = `result-tip ${cls}`;

  // Prob bars
  const probsEl = document.getElementById('probBars');
  probsEl.innerHTML = '';
  const probs = result.probabilities;
  const order = ['Dropout', 'Enrolled', 'Graduate'];
  const barCls = { Dropout: 'dropout', Enrolled: 'enrolled', Graduate: 'graduate' };

  order.forEach(k => {
    const pct = probs[k] ?? 0;
    probsEl.innerHTML += `
      <div class="prob-bar-item">
        <span class="prob-bar-label">${k}</span>
        <div class="prob-bar-track">
          <div class="prob-bar-fill ${barCls[k]}" style="width: ${pct}%"></div>
        </div>
        <span class="prob-pct">${pct}%</span>
      </div>`;
  });
}

/* ─── Lazy load tabs ────────────────────────────────────── */
function initTabLazyLoad() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      if (tab === 'segmentasi') loadSegmentasi().catch(err => showToast('Gagal muat cluster: ' + err.message));
      if (tab === 'evaluasi')   loadEvaluasi().catch(err   => showToast('Gagal muat evaluasi: ' + err.message));
    });
  });
}

/* ─── INIT ──────────────────────────────────────────────── */
async function main() {
  initTabs();
  initPredictor();
  initTabLazyLoad();

  try {
    await loadDashboard();
  } catch (err) {
    showToast('Gagal muat dashboard: ' + err.message);
    console.error(err);
  } finally {
    hideLoader();
  }
}

document.addEventListener('DOMContentLoaded', main);

// JavaScript initialization and charts setup
