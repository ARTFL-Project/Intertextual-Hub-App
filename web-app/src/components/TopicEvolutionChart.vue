<template>
    <div class="chart-box" :style="{ height }">
        <Bar
            ref="chart"
            :data="chartData"
            :options="options"
            role="img"
            :aria-label="ariaLabel"
            :aria-describedby="`${id}-instructions`"
            tabindex="0"
            @keydown="onKey"
            @blur="clearActive"
        />
        <p class="visually-hidden" :id="`${id}-instructions`">
            Use the left and right arrow keys to move between periods, and Enter to list the documents of a period.
        </p>
        <div class="visually-hidden">
            <table>
                <caption>{{ caption }}</caption>
                <thead>
                    <tr><th scope="col">Period</th><th scope="col">{{ valueLabel }}</th></tr>
                </thead>
                <tbody>
                    <tr v-for="(label, index) in labels" :key="label">
                        <td>{{ periodOf(index) }}</td>
                        <td>{{ values[index] }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>

<script setup>
import { computed, ref, useId } from "vue";
import { Bar } from "vue-chartjs";
import { chartReduceMotion } from "@/charts.js";

const props = defineProps({
    labels: { type: Array, required: true },
    values: { type: Array, required: true },
    interval: { type: [Number, String], default: 10 },
    ariaLabel: { type: String, required: true },
    caption: { type: String, required: true },
    valueLabel: { type: String, default: "Weight (%)" },
    color: { type: String, default: "rgb(173, 66, 66)" },
    height: { type: String, default: "300px" },
});
const emit = defineEmits(["select"]);

const id = `chart-${useId()}`;
const chart = ref(null);
const active = ref(-1);

function periodOf(index) {
    const start = parseInt(props.labels[index]);
    return `${start}-${start + parseInt(props.interval) - 1}`;
}

const chartData = computed(() => ({
    labels: props.labels,
    datasets: [{ label: props.valueLabel, data: props.values, backgroundColor: props.color, hoverBackgroundColor: "rgb(95, 2, 2)" }],
}));

const options = computed(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: chartReduceMotion() ? false : { duration: 250 },
    plugins: {
        legend: { display: false },
        barValues: { display: true },
        tooltip: { callbacks: { title: (items) => periodOf(items[0].dataIndex) } },
    },
    scales: {
        x: { grid: { display: false }, ticks: { color: "#333" } },
        y: { beginAtZero: true, ticks: { color: "#333", callback: (v) => Number(v).toFixed(2) } },
    },
    onClick: (event, elements) => {
        if (elements.length) emit("select", props.labels[elements[0].index]);
    },
    onHover: (event, elements) => {
        event.native.target.style.cursor = elements.length ? "pointer" : "default";
    },
}));

function instance() {
    return chart.value?.chart;
}

function showActive() {
    const c = instance();
    if (!c || active.value < 0) return;
    c.setActiveElements([{ datasetIndex: 0, index: active.value }]);
    c.tooltip.setActiveElements([{ datasetIndex: 0, index: active.value }], { x: 0, y: 0 });
    c.update("none");
}

function clearActive() {
    const c = instance();
    if (!c) return;
    c.setActiveElements([]);
    c.tooltip.setActiveElements([], { x: 0, y: 0 });
    c.update("none");
}

function onKey(event) {
    const last = props.labels.length - 1;
    const moves = { ArrowLeft: Math.max(0, active.value - 1), ArrowRight: Math.min(last, active.value + 1), Home: 0, End: last };
    if (event.key in moves) {
        event.preventDefault();
        active.value = active.value < 0 && event.key == "ArrowRight" ? 0 : moves[event.key];
        showActive();
    } else if ((event.key == "Enter" || event.key == " ") && active.value >= 0) {
        event.preventDefault();
        emit("select", props.labels[active.value]);
    } else if (event.key == "Escape") {
        clearActive();
    }
}
</script>
