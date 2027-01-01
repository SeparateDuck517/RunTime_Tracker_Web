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

const hrPoints = computed(() => daily.value?.heartRatePoints || []);
const spo2Points = computed(() => daily.value?.spo2Points || []);
const periodDays = computed(() => period.value?.days || []);

const hasHrData = computed(() => {
  if (isDaily.value) return hrPoints.value.length > 0;
  return periodDays.value.some(d => d.heartRate?.avg != null || d.heartRate?.max != null);
});

const hasSpo2Data = computed(() => {
  if (isDaily.value) return spo2Points.value.length > 0;
  return periodDays.value.some(d => d.spo2?.avg != null || d.spo2?.min != null);
});

const hrRangeDisplay = computed(() => {
  if (hrSummary.value.min == null || hrSummary.value.max == null) return '--';
  return `${hrSummary.value.min} ~ ${hrSummary.value.max}`;
});

const spo2RangeDisplay = computed(() => {
  if (spo2Summary.value.min == null || spo2Summary.value.max == null) return '--';
  return `${spo2Summary.value.min}% ~ ${spo2Summary.value.max}%`;
});

const latestHrSubtext = computed(() => {
  if (isDaily.value) {
    if (hrSummary.value.latestTime) return formatRelativeTime(hrSummary.value.latestTime);
    return `共 ${hrSummary.value.count || 0} 条采样`;
  }
  return '周期日均';
});

const latestSpo2Subtext = computed(() => {
  if (isDaily.value) {
    if (spo2Summary.value.latestTime) return formatRelativeTime(spo2Summary.value.latestTime);
    return `共 ${spo2Summary.value.count || 0} 条采样`;
  }
  return '周期日均';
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
  <div>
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

    <!-- 4 个汇总卡片 -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div class="bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/60 transition-colors duration-200 p-4 rounded-lg shadow-md">
        <p class="text-sm text-rose-700 dark:text-rose-300">{{ isDaily ? '最新心率' : '平均心率' }}</p>
        <p class="text-xl md:text-2xl font-bold text-rose-600 dark:text-rose-200 mt-1 tabular-nums">
          {{ isDaily ? (hrSummary.latest ?? '--') : (hrSummary.avg ?? '--') }}
          <span class="text-xs font-normal">bpm</span>
        </p>
        <p class="text-xs text-rose-600/70 dark:text-rose-300/60 mt-1 truncate">{{ latestHrSubtext }}</p>
      </div>

      <div class="bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-950/60 transition-colors duration-200 p-4 rounded-lg shadow-md">
        <p class="text-sm text-amber-700 dark:text-amber-300">心率区间</p>
        <p class="text-xl md:text-2xl font-bold text-amber-600 dark:text-amber-200 mt-1 tabular-nums whitespace-nowrap">
          {{ hrRangeDisplay }}
          <span class="text-xs font-normal">bpm</span>
        </p>
        <p class="text-xs text-amber-700/70 dark:text-amber-300/60 mt-1">
          静息 {{ hrSummary.resting ?? '--' }} bpm
        </p>
      </div>

      <div class="bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-950/60 transition-colors duration-200 p-4 rounded-lg shadow-md">
        <p class="text-sm text-sky-700 dark:text-sky-300">{{ isDaily ? '最新血氧' : '平均血氧' }}</p>
        <p class="text-xl md:text-2xl font-bold text-sky-600 dark:text-sky-200 mt-1 tabular-nums">
          {{ isDaily ? (spo2Summary.latest ?? '--') : (spo2Summary.avg ?? '--') }}
          <span class="text-xs font-normal">%</span>
        </p>
        <p class="text-xs text-sky-600/70 dark:text-sky-300/60 mt-1 truncate">{{ latestSpo2Subtext }}</p>
      </div>

      <div class="bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/60 transition-colors duration-200 p-4 rounded-lg shadow-md">
        <p class="text-sm text-emerald-700 dark:text-emerald-300">血氧区间</p>
        <p class="text-xl md:text-2xl font-bold text-emerald-600 dark:text-emerald-200 mt-1 tabular-nums whitespace-nowrap">
          {{ spo2RangeDisplay }}
        </p>
        <p class="text-xs text-emerald-700/70 dark:text-emerald-300/60 mt-1">
          <template v-if="isDaily">共 {{ spo2Summary.count || 0 }} 次记录</template>
          <template v-else>均值 {{ spo2Summary.avg ?? '--' }}%</template>
        </p>
      </div>
    </div>

    <!-- 图表区域（避免使用被全局样式限制为 320px 宽度的 space-y-6） -->
    <div class="flex flex-col gap-6 w-full">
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
    </div>
  </div>
</template>
