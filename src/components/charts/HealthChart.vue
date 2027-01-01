<script setup>
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue';
import {
  Chart,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  LineController,
  Filler,
  Title,
  Tooltip,
  Legend
} from 'chart.js';

Chart.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  LineController,
  Filler,
  Title,
  Tooltip,
  Legend
);

const props = defineProps({
  metric: {
    type: String,
    required: true // 'heart_rate' | 'spo2'
  },
  mode: {
    type: String,
    default: 'daily' // 'daily' | 'weekly' | 'monthly'
  },
  points: {
    type: Array,
    default: () => []
  },
  days: {
    type: Array,
    default: () => []
  }
});

const canvasRef = ref(null);
let chartInstance = null;
let themeObserver = null;

const isDarkMode = () => document.documentElement.classList.contains('dark');

const buildConfig = () => {
  const dark = isDarkMode();
  const textColor = dark ? '#cbd5e1' : '#475569';
  const gridColor = dark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.25)';

  const isHr = props.metric === 'heart_rate';

  if (props.mode === 'daily') {
    const labels = props.points.map(p => p.time);
    const values = props.points.map(p => p.value);
    const minVal = values.length > 0 ? Math.min(...values) : (isHr ? 50 : 92);
    const maxVal = values.length > 0 ? Math.max(...values) : (isHr ? 110 : 100);
    const radius = isHr ? (values.length > 120 ? 0 : 2) : 3;

    return {
      labels,
      datasets: [
        {
          label: isHr ? '心率 (bpm)' : '血氧 SpO₂ (%)',
          data: values,
          borderColor: isHr ? '#f43f5e' : '#0ea5e9',
          backgroundColor: isHr ? 'rgba(244, 63, 94, 0.12)' : 'rgba(14, 165, 233, 0.12)',
          borderWidth: 2,
          fill: true,
          tension: isHr ? 0.3 : 0.2,
          pointRadius: radius,
          pointHoverRadius: 5,
          pointBackgroundColor: isHr ? '#f43f5e' : '#0ea5e9'
        }
      ],
      suggestedMin: isHr ? Math.min(45, Math.floor(minVal - 5)) : Math.min(90, Math.floor(minVal - 2)),
      suggestedMax: isHr ? Math.max(120, Math.ceil(maxVal + 5)) : 100,
      unit: isHr ? 'bpm' : '%',
      showLegend: false,
      textColor,
      gridColor
    };
  }

  // weekly / monthly
  const labels = props.days.map(d => d.label);
  if (isHr) {
    return {
      labels,
      datasets: [
        {
          label: '最高心率',
          data: props.days.map(d => d.heartRate?.max ?? null),
          borderColor: '#f59e0b',
          backgroundColor: 'rgba(245, 158, 11, 0.08)',
          borderWidth: 1.5,
          borderDash: [5, 4],
          tension: 0.25,
          spanGaps: true,
          pointRadius: 3
        },
        {
          label: '平均心率',
          data: props.days.map(d => d.heartRate?.avg ?? null),
          borderColor: '#f43f5e',
          backgroundColor: 'rgba(244, 63, 94, 0.12)',
          borderWidth: 2.5,
          fill: true,
          tension: 0.25,
          spanGaps: true,
          pointRadius: 3.5
        },
        {
          label: '静息/最低心率',
          data: props.days.map(d => d.heartRate?.resting ?? d.heartRate?.min ?? null),
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.08)',
          borderWidth: 1.5,
          borderDash: [4, 4],
          tension: 0.25,
          spanGaps: true,
          pointRadius: 3
        }
      ],
      suggestedMin: 45,
      suggestedMax: 130,
      unit: 'bpm',
      showLegend: true,
      textColor,
      gridColor
    };
  }

  const allSpo2 = props.days
    .flatMap(d => [d.spo2?.avg, d.spo2?.min])
    .filter(v => v !== null && v !== undefined);
  const minSpo2 = allSpo2.length > 0 ? Math.min(...allSpo2) : 92;

  return {
    labels,
    datasets: [
      {
        label: '平均血氧',
        data: props.days.map(d => d.spo2?.avg ?? null),
        borderColor: '#0ea5e9',
        backgroundColor: 'rgba(14, 165, 233, 0.12)',
        borderWidth: 2.5,
        fill: true,
        tension: 0.25,
        spanGaps: true,
        pointRadius: 3.5
      },
      {
        label: '最低血氧',
        data: props.days.map(d => d.spo2?.min ?? null),
        borderColor: '#818cf8',
        backgroundColor: 'rgba(129, 140, 248, 0.08)',
        borderWidth: 1.5,
        borderDash: [4, 4],
        tension: 0.25,
        spanGaps: true,
        pointRadius: 3
      }
    ],
    suggestedMin: Math.min(90, Math.floor(minSpo2 - 2)),
    suggestedMax: 100,
    unit: '%',
    showLegend: true,
    textColor,
    gridColor
  };
};

const renderChart = () => {
  const ctx = canvasRef.value?.getContext('2d');
  if (!ctx) return;

  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }

  const cfg = buildConfig();
  if (cfg.labels.length === 0) return;

  chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: cfg.labels,
      datasets: cfg.datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      plugins: {
        legend: {
          display: cfg.showLegend,
          labels: {
            color: cfg.textColor,
            boxWidth: 12,
            font: { size: 12 }
          }
        },
        tooltip: {
          callbacks: {
            label: (context) => {
              const v = context.parsed.y;
              if (v === null || v === undefined) return `${context.dataset.label}: --`;
              return `${context.dataset.label}: ${v} ${cfg.unit}`;
            }
          }
        }
      },
      scales: {
        x: {
          ticks: {
            color: cfg.textColor,
            maxTicksLimit: props.mode === 'daily' ? 12 : 15,
            maxRotation: 0
          },
          grid: {
            display: false
          }
        },
        y: {
          suggestedMin: cfg.suggestedMin,
          suggestedMax: cfg.suggestedMax,
          ticks: {
            color: cfg.textColor
          },
          grid: {
            color: cfg.gridColor
          },
          title: {
            display: true,
            text: cfg.unit,
            color: cfg.textColor
          }
        }
      },
      animation: {
        duration: 300
      }
    }
  });
};

const scheduleRender = () => {
  nextTick(renderChart);
};

onMounted(() => {
  scheduleRender();
  themeObserver = new MutationObserver(() => {
    scheduleRender();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class']
  });
});

onUnmounted(() => {
  if (themeObserver) {
    themeObserver.disconnect();
    themeObserver = null;
  }
  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }
});

watch(() => [props.points, props.days, props.mode, props.metric], scheduleRender, { deep: true });
</script>

<template>
  <div class="w-full h-64 relative">
    <canvas ref="canvasRef"></canvas>
  </div>
</template>
