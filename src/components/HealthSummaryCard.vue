<script setup>
import { ref, computed } from 'vue';
import { formatRelativeTime } from '../composables/useHealth.js';

const props = defineProps({
  latest: {
    type: Object,
    default: null
  },
  active: {
    type: Boolean,
    default: false
  },
  loading: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['select', 'refresh']);

const isExpanded = ref(false);

const hr = computed(() => props.latest?.heartRate || {});
const spo2 = computed(() => props.latest?.spo2 || {});
const stress = computed(() => props.latest?.stress || {});
const steps = computed(() => props.latest?.steps || {});

const updatedText = computed(() => {
  const ts = props.latest?.sync?.lastSyncAt || hr.value.timestamp || spo2.value.timestamp;
  return formatRelativeTime(ts);
});

const updatedTooltip = computed(() => {
  const parts = [];
  if (props.latest?.sync?.lastSyncAt) {
    parts.push(`云端同步：${formatRelativeTime(props.latest.sync.lastSyncAt)}`);
  }
  if (hr.value.timestamp) {
    parts.push(`心率测量：${formatRelativeTime(hr.value.timestamp)}`);
  }
  if (spo2.value.timestamp) {
    parts.push(`血氧测量：${formatRelativeTime(spo2.value.timestamp)}`);
  }
  if (stress.value.timestamp) {
    parts.push(`压力测量：${formatRelativeTime(stress.value.timestamp)}`);
  }
  return parts.join(' | ');
});

const hrRangeText = computed(() => {
  const resting = hr.value.resting != null ? `静息 ${hr.value.resting}` : '静息 --';
  const range = (hr.value.min != null && hr.value.max != null)
    ? `${hr.value.min}~${hr.value.max}`
    : '--';
  return `${resting} · ${range}`;
});

const spo2RangeText = computed(() => {
  const avg = spo2.value.avg != null ? `均 ${spo2.value.avg}%` : '均 --';
  const range = (spo2.value.min != null && spo2.value.max != null)
    ? `${spo2.value.min}~${spo2.value.max}%`
    : '--';
  return `${avg} · ${range}`;
});

const stressLevelText = computed(() => {
  const v = stress.value.value;
  if (v == null) return '';
  if (v <= 29) return '放松';
  if (v <= 59) return '正常';
  if (v <= 79) return '中等';
  return '偏高';
});

const stressRangeText = computed(() => {
  const avg = stress.value.avg != null ? `均值 ${stress.value.avg}` : '均值 --';
  const range = (stress.value.min != null && stress.value.max != null)
    ? `${stress.value.min}~${stress.value.max}`
    : '--';
  return `${avg} · ${range}`;
});

const stepsDisplay = computed(() => {
  if (steps.value.value == null) return '--';
  return Number(steps.value.value).toLocaleString();
});

const stepsProgress = computed(() => {
  const val = Number(steps.value.value || 0);
  const goal = Number(steps.value.goal || 10000);
  if (!goal || val <= 0) return 0;
  return Math.min(100, Math.round((val / goal) * 100));
});

const stepsSubText = computed(() => {
  const goal = steps.value.goal ? `目标 ${Number(steps.value.goal).toLocaleString()}` : '今日步数';
  const km = steps.value.distanceMeters != null
    ? `${(steps.value.distanceMeters / 1000).toFixed(2)}km`
    : '';
  return km ? `${km} · ${goal}` : goal;
});
</script>

<template>
  <div
    @click="emit('select')"
    role="button"
    tabindex="0"
    @keydown.enter="emit('select')"
    @keydown.space.prevent="emit('select')"
    :class="[
      'bg-white rounded-lg not-dark:shadow-md p-5 dark:bg-[#181a1b] cursor-pointer transition-all duration-200 border',
      active
        ? 'ring-2 ring-rose-400/70 border-rose-300 dark:border-rose-500/60'
        : 'border-transparent hover:border-rose-200 dark:hover:border-rose-900/60'
    ]"
  >
    <!-- 顶部标题行 -->
    <div class="flex items-center justify-between gap-2 mb-3">
      <div class="flex items-center gap-2 min-w-0">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-rose-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3 12h4l2-7 4 14 2-7h6" />
        </svg>
        <span class="text-sm font-semibold text-gray-800 dark:text-gray-100 whitespace-nowrap">实时体征</span>
        <span
          v-if="latest?.device"
          class="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400 truncate max-w-[110px]"
          :title="latest.device"
        >
          {{ latest.device }}
        </span>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
        <span class="text-[11px] text-gray-400 dark:text-gray-500 whitespace-nowrap" :title="updatedTooltip">{{ updatedText }}</span>
        <button
          type="button"
          @click.stop="emit('refresh')"
          class="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
          title="刷新健康数据"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-3.5 w-3.5"
            :class="{ 'animate-spin': loading }"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>
    </div>

    <!-- 默认显示第一行：心率 / 血氧 -->
    <div class="grid grid-cols-2 gap-2.5">
      <!-- 心率 -->
      <div class="rounded-lg p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40 transition-colors">
        <div class="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5 hr-pulse" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
          心率
        </div>
        <div class="mt-1 flex items-baseline gap-1">
          <span class="text-xl font-bold text-rose-600 dark:text-rose-300 tabular-nums">
            {{ hr.value ?? '--' }}
          </span>
          <span class="text-xs text-rose-500/80 dark:text-rose-400/80">bpm</span>
        </div>
        <p class="mt-1 text-[11px] text-rose-700/70 dark:text-rose-300/60 truncate">
          {{ hrRangeText }}
        </p>
      </div>

      <!-- 血氧 -->
      <div class="rounded-lg p-3 bg-sky-50 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40 transition-colors">
        <div class="flex items-center gap-1.5 text-xs text-sky-600 dark:text-sky-400 font-medium">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
          </svg>
          血氧
        </div>
        <div class="mt-1 flex items-baseline gap-1">
          <span class="text-xl font-bold text-sky-600 dark:text-sky-300 tabular-nums">
            {{ spo2.value ?? '--' }}
          </span>
          <span class="text-xs text-sky-500/80 dark:text-sky-400/80">%</span>
        </div>
        <p class="mt-1 text-[11px] text-sky-700/70 dark:text-sky-300/60 truncate">
          {{ spo2RangeText }}
        </p>
      </div>
    </div>

    <!-- 手动展开第二行：压力 / 步数 -->
    <Transition name="expand-row">
      <div v-if="isExpanded" class="grid grid-cols-2 gap-2.5 mt-2.5">
        <!-- 压力 -->
        <div class="rounded-lg p-3 bg-violet-50 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/40 transition-colors">
          <div class="flex items-center justify-between text-xs text-violet-600 dark:text-violet-400 font-medium">
            <span class="flex items-center gap-1.5">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              压力
            </span>
            <span v-if="stressLevelText" class="text-[10px] px-1.5 py-0.2 rounded bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300">
              {{ stressLevelText }}
            </span>
          </div>
          <div class="mt-1 flex items-baseline gap-1">
            <span class="text-xl font-bold text-violet-600 dark:text-violet-300 tabular-nums">
              {{ stress.value ?? '--' }}
            </span>
            <span class="text-xs text-violet-500/80 dark:text-violet-400/80">分</span>
          </div>
          <p class="mt-1 text-[11px] text-violet-700/70 dark:text-violet-300/60 truncate">
            {{ stressRangeText }}
          </p>
        </div>

        <!-- 步数 -->
        <div class="rounded-lg p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 transition-colors">
          <div class="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400 font-medium">
            <span class="flex items-center gap-1.5">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
              步数
            </span>
            <span v-if="steps.value != null" class="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 tabular-nums">
              {{ stepsProgress }}%
            </span>
          </div>
          <div class="mt-1 flex items-baseline gap-1">
            <span class="text-xl font-bold text-emerald-600 dark:text-emerald-300 tabular-nums">
              {{ stepsDisplay }}
            </span>
            <span class="text-xs text-emerald-500/80 dark:text-emerald-400/80">步</span>
          </div>
          <div class="mt-1.5 w-full h-1 rounded-full bg-emerald-200/70 dark:bg-emerald-900/60 overflow-hidden">
            <div class="h-full rounded-full bg-emerald-500 transition-all duration-300" :style="{ width: `${stepsProgress}%` }"></div>
          </div>
          <p class="mt-1 text-[11px] text-emerald-700/70 dark:text-emerald-300/60 truncate">
            {{ stepsSubText }}
          </p>
        </div>
      </div>
    </Transition>

    <!-- 底部提示 + 手动展开/收起按钮 -->
    <div class="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
      <span v-if="latest?.sync?.lastError" class="text-amber-600 dark:text-amber-400 truncate max-w-[160px]" :title="latest.sync.lastError">
        同步异常，点击查看
      </span>
      <span v-else class="text-gray-400 dark:text-gray-500 truncate">
        {{ active ? '正在查看体征记录' : '点击查看详情曲线 →' }}
      </span>

      <button
        type="button"
        @click.stop="isExpanded = !isExpanded"
        class="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-800 transition-colors"
      >
        <span>{{ isExpanded ? '收起' : '压力/步数' }}</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-3 w-3 transition-transform duration-200"
          :class="{ 'rotate-180': isExpanded }"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
    </div>
  </div>
</template>

<style scoped>
@keyframes hr-beat {
  0%, 100% {
    transform: scale(1);
  }
  15% {
    transform: scale(1.18);
  }
  30% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.1);
  }
}

.hr-pulse {
  animation: hr-beat 1.8s ease-in-out infinite;
}

.expand-row-enter-active,
.expand-row-leave-active {
  transition: all 0.2s ease;
  overflow: hidden;
}

.expand-row-enter-from,
.expand-row-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
