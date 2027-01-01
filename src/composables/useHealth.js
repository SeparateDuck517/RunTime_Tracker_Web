// composables/useHealth.js
import { ref } from 'vue';
import config from '../config.js';

const API_BASE = config.API_BASE;

/**
 * 格式化相对更新时间
 * @param {string|number|Date|null} timestamp
 * @returns {string}
 */
export function formatRelativeTime(timestamp) {
    if (!timestamp) return '暂无更新';
    const d = new Date(timestamp);
    if (isNaN(d.getTime())) return '暂无更新';

    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return '刚刚';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`;

    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${mm}/${dd} ${hh}:${mi}`;
}

/**
 * 心率与血氧数据 Composable
 */
export function useHealth() {
    const latest = ref(null);
    const daily = ref(null);
    const period = ref(null);
    const loading = ref(false);
    const error = ref(null);

    const fetchLatest = async () => {
        loading.value = true;
        error.value = null;
        try {
            const response = await fetch(`${API_BASE}/health/latest`);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            const data = await response.json();
            if (data && data.success) {
                latest.value = data;
            } else {
                throw new Error(data?.error || '获取最新健康数据失败');
            }
        } catch (err) {
            error.value = `获取实时健康数据失败: ${err.message}`;
            console.error('获取实时健康数据失败:', err);
        } finally {
            loading.value = false;
        }
    };

    const fetchHealthStats = async ({ type = 'daily', date = '', offset = 0, tzOffset = 8 } = {}) => {
        loading.value = true;
        error.value = null;
        try {
            let url;
            if (type === 'daily') {
                const params = new URLSearchParams({ timezoneOffset: String(tzOffset) });
                if (date) params.set('date', date);
                url = `${API_BASE}/health/daily?${params.toString()}`;
            } else if (type === 'weekly') {
                url = `${API_BASE}/health/weekly?weekOffset=${encodeURIComponent(offset)}&timezoneOffset=${encodeURIComponent(tzOffset)}`;
            } else {
                url = `${API_BASE}/health/monthly?monthOffset=${encodeURIComponent(offset)}&timezoneOffset=${encodeURIComponent(tzOffset)}`;
            }

            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            const data = await response.json();
            if (!data || !data.success) {
                throw new Error(data?.error || '获取健康统计失败');
            }

            if (type === 'daily') {
                daily.value = data;
                period.value = null;
                return {
                    type: 'daily',
                    dateRange: { start: data.date, end: data.date },
                    ...data
                };
            }

            const dateRange = type === 'weekly' ? data.weekRange : data.monthRange;
            daily.value = null;
            period.value = data;
            return {
                type,
                dateRange,
                ...data
            };
        } catch (err) {
            error.value = `获取心率与血氧记录失败: ${err.message}`;
            console.error('获取健康统计失败:', err);
            return null;
        } finally {
            loading.value = false;
        }
    };

    return {
        latest,
        daily,
        period,
        loading,
        error,
        fetchLatest,
        fetchHealthStats,
        formatRelativeTime
    };
}
