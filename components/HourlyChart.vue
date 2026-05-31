<script setup lang="ts">
// Hourly affluence line chart (Chart.js via vue-chartjs). Renders today's volume,
// an optional yesterday comparison, and a capacity reference line. Client-only
// (canvas) — wrap usage in <ClientOnly>.
import { Line } from 'vue-chartjs'
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Filler
} from 'chart.js'
import type { ChartData, ChartOptions } from 'chart.js'

ChartJS.register(Title, Tooltip, Legend, LineElement, PointElement, CategoryScale, LinearScale, Filler)

const { t } = useI18n()

interface HourPoint {
  hour: number
  count: number
}
const props = defineProps<{
  today: HourPoint[]
  yesterday?: HourPoint[] | null
  capacity?: number
  showYesterday?: boolean
}>()

const labels = computed(() => props.today.map((h) => `${String(h.hour).padStart(2, '0')}h`))

const chartData = computed<ChartData<'line'>>(() => {
  const datasets: ChartData<'line'>['datasets'] = [
    {
      label: t('supervisor.chartToday'),
      data: props.today.map((h) => h.count),
      borderColor: '#1d4ed8',
      backgroundColor: 'rgba(29, 78, 216, 0.12)',
      fill: true,
      tension: 0.35,
      pointRadius: 3,
      pointBackgroundColor: '#1d4ed8'
    }
  ]
  if (props.showYesterday && props.yesterday) {
    datasets.push({
      label: t('supervisor.chartYesterday'),
      data: props.yesterday.map((h) => h.count),
      borderColor: '#94a3b8',
      backgroundColor: 'transparent',
      borderDash: [6, 4],
      fill: false,
      tension: 0.35,
      pointRadius: 0
    })
  }
  if (props.capacity) {
    datasets.push({
      label: t('supervisor.chartCapacity'),
      data: props.today.map(() => props.capacity as number),
      borderColor: '#dc2626',
      backgroundColor: 'transparent',
      borderDash: [3, 3],
      fill: false,
      pointRadius: 0
    })
  }
  return { labels: labels.value, datasets }
})

const options: ChartOptions<'line'> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
  scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
}
</script>

<template>
  <Line :data="chartData" :options="options" />
</template>
