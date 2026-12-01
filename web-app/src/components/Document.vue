<template>
    <div class="container-fluid my-4 position-relative">
        <div v-if="loading" class="text-center loading-overlay"><ProgressSpinner lg /></div>
        <p class="h6" v-else-if="noResults">
            This document does not have enough words from which to derive a topic distribution.
            <router-link :to="textLink">See full text of document</router-link>.
        </p>
        <template v-else-if="mainDoc">
            <h1 class="h5 px-4 text-center">
                <Citations :doc-pair="mainDoc.metadata" :philo-db="mainDoc.metadata.philo_db" />
            </h1>
            <div class="row mb-4 mt-4">
                <div class="col-12 col-md-6 col-lg-7 col-xl-8 mb-4 mb-md-0">
                    <section class="card" aria-labelledby="doc-topics">
                        <h2 class="card-header h6" id="doc-topics">Top 10 Topics</h2>
                        <SortableTable
                            :columns="topicColumns"
                            :rows="topicDistribution"
                            :row-link="(row) => `/topic/${row.name}`"
                            caption="The ten topics of most weight in this document"
                        >
                            <template #cell-name="{ value }"><span class="text-nowrap">Topic {{ value }}</span></template>
                            <template #cell-description="{ value }"><span lang="fr">{{ value }}</span></template>
                            <template #cell-frequency="{ value }"><span class="frequency-value ps-2">{{ value }}%</span></template>
                        </SortableTable>
                    </section>
                </div>
                <div class="col-12 col-md-6 col-lg-5 col-xl-4">
                    <section class="card h-100" aria-labelledby="distinctive-words">
                        <div class="card-header d-flex align-items-center gap-2">
                            <h2 class="h6 mb-0" id="distinctive-words">
                                Most distinctive words <span v-if="words.length == 50">(up to 50 shown)</span>
                            </h2>
                            <InfoTip text="Distinctiveness is computed using the Term Frequency - Inverse Document Frequency algorithm (TF-IDF)" />
                        </div>
                        <div id="word-cloud" class="card-text">
                            <div>
                                <span v-for="weightedWord in words" :key="weightedWord[2]">
                                    <WordLink
                                        :word="weightedWord[0]"
                                        :metadata="mainDoc.metadata"
                                        :weight="weightedWord[1]"
                                        class="cloud-word"
                                        :style="{ fontSize: `${1 + weightedWord[1]}rem`, color: cloudColor(weightedWord[3]) }"
                                    />
                                </span>
                            </div>
                        </div>
                    </section>
                </div>
            </div>
            <div class="row mt-2">
                <div class="col-12 col-md-6 mb-4">
                    <section class="card" aria-labelledby="topic-similar">
                        <h2 class="card-header h6" id="topic-similar">
                            Top {{ topicSimDocs.slice(0, 20).length }} documents with most similar topic distribution
                        </h2>
                        <ul class="list-group list-group-flush">
                            <li class="list-group-item similar-doc" v-for="doc in topicSimDocs.slice(0, 20)" :key="doc.doc_id">
                                <Citations :doc-pair="doc.metadata" :philo-db="doc.metadata.philo_db" />
                                <span class="badge rounded-pill text-bg-secondary float-end">{{ doc.score.toFixed(3) }}</span>
                            </li>
                        </ul>
                    </section>
                </div>
                <div class="col-12 col-md-6 mb-4">
                    <section class="card" aria-labelledby="vocabulary-similar">
                        <h2 class="card-header h6" id="vocabulary-similar">
                            Top {{ vectorSimDocs.length }} documents with most similar vocabulary
                        </h2>
                        <ul class="list-group list-group-flush">
                            <li class="list-group-item similar-doc" v-for="doc in vectorSimDocs" :key="doc.doc_id">
                                <Citations :doc-pair="doc.metadata" :philo-db="doc.metadata.philo_db" />
                                <span class="badge rounded-pill text-bg-secondary float-end">{{ doc.score.toFixed(3) }}</span>
                            </li>
                        </ul>
                    </section>
                </div>
            </div>
        </template>
    </div>
</template>

<script setup>
import { computed, inject, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { http, model, topologicApi } from "@/api.js";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { hideForms } from "@/state.js";
import { citationParts, documentRequestId } from "@/utils.js";
import { cloudColor } from "@/words.js";
import Citations from "./Citations.vue";
import InfoTip from "./InfoTip.vue";
import ProgressSpinner from "./ProgressSpinner.vue";
import SortableTable from "./SortableTable.vue";
import WordLink from "./WordLink.vue";

const route = useRoute();
const topicData = inject("modelData").topics_words;

const topicColumns = [
    { key: "name", label: "Topic" },
    { key: "description", label: "Top 10 tokens" },
    { key: "frequency", label: "Topic weight" },
];

const loading = ref(false);
const noResults = ref(false);
const mainDoc = ref(null);
const words = ref([]);
const vectorSimDocs = ref([]);
const topicSimDocs = ref([]);
const topicDistribution = ref([]);
const textLink = computed(() => `/navigate/${route.params.philoDb}/${route.params.doc}`);

usePageTitle(() =>
    mainDoc.value
        ? [citationParts(mainDoc.value.metadata, mainDoc.value.metadata.philo_db, { nolink: true }).map((p) => p.field).filter(Boolean).join(", "), "Topic distribution"]
        : []
);

function buildTopicDistribution(distribution) {
    const total = distribution.data.reduce((a, b) => a + b, 0);
    return distribution.data
        .map((x, label) => [label, ((x / total) * 100).toFixed(2)])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([name, frequency]) => ({ name, frequency, description: topicData[name].description }));
}

let request = 0;
function fetchData() {
    const current = ++request;
    hideForms();
    loading.value = true;
    http.get(topologicApi(`get_doc_data/${model}/${route.params.philoDb}?philo_id=${documentRequestId(route.params.doc)}`))
        .then(({ data }) => {
            if (current != request) return;
            if (!data.metadata) {
                noResults.value = true;
                return;
            }
            noResults.value = false;
            words.value = data.words;
            vectorSimDocs.value = data.vector_sim_docs;
            topicSimDocs.value = data.topic_sim_docs;
            mainDoc.value = { metadata: data.metadata, doc_id: "", philo_id: data.metadata.philo_id, philo_type: data.metadata.philo_type };
            topicDistribution.value = buildTopicDistribution(data.topic_distribution);
        })
        .catch(() => {
            if (current == request) noResults.value = true;
        })
        .finally(() => {
            if (current == request) loading.value = false;
        });
}

watch(() => route.fullPath, () => route.name == "Document" && fetchData(), { immediate: true });
</script>
