<script setup>
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue';
import {
  Chart,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  LineController,
  BarElement,
  BarController,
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
  BarElement,
  BarController,
  Filler,
  Title,
  Tooltip,
  Legend
);

const props = defineProps({
  metric: {
    type: String,
    required: true // 'heart_rate' | 'spo2' | 'stress' | 'steps'
  },
  mode: {
    type: String,
    default: 'daily' // 'daily' | 'weekly' | 'monthly'
  },
  points: {
    type: Array,
    default: () => []
  },
  hourlyValues: {
    type: Array,
    default: () => []
  },
  hourlyLabels: {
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

  // 步数使用柱状图（日：24小时分布；周/月：每日总步数）
  if (props.metric === 'steps') {
    if (props.mode === 'daily') {
      const labels = props.hourlyLabels.length === 24
        ? props.hourlyLabels
        : Array.from({ length: 24 }, (_, i) => `${i}时`);
      const values = props.hourlyValues.length === 24
        ? props.hourlyValues
        : Array(24).fill(0);
      return {
        chartType: 'bar',
        labels,
        datasets: [
          {
            label: '每小时步数',
            data: values,
            backgroundColor: 'rgba(16, 185, 129, 0.65)',
            borderColor: '#10b981',
            borderWidth: 1,
            borderRadius: 4
          }
        ],
        beginAtZero: true,
        suggestedMin: 0,
        suggestedMax: Math.max(500, ...values),
        unit: '步',
        showLegend: false,
        textColor,
        gridColor
      };
    }

    const labels = props.days.map(d => d.label);
    const values = props.days.map(d => d.steps?.total ?? 0);
    return {
      chartType: 'bar',
      labels,
      datasets: [
        {
          label: '每日总步数',
          data: values,
          backgroundColor: 'rgba(16, 185, 129, 0.65)',
          borderColor: '#10b981',
          borderWidth: 1,
          borderRadius: 4
        }
      ],
      beginAtZero: true,
      suggestedMin: 0,
      suggestedMax: Math.max(2000, ...values),
      unit: '步',
      showLegend: false,
      textColor,
      gridColor
    };
  }

  // 心率 / 血氧 / 压力 均使用折线图
  const isHr = props.metric === 'heart_rate';
  const isStress = props.metric === 'stress';

  if (props.mode === 'daily') {
    const labels = props.points.map(p => p.time);
    const values = props.points.map(p => p.value);
    const minVal = values.length > 0 ? Math.min(...values) : (isHr ? 50 : (isStress ? 20 : 92));
    const maxVal = values.length > 0 ? Math.max(...values) : (isHr ? 110 : (isStress ? 80 : 100));

    let borderColor = '#0ea5e9';
    let backgroundColor = 'rgba(14, 165, 233, 0.12)';
    let label = '血氧 SpO₂ (%)';
    let unit = '%';
    let radius = 3;
    let suggestedMin = Math.min(90, Math.floor(minVal - 2));
    let suggestedMax = 100;

    if (isHr) {
      borderColor = '#f43f5e';
      backgroundColor = 'rgba(244, 63, 94, 0.12)';
      label = '心率 (bpm)';
      unit = 'bpm';
      radius = values.length > 120 ? 0 : 2;
      suggestedMin = Math.min(45, Math.floor(minVal - 5));
      suggestedMax = Math.max(120, Math.ceil(maxVal + 5));
    } else if (isStress) {
      borderColor = '#8b5cf6';
      backgroundColor = 'rgba(139, 92, 246, 0.14)';
      label = '压力 (分)';
      unit = '分';
      radius = 3;
      suggestedMin = 0;
      suggestedMax = Math.max(80, Math.ceil(maxVal + 10));
    }

    return {
      chartType: 'line',
      labels,
      datasets: [
        {
          label,
          data: values,
          borderColor,
          backgroundColor,
          borderWidth: 2,
          fill: true,
          tension: isHr ? 0.3 : 0.25,
          pointRadius: radius,
          pointHoverRadius: 5,
          pointBackgroundColor: borderColor
        }
      ],
      beginAtZero: isStress,
      suggestedMin,
      suggestedMax,
      unit,
      showLegend: false,
      textColor,
      gridColor
    };
  }

  // weekly / monthly
  const labels = props.days.map(d => d.label);
  if (isHr) {
    return {
      chartType: 'line',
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
      beginAtZero: false,
      suggestedMin: 45,
      suggestedMax: 130,
      unit: 'bpm',
      showLegend: true,
      textColor,
      gridColor
    };
  }

  if (isStress) {
    return {
      chartType: 'line',
      labels,
      datasets: [
        {
          label: '最高压力',
          data: props.days.map(d => d.stress?.max ?? null),
          borderColor: '#f97316',
          backgroundColor: 'rgba(249, 115, 22, 0.08)',
          borderWidth: 1.5,
          borderDash: [5, 4],
          tension: 0.25,
          spanGaps: true,
          pointRadius: 3
        },
        {
          label: '平均压力',
          data: props.days.map(d => d.stress?.avg ?? null),
          borderColor: '#8b5cf6',
          backgroundColor: 'rgba(139, 92, 246, 0.14)',
          borderWidth: 2.5,
          fill: true,
          tension: 0.25,
          spanGaps: true,
          pointRadius: 3.5
        },
        {
          label: '最低压力',
          data: props.days.map(d => d.stress?.min ?? null),
          borderColor: '#22c55e',
          backgroundColor: 'rgba(34, 197, 94, 0.08)',
          borderWidth: 1.5,
          borderDash: [4, 4],
          tension: 0.25,
          spanGaps: true,
          pointRadius: 3
        }
      ],
      beginAtZero: true,
      suggestedMin: 0,
      suggestedMax: 100,
      unit: '分',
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
    chartType: 'line',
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
    beginAtZero: false,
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
    type: cfg.chartType,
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
              const display = cfg.unit === '步' ? Number(v).toLocaleString() : v;
              return `${context.dataset.label}: ${display} ${cfg.unit}`;
            }
          }
        }
      },
      scales: {
        x: {
          ticks: {
            color: cfg.textColor,
            maxTicksLimit: props.mode === 'daily' ? 14 : 15,
            maxRotation: 0
          },
          grid: {
            display: false
          }
        },
        y: {
          beginAtZero: cfg.beginAtZero,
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

watch(
  () => [props.points, props.hourlyValues, props.days, props.mode, props.metric],
  scheduleRender,
  { deep: true }
);
</script>

<template>
  <div class="w-full h-72 relative">
    <canvas ref="canvasRef"></canvas>
  </div>
</template>
