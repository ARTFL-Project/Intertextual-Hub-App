<template>
    <div class="container-fluid">
        <section class="card" aria-labelledby="time-title">
            <h1 class="card-header h6 mb-0" id="time-title">Evolution of all topics over time</h1>
            <div class="row p-2">
                <div class="col-12 col-md-4">
                    <div class="mb-2">
                        <button type="button" class="btn btn-sm btn-outline-danger" @click="clearAll">Clear all topics</button>
                    </div>
                    <ul class="list-unstyled mb-0 time-topics" aria-label="Topics shown in the chart">
                        <li v-for="topic in topicData" :key="topic.name">
                            <button
                                type="button"
                                class="topic"
                                :class="{ inactive: !active.has(topic.name) }"
                                :aria-pressed="active.has(topic.name) ? 'true' : 'false'"
                                @click="toggle(topic.name)"
                            >
                                <span
                                    class="topic-legend"
                                    :style="{ backgroundColor: active.has(topic.name) ? colors[topic.name] : '#fff' }"
                                    aria-hidden="true"
                                ></span>
                                Topic {{ topic.name }}: <span lang="fr">{{ topic.description }}</span>
                            </button>
                        </li>
                    </ul>
                </div>
                <div class="col-12 col-md-8">
                    <div class="time-chart">
                        <TimeChart
                            :labels="labels"
                            :series="visibleSeries"
                            :aria-label="chartLabel"
                            height="600px"
                        />
                    </div>
                </div>
            </div>
        </section>
    </div>
</template>

<script setup>
import { computed, inject, ref, shallowRef } from "vue";
import { http, topologicApi } from "@/api.js";
import TimeChart from "@/components/TimeChart.vue";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { model } from "@/config.js";
import { periodRange } from "@/utils.js";
import { topicColors } from "@/charts.js";

const modelData = inject("modelData");
const topicData = modelData.topics_words;
const timeSeriesConfig = modelData.appConfig.timeSeriesConfig;

const colors = topicColors(topicData.length);
const labels = shallowRef([]);
const series = shallowRef([]);
const active = ref(new Set(topicData.map((topic) => topic.name)));

usePageTitle(() => ["Topics across Time"]);

const visibleSeries = computed(() =>
    series.value.filter((s) => active.value.has(s.name)).map((s) => ({ ...s, color: colors[s.name] }))
);

const chartLabel = computed(
    () =>
        `Line chart: the weight of ${visibleSeries.value.length} of ${topicData.length} topics in each period` +
        (labels.value.length ? ` from ${labels.value[0]} to ${labels.value.at(-1)}` : "")
);

http.get(topologicApi(`get_time_distributions/${model}/`)).then(({ data }) => {
    const distributions = data.distributions_over_time;
    const all = distributions[0].topic_evolution.labels;
    const [startIndex, endIndex] = periodRange(all, timeSeriesConfig);
    const total = distributions.reduce((sum, d) => sum + d.topic_evolution.data.reduce((a, b) => a + b, 0), 0);
    const multiplier = 100 / total;
    labels.value = all.slice(startIndex, endIndex);
    series.value = distributions.map((d) => ({
        name: d.topic,
        data: d.topic_evolution.data.map((weight) => weight * multiplier).slice(startIndex, endIndex),
    }));
});

function clearAll() {
    active.value = new Set();
}

function toggle(name) {
    const next = new Set(active.value);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    active.value = next;
}
</script>
