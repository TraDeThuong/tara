<script setup lang="ts">
import type { EChartsCoreOption } from 'echarts/core';
import { use } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { BarChart, LineChart, RadarChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  RadarComponent,
  TooltipComponent,
} from 'echarts/components';
import VChart from 'vue-echarts';

use([
  CanvasRenderer,
  RadarChart,
  BarChart,
  LineChart,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  RadarComponent,
]);

withDefaults(
  defineProps<{
    option: EChartsCoreOption;
    heightClass?: string;
  }>(),
  {
    heightClass: 'h-64',
  },
);
</script>

<template>
  <ClientOnly>
    <div class="w-full" :class="heightClass">
      <VChart class="h-full w-full" :option="option" autoresize />
    </div>
    <template #fallback>
      <div
        class="flex w-full items-center justify-center rounded-xl border border-(--glass-border) bg-(--surface-elevated)/30 font-mono text-xs text-(--ink-muted)"
        :class="heightClass"
      >
        Loading chart...
      </div>
    </template>
  </ClientOnly>
</template>
