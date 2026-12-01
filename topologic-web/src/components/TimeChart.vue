<template>
    <div class="chart-box" :style="{ height }">
        <Line :data="chartData" :options="options" role="img" :aria-label="ariaLabel" />
        <div class="visually-hidden">
            <table>
                <caption>{{ ariaLabel }}</caption>
                <thead>
                    <tr>
                        <th scope="col">Topic</th>
                        <th scope="col" v-for="label in labels" :key="label">{{ label }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="s in series" :key="s.name">
                        <th scope="row">Topic {{ s.name }}</th>
                        <td v-for="(value, index) in s.data" :key="index">{{ value.toFixed(3) }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>

<script setup>
import { computed } from "vue";
import { Line } from "vue-chartjs";
import { chartReduceMotion } from "@/charts.js";

const props = defineProps({
    labels: { type: Array, required: true },
    series: { type: Array, required: true },
    ariaLabel: { type: String, required: true },
    height: { type: String, default: "600px" },
});

const chartData = computed(() => ({
    labels: props.labels,
    datasets: props.series.map((s) => ({
        label: `Topic ${s.name}`,
        data: s.data,
        borderColor: s.color,
        backgroundColor: s.color,
        borderWidth: 1.5,
        pointRadius: 0,
        tension: 0.4,
        fill: false,
    })),
}));

const options = computed(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: chartReduceMotion() ? false : { duration: 250 },
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    scales: {
        x: { grid: { display: false }, ticks: { color: "#333" } },
        y: { beginAtZero: true, ticks: { color: "#333", callback: (v) => Number(v).toFixed(3) } },
    },
}));
</script>
