<template>
    <div class="container-fluid position-relative">
        <div v-if="loading" class="text-center loading-overlay"><ProgressSpinner lg /></div>
        <template v-if="mainDoc">
            <h1 class="h5 px-4 text-center">
                <Citations :doc="mainDoc" :philo-db="mainDoc.metadata.philo_db" />
            </h1>
            <div class="row mb-4 mt-4">
                <div class="col-12 col-md-7 col-lg-9 mb-4 mb-md-0">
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
                <div class="col-12 col-md-5 col-lg-3">
                    <section class="card h-100" aria-labelledby="vector-representation">
                        <h2 class="card-header h6" id="vector-representation">Vector Representation (up to 50 tokens shown)</h2>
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
                            Top {{ topicSimDocs.length }} documents with most similar topic distribution
                        </h2>
                        <ul class="list-group list-group-flush">
                            <li class="list-group-item similar-doc" v-for="doc in topicSimDocs" :key="doc.doc_id">
                                <Citations :doc="doc" :philo-db="doc.metadata.philo_db" />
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
                                <Citations :doc="doc" :philo-db="doc.metadata.philo_db" />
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
import { inject, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { http, topologicApi } from "@/api.js";
import Citations from "@/components/Citations.vue";
import ProgressSpinner from "@/components/ProgressSpinner.vue";
import SortableTable from "@/components/SortableTable.vue";
import WordLink from "@/components/WordLink.vue";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { model } from "@/config.js";
import { cloudColor } from "@/words.js";

const route = useRoute();
const modelData = inject("modelData");
const topicData = modelData.topics_words;

const topicColumns = [
    { key: "name", label: "Topic" },
    { key: "description", label: "Top 10 tokens" },
    { key: "frequency", label: "Topic weight" },
];

const loading = ref(false);
const mainDoc = ref(null);
const words = ref([]);
const vectorSimDocs = ref([]);
const topicSimDocs = ref([]);
const topicDistribution = ref([]);

usePageTitle(() => {
    if (!mainDoc.value) return ["Document"];
    const fields = (modelData.appConfig.citations?.[mainDoc.value.metadata.philo_db] || []).map((c) => mainDoc.value.metadata[c.field]);
    return [fields.filter(Boolean).join(", "), "Document"];
});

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
    loading.value = true;
    const philoId = route.params.doc.split("/").join(" ");
    http.get(topologicApi(`get_doc_data/${model}/${route.params.philoDb}?philo_id=${philoId}`))
        .then(({ data }) => {
            if (current != request) return;
            words.value = data.words;
            vectorSimDocs.value = data.vector_sim_docs;
            topicSimDocs.value = data.topic_sim_docs;
            mainDoc.value = { metadata: data.metadata, doc_id: "", philo_id: data.metadata.philo_id, philo_type: data.metadata.philo_type };
            topicDistribution.value = buildTopicDistribution(data.topic_distribution);
        })
        .finally(() => {
            if (current == request) loading.value = false;
        });
}

watch(() => route.fullPath, () => route.name == "document" && fetchData(), { immediate: true });
</script>
