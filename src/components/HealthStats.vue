<script setup>
import { computed, onMounted, watch } from 'vue';
import { useHealth, formatRelativeTime } from '../composables/useHealth.js';
import HealthChart from './charts/HealthChart.vue';

const props = defineProps({
  statsType: {
    type: String,
    default: 'daily'
  },
  timeOffset: {
    type: Number,
    default: 0
  },
  date: {
    type: String,
    default: ''
  },
  serverTzOffset: {
    type: Number,
    default: 8
  },
  refreshTrigger: {
    type: Number,
    default: 0
  },
  latest: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(['stats-update']);

const { daily, period, loading, error, fetchHealthStats } = useHealth();

const loadData = async () => {
  const result = await fetchHealthStats({
    type: props.statsType,
    date: props.date,
    offset: props.timeOffset,
    tzOffset: props.serverTzOffset
  });
  if (result) {
    emit('stats-update', result);
  }
};

const isDaily = computed(() => props.statsType === 'daily');

const hrSummary = computed(() => {
  if (isDaily.value) return daily.value?.summary?.heartRate || {};
  return period.value?.summary?.heartRate || {};
});

const spo2Summary = computed(() => {
  if (isDaily.value) return daily.value?.summary?.spo2 || {};
  return period.value?.summary?.spo2 || {};
});

const stressSummary = computed(() => {
  if (isDaily.value) return daily.value?.summary?.stress || {};
  return period.value?.summary?.stress || {};
});

const stepsSummary = computed(() => {
  if (isDaily.value) return daily.value?.summary?.steps || {};
  return period.value?.summary?.steps || {};
});

const hrPoints = computed(() => daily.value?.heartRatePoints || []);
const spo2Points = computed(() => daily.value?.spo2Points || []);
const stressPoints = computed(() => daily.value?.stressPoints || []);
const hourlySteps = computed(() => daily.value?.hourlySteps || []);
const hourlyLabels = computed(() => daily.value?.hourlyLabels || []);
const periodDays = computed(() => period.value?.days || []);

const hasHrData = computed(() => {
  if (isDaily.value) return hrPoints.value.length > 0;
  return periodDays.value.some(d => d.heartRate?.avg != null || d.heartRate?.max != null);
});

const hasSpo2Data = computed(() => {
  if (isDaily.value) return spo2Points.value.length > 0;
  return periodDays.value.some(d => d.spo2?.avg != null || d.spo2?.min != null);
});

const hasStressData = computed(() => {
  if (isDaily.value) return stressPoints.value.length > 0;
  return periodDays.value.some(d => d.stress?.avg != null || d.stress?.max != null);
});

const hasStepsData = computed(() => {
  if (isDaily.value) return hourlySteps.value.some(v => v > 0) || (stepsSummary.value.total || 0) > 0;
  return periodDays.value.some(d => (d.steps?.total || 0) > 0);
});

const stressGradeLabel = (val) => {
  if (val == null) return '--';
  if (val <= 29) return '放松';
  if (val <= 59) return '正常';
  if (val <= 79) return '中等';
  return '偏高';
};

const hrRangeText = computed(() => {
  const resting = hrSummary.value.resting != null ? `静息 ${hrSummary.value.resting}` : '静息 --';
  const range = (hrSummary.value.min != null && hrSummary.value.max != null)
    ? `${hrSummary.value.min}~${hrSummary.value.max}`
    : '--';
  return `${resting} · ${range} bpm`;
});

const spo2RangeText = computed(() => {
  const avg = spo2Summary.value.avg != null ? `均值 ${spo2Summary.value.avg}%` : '均值 --';
  const range = (spo2Summary.value.min != null && spo2Summary.value.max != null)
    ? `${spo2Summary.value.min}~${spo2Summary.value.max}%`
    : '--';
  return `${avg} · ${range}`;
});

const stressRangeText = computed(() => {
  const avg = stressSummary.value.avg != null ? `均值 ${stressSummary.value.avg}` : '均值 --';
  const range = (stressSummary.value.min != null && stressSummary.value.max != null)
    ? `${stressSummary.value.min}~${stressSummary.value.max}`
    : '--';
  return `${avg} · ${range}`;
});

const stepsPrimaryDisplay = computed(() => {
  const v = isDaily.value ? stepsSummary.value.total : stepsSummary.value.avg;
  return v != null ? Number(v).toLocaleString() : '--';
});

const stepsSubText = computed(() => {
  const parts = [];
  if (!isDaily.value && stepsSummary.value.total != null) {
    parts.push(`总计 ${Number(stepsSummary.value.total).toLocaleString()} 步`);
  }
  if (stepsSummary.value.distanceMeters != null) {
    parts.push(`${(stepsSummary.value.distanceMeters / 1000).toFixed(2)} km`);
  }
  if (stepsSummary.value.caloriesKcal != null) {
    parts.push(`${Math.round(stepsSummary.value.caloriesKcal)} 千卡`);
  }
  if (isDaily.value && stepsSummary.value.goal) {
    parts.push(`目标 ${Number(stepsSummary.value.goal).toLocaleString()}`);
  }
  return parts.join(' · ') || '暂无步数明细';
});

const syncHint = computed(() => {
  const s = props.latest?.sync;
  if (!s) return '';
  if (s.lastError) return `最近同步失败：${s.lastError}`;
  if (s.lastSyncAt) return `上次同步：${formatRelativeTime(s.lastSyncAt)} · 每 ${s.intervalMinutes || 1} 分钟自动更新`;
  if (!s.configured) return '后端尚未配置华为运动健康 Token';
  return '';
});

onMounted(loadData);

watch(
  () => [props.statsType, props.timeOffset, props.date, props.serverTzOffset, props.refreshTrigger],
  loadData
);
</script>

<template>
  <div class="w-full">
    <!-- 错误提示 -->
    <div v-if="error" class="bg-red-100 border border-red-400 text-red-700 dark:bg-red-950/50 dark:border-red-800 dark:text-red-300 px-4 py-3 rounded mb-4 text-sm">
      {{ error }}
    </div>

    <!-- 同步状态小字 -->
    <div v-if="syncHint" class="text-xs text-gray-500 dark:text-gray-400 mb-4 flex items-center justify-between gap-2">
      <span class="truncate">{{ syncHint }}</span>
      <span v-if="daily?.device || latest?.device" class="shrink-0 px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
        {{ daily?.device || latest?.device }}
      </span>
    </div>

    <!-- 4 个核心体征汇总卡片：心率 / 血氧 / 压力 / 步数 -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div class="bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/60 transition-colors duration-200 p-4 rounded-lg shadow-md">
        <p class="text-sm text-rose-700 dark:text-rose-300">{{ isDaily ? '最新心率' : '平均心率' }}</p>
        <p class="text-xl md:text-2xl font-bold text-rose-600 dark:text-rose-200 mt-1 tabular-nums">
          {{ isDaily ? (hrSummary.latest ?? '--') : (hrSummary.avg ?? '--') }}
          <span class="text-xs font-normal">bpm</span>
        </p>
        <p class="text-xs text-rose-600/75 dark:text-rose-300/65 mt-1 truncate">{{ hrRangeText }}</p>
      </div>

      <div class="bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-950/60 transition-colors duration-200 p-4 rounded-lg shadow-md">
        <p class="text-sm text-sky-700 dark:text-sky-300">{{ isDaily ? '最新血氧' : '平均血氧' }}</p>
        <p class="text-xl md:text-2xl font-bold text-sky-600 dark:text-sky-200 mt-1 tabular-nums">
          {{ isDaily ? (spo2Summary.latest ?? '--') : (spo2Summary.avg ?? '--') }}
          <span class="text-xs font-normal">%</span>
        </p>
        <p class="text-xs text-sky-600/75 dark:text-sky-300/65 mt-1 truncate">{{ spo2RangeText }}</p>
      </div>

      <div class="bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/40 dark:hover:bg-violet-950/60 transition-colors duration-200 p-4 rounded-lg shadow-md">
        <div class="flex items-center justify-between">
          <p class="text-sm text-violet-700 dark:text-violet-300">{{ isDaily ? '最新压力' : '平均压力' }}</p>
          <span class="text-[11px] px-1.5 py-0.5 rounded bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300">
            {{ stressGradeLabel(isDaily ? stressSummary.latest : stressSummary.avg) }}
          </span>
        </div>
        <p class="text-xl md:text-2xl font-bold text-violet-600 dark:text-violet-200 mt-1 tabular-nums">
          {{ isDaily ? (stressSummary.latest ?? '--') : (stressSummary.avg ?? '--') }}
          <span class="text-xs font-normal">分</span>
        </p>
        <p class="text-xs text-violet-600/75 dark:text-violet-300/65 mt-1 truncate">{{ stressRangeText }}</p>
      </div>

      <div class="bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/60 transition-colors duration-200 p-4 rounded-lg shadow-md">
        <p class="text-sm text-emerald-700 dark:text-emerald-300">{{ isDaily ? '今日步数' : '日均步数' }}</p>
        <p class="text-xl md:text-2xl font-bold text-emerald-600 dark:text-emerald-200 mt-1 tabular-nums whitespace-nowrap">
          {{ stepsPrimaryDisplay }}
          <span class="text-xs font-normal">步</span>
        </p>
        <p class="text-xs text-emerald-700/75 dark:text-emerald-300/65 mt-1 truncate" :title="stepsSubText">
          {{ stepsSubText }}
        </p>
      </div>
    </div>

    <!-- 图表区域（全宽，避免全局 .space-y-6 限制） -->
    <div class="flex flex-col gap-6 w-full">
      <!-- 1. 心率 -->
      <div class="w-full p-4 rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-[#1d1f20]">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-base font-semibold text-gray-800 dark:text-gray-100">
            {{ isDaily ? '心率变化曲线' : '心率趋势' }}
          </h3>
          <span v-if="isDaily && hrPoints.length" class="text-xs text-gray-400">
            {{ hrPoints.length }} 个采样点 · 均值 {{ hrSummary.avg ?? '--' }} bpm
          </span>
        </div>

        <div v-if="loading && !hasHrData" class="h-72 flex items-center justify-center text-sm text-gray-400">
          加载中...
        </div>
        <HealthChart
          v-else-if="hasHrData"
          metric="heart_rate"
          :mode="statsType"
          :points="hrPoints"
          :days="periodDays"
        />
        <div v-else class="h-48 flex items-center justify-center text-sm text-gray-400">
          当前时间段暂无心率数据
        </div>
      </div>

      <!-- 2. 血氧 -->
      <div class="w-full p-4 rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-[#1d1f20]">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-base font-semibold text-gray-800 dark:text-gray-100">
            {{ isDaily ? '血氧饱和度记录 (SpO₂)' : '血氧趋势 (SpO₂)' }}
          </h3>
          <span v-if="isDaily && spo2Points.length" class="text-xs text-gray-400">
            {{ spo2Points.length }} 个采样点 · 均值 {{ spo2Summary.avg ?? '--' }}%
          </span>
        </div>

        <div v-if="loading && !hasSpo2Data" class="h-72 flex items-center justify-center text-sm text-gray-400">
          加载中...
        </div>
        <HealthChart
          v-else-if="hasSpo2Data"
          metric="spo2"
          :mode="statsType"
          :points="spo2Points"
          :days="periodDays"
        />
        <div v-else class="h-48 flex items-center justify-center text-sm text-gray-400">
          当前时间段暂无血氧数据
        </div>
      </div>

      <!-- 3. 压力 -->
      <div class="w-full p-4 rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-[#1d1f20]">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-base font-semibold text-gray-800 dark:text-gray-100">
            {{ isDaily ? '压力变化曲线' : '压力趋势' }}
          </h3>
          <span v-if="isDaily && stressPoints.length" class="text-xs text-gray-400">
            {{ stressPoints.length }} 个采样点 · 均值 {{ stressSummary.avg ?? '--' }} 分 ({{ stressGradeLabel(stressSummary.avg) }})
          </span>
        </div>

        <div v-if="loading && !hasStressData" class="h-72 flex items-center justify-center text-sm text-gray-400">
          加载中...
        </div>
        <HealthChart
          v-else-if="hasStressData"
          metric="stress"
          :mode="statsType"
          :points="stressPoints"
          :days="periodDays"
        />
        <div v-else class="h-48 flex items-center justify-center text-sm text-gray-400">
          当前时间段暂无压力数据
        </div>
      </div>

      <!-- 4. 步数 -->
      <div class="w-full p-4 rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-[#1d1f20]">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-base font-semibold text-gray-800 dark:text-gray-100">
            {{ isDaily ? '24小时步数分布' : '每日步数统计' }}
          </h3>
          <span v-if="hasStepsData" class="text-xs text-gray-400">
            {{ stepsSubText }}
          </span>
        </div>

        <div v-if="loading && !hasStepsData" class="h-72 flex items-center justify-center text-sm text-gray-400">
          加载中...
        </div>
        <HealthChart
          v-else-if="hasStepsData"
          metric="steps"
          :mode="statsType"
          :hourly-values="hourlySteps"
          :hourly-labels="hourlyLabels"
          :days="periodDays"
        />
        <div v-else class="h-48 flex items-center justify-center text-sm text-gray-400">
          当前时间段暂无步数数据
        </div>
      </div>
    </div>
  </div>
</template>
