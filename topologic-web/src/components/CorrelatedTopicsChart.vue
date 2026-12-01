<template>
    <div class="chart-box" :style="{ height }">
        <Line :data="chartData" :options="options" role="img" :aria-label="ariaLabel" />
        <div class="visually-hidden">
            <table>
                <caption>{{ ariaLabel }}</caption>
                <thead>
                    <tr>
                        <th scope="col">Period</th>
                        <th scope="col" v-for="series in allSeries" :key="series.name">Topic {{ series.name }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="(label, index) in labels" :key="label">
                        <td>{{ label }}</td>
                        <td v-for="series in allSeries" :key="series.name">{{ format(series.data[index]) }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>

<script setup>
import { computed } from "vue";
import { Line } from "vue-chartjs";
import { chartReduceMotion, seriesStyles } from "@/charts.js";

const props = defineProps({
    labels: { type: Array, required: true },
    series: { type: Array, required: true },
    topic: { type: Object, required: true },
    ariaLabel: { type: String, required: true },
    height: { type: String, default: "400px" },
});

const format = (value) => (typeof value == "number" ? value.toFixed(3) : value);
const allSeries = computed(() => [...props.series, props.topic]);

const chartData = computed(() => ({
    labels: props.labels,
    datasets: [
        ...props.series.map((series, index) => ({
            label: `Topic ${series.name}`,
            data: series.data,
            borderColor: seriesStyles[index % seriesStyles.length].color,
            borderDash: seriesStyles[index % seriesStyles.length].dash,
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.4,
            fill: false,
        })),
        {
            label: `Topic ${props.topic.name}`,
            data: props.topic.data,
            borderColor: "rgb(173, 66, 66)",
            backgroundColor: "rgba(173, 66, 66, 0.15)",
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.4,
            fill: "origin",
        },
    ],
}));

const options = computed(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: chartReduceMotion() ? false : { duration: 250 },
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    scales: {
        x: { grid: { display: false }, ticks: { color: "#333" } },
        y: { ticks: { color: "#333", callback: (v) => Number(v).toFixed(3) } },
    },
}));
</script>
