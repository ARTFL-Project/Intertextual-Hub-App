<template>
    <div class="container-fluid position-relative">
        <h1 class="h5 text-center">Distribution of <b lang="fr">{{ word }}</b> in the corpus</h1>
        <div v-if="loading" class="text-center loading-overlay"><ProgressSpinner lg /></div>
        <div v-if="notFound" class="p-4" role="status">
            <b lang="fr">{{ word }}</b> not in vocabulary used for modeling. See
            <router-link to="/view/word">here</router-link>&nbsp;for available tokens
        </div>
        <div class="row mt-4 p-2" v-if="loaded && !notFound">
            <div class="col-12 col-lg-7">
                <section class="card shadow-sm" aria-labelledby="word-topics">
                    <h2 class="card-header h6" id="word-topics">
                        <span class="mb-0">5 most important topics for <b lang="fr">{{ word }}</b></span>
                    </h2>
                    <SortableTable
                        :columns="topicColumns"
                        :rows="topicDistribution"
                        :row-link="(row) => `/topic/${row.name}`"
                        :caption="`The five topics in which ${word} weighs most`"
                    >
                        <template #cell-name="{ value }"><span class="text-nowrap">Topic {{ value }}</span></template>
                        <template #cell-description="{ value }"><span lang="fr">{{ value }}</span></template>
                        <template #cell-frequency="{ value }"><span class="frequency-value ps-2">{{ value }}</span></template>
                    </SortableTable>
                </section>
                <div class="row mt-4">
                    <div class="col-12 col-md-6 mb-4">
                        <section class="card" aria-labelledby="words-by-topic">
                            <h2 class="card-header h6" id="words-by-topic">
                                {{ simWordsByTopics.length }} most associated words by topic distribution
                            </h2>
                            <ul class="list-group list-group-flush">
                                <li v-for="item in simWordsByTopics" :key="item.word" class="list-group-item word-sim">
                                    <WordLink :word="item.word" />
                                    <span class="badge rounded-pill text-bg-secondary float-end">{{ item.weight.toFixed(4) }}</span>
                                </li>
                            </ul>
                        </section>
                    </div>
                    <div class="col-12 col-md-6 mb-4">
                        <section class="card" aria-labelledby="words-by-cooc">
                            <h2 class="card-header h6" id="words-by-cooc">
                                {{ simWordsByCooc.length }} most associated words by document co-occurrence
                            </h2>
                            <ul class="list-group list-group-flush">
                                <li v-for="item in simWordsByCooc" :key="item.word" class="list-group-item word-sim">
                                    <WordLink :word="item.word" />
                                    <span class="badge rounded-pill text-bg-secondary float-end">{{ item.weight.toFixed(4) }}</span>
                                </li>
                            </ul>
                        </section>
                    </div>
                </div>
            </div>
            <div class="col-12 col-lg-5">
                <section class="card shadow-sm" aria-labelledby="word-documents">
                    <h2 class="card-header h6" id="word-documents">Top {{ documents.length }} documents by relevance</h2>
                    <ul class="list-group list-group-flush">
                        <li v-for="doc in documents" :key="doc.doc_id" class="list-group-item word-doc">
                            <Citations :doc="doc" :philo-db="doc.metadata.philo_db" />
                            <span class="badge rounded-pill text-bg-secondary float-end">{{ doc.score.toFixed(2) }}</span>
                        </li>
                    </ul>
                </section>
            </div>
        </div>
    </div>
</template>

<script setup>
import { inject, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { http, topologicApi } from "@/api.js";
import Citations from "@/components/Citations.vue";
import ProgressSpinner from "@/components/ProgressSpinner.vue";
import SortableTable from "@/components/SortableTable.vue";
import WordLink from "@/components/WordLink.vue";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { model } from "@/config.js";

const route = useRoute();
const topicData = inject("modelData").topics_words;

const topicColumns = [
    { key: "name", label: "Topic" },
    { key: "description", label: "Top 10 tokens" },
    { key: "frequency", label: "Word weight in topic" },
];

const word = ref("");
const loading = ref(false);
const loaded = ref(false);
const notFound = ref(false);
const documents = ref([]);
const topicDistribution = ref([]);
const simWordsByTopics = ref([]);
const simWordsByCooc = ref([]);

usePageTitle(() => [route.params.word, "Word"]);

function buildTopicDistribution(distribution) {
    return topicData
        .map((topic, i) => ({ name: i, frequency: distribution.data[i].toFixed(3), description: topic.description }))
        .sort((a, b) => b.frequency - a.frequency)
        .slice(0, 5);
}

let request = 0;
function fetchData() {
    const current = ++request;
    loading.value = true;
    http.get(topologicApi(`get_word_data/${model}/${route.params.word}`))
        .then(({ data }) => {
            if (current != request) return;
            word.value = data.word;
            if (data.documents.length > 0) {
                documents.value = data.documents;
                topicDistribution.value = buildTopicDistribution(data.topic_distribution);
                simWordsByTopics.value = data.similar_words_by_topic;
                simWordsByCooc.value = data.similar_words_by_cooc;
                notFound.value = false;
            } else {
                notFound.value = true;
            }
            loaded.value = true;
        })
        .catch(() => {
            if (current != request) return;
            word.value = route.params.word;
            notFound.value = true;
        })
        .finally(() => {
            if (current == request) loading.value = false;
        });
}

watch(() => route.params.word, (value) => value !== undefined && route.name == "word" && fetchData(), { immediate: true });
</script>
