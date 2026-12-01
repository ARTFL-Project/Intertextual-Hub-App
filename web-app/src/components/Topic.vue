<template>
    <div class="container-fluid my-4 position-relative">
        <h1 class="h5 mb-4 text-center">
            Representation of topic <b>{{ topic }}</b> across corpus (overall frequency of {{ frequency }}%)
        </h1>
        <div v-if="loading" class="text-center loading-overlay"><ProgressSpinner lg /></div>
        <div class="row" v-if="loaded">
            <div class="col-12 col-sm-5 col-md-4 mb-4">
                <section class="card shadow-sm" aria-labelledby="top-tokens">
                    <h2 class="card-header h6" id="top-tokens">Top Tokens</h2>
                    <ul class="list-group list-group-flush">
                        <li class="list-group-item">
                            <router-link :to="federatedSearch">Rank documents by occurrence of top 10 tokens</router-link>
                        </li>
                    </ul>
                    <ul class="list-unstyled px-3 pt-2 pb-2 mb-0 word-weights">
                        <li v-for="word in wordWeights" :key="word.word" class="px-3">
                            <router-link class="word-weight" :to="`/word/${word.word}`">
                                <span class="frequency-bar" :style="{ width: `${word.barWidth}%` }" aria-hidden="true"></span>
                                <span class="word" lang="fr">{{ word.word }}</span>
                                <span class="frequency-value">{{ word.weight }}</span>
                            </router-link>
                        </li>
                    </ul>
                </section>
            </div>
            <div class="col-12 col-sm-7 col-md-8">
                <section class="card shadow-sm" aria-labelledby="topic-evolution">
                    <h2 class="card-header h6" id="topic-evolution">Distribution of topic weight over time</h2>
                    <div class="px-2 pt-2">
                        <TopicEvolutionChart
                            :labels="evolution.labels"
                            :values="evolution.values"
                            :interval="interval"
                            :aria-label="`Bar chart: the weight of topic ${topic} in each period from ${evolution.labels[0]} to ${evolution.labels.at(-1)}`"
                            :caption="`Weight of topic ${topic} by period (percent)`"
                            @select="goToYear"
                        />
                    </div>
                </section>
                <div class="row">
                    <div class="col-12 col-lg-6">
                        <section class="card mt-4 shadow-sm" aria-labelledby="correlated-topics">
                            <h2 class="card-header h6" id="correlated-topics">5 most correlated topics over time</h2>
                            <CorrelatedTopicsChart
                                :labels="correlated.labels"
                                :series="correlated.series"
                                :topic="correlated.topic"
                                :aria-label="`Line chart: the weights over time of topic ${topic} and its 5 most correlated topics`"
                            />
                            <ul class="list-unstyled mb-1 topic-legend-list">
                                <li v-for="(series, index) in correlated.series" :key="series.name" class="topic px-2 pb-1">
                                    <router-link :to="`/topic/${series.name}`">
                                        <svg class="topic-legend" width="28" height="10" aria-hidden="true">
                                            <line x1="0" y1="5" x2="28" y2="5" :stroke="seriesStyles[index].color" stroke-width="3"
                                                :stroke-dasharray="seriesStyles[index].dash.join(' ')" />
                                        </svg>
                                        Topic {{ series.name }}: <span lang="fr">{{ topicData[parseInt(series.name)].description }}</span>
                                    </router-link>
                                </li>
                            </ul>
                        </section>
                    </div>
                    <div class="col-12 col-lg-6">
                        <section class="card mt-4 shadow-sm position-relative" aria-labelledby="topic-documents">
                            <h2 class="card-header h6" id="topic-documents" aria-live="polite">
                                Top {{ documents.length }} most representative documents for this topic ({{ year }})
                            </h2>
                            <div class="d-flex justify-content-center position-absolute doc-loading" v-if="docLoading">
                                <ProgressSpinner lg />
                            </div>
                            <ul class="list-group list-group-flush">
                                <li class="list-group-item" v-for="doc in documents" :key="doc.doc_id">
                                    <Citations :doc-pair="doc.metadata" :philo-db="doc.metadata.philo_db" />
                                    <span class="badge rounded-pill text-bg-secondary float-end">{{ (doc.score * 100).toFixed(2) }}%</span>
                                </li>
                            </ul>
                        </section>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed, inject, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { http, model, topologicApi } from "@/api.js";
import { seriesStyles } from "@/charts.js";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { hideForms } from "@/state.js";
import Citations from "./Citations.vue";
import CorrelatedTopicsChart from "./CorrelatedTopicsChart.vue";
import ProgressSpinner from "./ProgressSpinner.vue";
import TopicEvolutionChart from "./TopicEvolutionChart.vue";

const route = useRoute();
const modelData = inject("modelData");
const timeSeriesConfig = modelData.appConfig.timeSeriesConfig;
const topicData = modelData.topics_words;
const interval = modelData.topic_over_time_interval;

const topic = ref(route.params.topic);
const loading = ref(false);
const loaded = ref(false);
const docLoading = ref(false);
const frequency = ref(0);
const year = ref(0);
const documents = ref([]);
const wordWeights = ref([]);
const evolution = ref({ labels: [], values: [] });
const correlated = ref({ labels: [], series: [], topic: { name: "", data: [] } });

usePageTitle(() => [`Topic ${topic.value}`]);

const federatedSearch = computed(
    () => `/search?words=${wordWeights.value.slice(0, 10).map((w) => w.word).join(" ")}&binding=OR`
);

function percentages(values) {
    const sum = values.reduce((a, b) => a + b, 0);
    return values.map((value) => ((value / sum) * 100).toFixed(2));
}

let request = 0;
function fetchData() {
    const current = ++request;
    loading.value = true;
    hideForms();
    http.get(topologicApi(`get_topic_data/${model}/${route.params.topic}`))
        .then(({ data }) => {
            if (current != request) return;
            topic.value = route.params.topic;
            documents.value = data.documents;
            frequency.value = (data.frequency * 100).toFixed(4);
            const max = data.word_distribution.data[0];
            wordWeights.value = data.word_distribution.labels.map((word, i) => ({
                word,
                weight: data.word_distribution.data[i].toFixed(2),
                barWidth: (100 / max) * data.word_distribution.data[i],
            }));
            const labels = data.topic_evolution.labels;
            const startIndex = labels.indexOf(timeSeriesConfig.startDate);
            let endIndex = labels.length;
            for (let index = 0; index < labels.length; index += 1) {
                if (labels[index] > timeSeriesConfig.endDate) {
                    endIndex = index + 1;
                    break;
                }
            }
            year.value = `${labels[startIndex]}-${labels[endIndex - 1]}`;
            evolution.value = {
                labels: labels.slice(startIndex, endIndex),
                values: percentages(data.topic_evolution.data.slice(startIndex, endIndex)),
            };
            correlated.value = {
                labels: data.similar_topics[0].topic_evolution.labels.slice(startIndex, endIndex),
                series: data.similar_topics.slice(0, 5).map((t) => ({
                    name: t.topic.toString(),
                    data: t.topic_evolution.data.slice(startIndex, endIndex),
                })),
                topic: { name: topic.value, data: data.topic_evolution.data.slice(startIndex, endIndex) },
            };
            loaded.value = true;
        })
        .finally(() => {
            if (current == request) loading.value = false;
        });
}

function goToYear(selectedYear) {
    docLoading.value = true;
    http.get(topologicApi(`get_docs_in_topic_by_year/${model}/${route.params.topic}/${selectedYear}`)).then((response) => {
        documents.value = response.data;
        year.value = selectedYear;
        docLoading.value = false;
    });
}

watch(() => route.params.topic, (value) => value !== undefined && route.name == "Topic" && fetchData(), { immediate: true });
</script>
