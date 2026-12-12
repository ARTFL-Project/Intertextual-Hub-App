<template>
    <div class="my-4 position-relative">
        <h1 class="visually-hidden">Word usage: <span lang="fr">{{ word }}</span></h1>
        <div v-if="loading" class="text-center loading-overlay word-loading"><ProgressSpinner lg /></div>
        <TabSet :tabs="tabs" v-model="tabIndex" label="Word usage views" justified panel-class="mt-3">
            <template #title-distribution>Distribution of&nbsp;<b lang="fr">{{ word }}</b>&nbsp;in the corpus</template>
            <template #title-evolution>Evolution of words associated with&nbsp;<b lang="fr">{{ word }}</b>&nbsp;over time</template>
            <template #distribution>
                <div v-if="notFound" class="p-4" role="status">
                    <b lang="fr">{{ word }}</b> not in vocabulary used for modeling. Try the following similar words:<br />
                    <span v-for="similarWord in similarWords" :key="similarWord"><WordLink :word="similarWord" /><br /></span>
                </div>
                <div class="row mt-4 p-2" v-if="!notFound">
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
                                    <Citations :doc-pair="doc.metadata" :philo-db="doc.metadata.philo_db" />
                                    <span class="badge rounded-pill text-bg-secondary float-end">{{ doc.score.toFixed(2) }}</span>
                                </li>
                            </ul>
                        </section>
                    </div>
                </div>
            </template>
            <template #evolution>
                <div class="mt-4" v-if="singlePeriod">The term <b lang="fr">{{ word }}</b> only occurs in {{ singlePeriod }}</div>
                <div class="mt-4" v-else-if="vectorsFailed" role="status">
                    No evolution over time is available for <b lang="fr">{{ word }}</b>.
                </div>
                <div class="row mt-4 g-0 justify-content-center align-items-center" v-else-if="wordMovers">
                    <div class="col-12 col-md-4 col-lg-2 offset-lg-4">
                        <h2 class="h4 ps-3">Overall evolution:</h2>
                    </div>
                    <div class="col-12 col-md-8 col-lg-6">
                        <p class="h5">
                            <b aria-hidden="true">&nearr;&nbsp;</b>
                            <WordLink :word="wordMovers.max_up" :extra-link="pairSearch(wordMovers.max_up)" />&nbsp;moved up the most
                        </p>
                        <p class="h5">
                            <b aria-hidden="true">&searr;&nbsp;</b>
                            <WordLink :word="wordMovers.max_down" :extra-link="pairSearch(wordMovers.max_down)" />&nbsp;moved down the most
                        </p>
                    </div>
                </div>
                <div class="mt-4" v-if="periodPairs">
                    <div class="row" v-for="periodPair in periodPairs" :key="`${periodPair.start.period}-${word}`">
                        <div class="col-12 col-md-5">
                            <section class="card mb-3 shadow-sm">
                                <h3 class="card-header h5 mb-0 text-center">
                                    {{ periodPair.start.period }}-{{ parseInt(periodPair.start.period) + 24 }}
                                </h3>
                                <div class="card-text word-cloud">
                                    <div class="p-2">
                                        <span v-for="weighted in periodPair.start.words" :key="weighted.word">
                                            &nbsp;<WordLink
                                                :word="weighted.word"
                                                :weight="weighted.size"
                                                :extra-link="periodSearch(weighted.word, periodPair.start.period)"
                                                class="cloud-word"
                                                :style="cloudStyle(weighted)"
                                            />&nbsp;
                                        </span>
                                    </div>
                                </div>
                            </section>
                        </div>
                        <div class="col-12 col-md-2 align-self-center movers">
                            <span class="mover">
                                <b aria-hidden="true">&nearr;&nbsp;</b>
                                <span class="visually-hidden">Moved up the most: </span>
                                <WordLink :word="periodPair.movers.max_up" :extra-link="pairSearch(periodPair.movers.max_up)" />
                            </span>
                            <br />
                            <span class="mover">
                                <b aria-hidden="true">&searr;&nbsp;</b>
                                <span class="visually-hidden">Moved down the most: </span>
                                <WordLink :word="periodPair.movers.max_down" :extra-link="pairSearch(periodPair.movers.max_down)" />
                            </span>
                        </div>
                        <div class="col-12 col-md-5">
                            <section class="card mb-3 shadow-sm">
                                <h3 class="card-header h5 mb-0 text-center">
                                    {{ periodPair.end.period }}-{{ parseInt(periodPair.end.period) + 24 }}
                                </h3>
                                <div class="card-text word-cloud">
                                    <div class="p-2">
                                        <span v-for="weighted in periodPair.end.words" :key="weighted.word">
                                            <WordLink
                                                :word="weighted.word"
                                                :weight="weighted.size"
                                                :extra-link="periodSearch(weighted.word, periodPair.end.period)"
                                                class="cloud-word"
                                                :style="cloudStyle(weighted)"
                                            />
                                        </span>
                                    </div>
                                </div>
                            </section>
                        </div>
                    </div>
                </div>
            </template>
        </TabSet>
    </div>
</template>

<script setup>
import unidecode from "unidecode";
import { computed, inject, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { hubApi, http, model, topologicApi } from "@/api.js";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { hideForms } from "@/state.js";
import { cloudColor } from "@/words.js";
import Citations from "./Citations.vue";
import ProgressSpinner from "./ProgressSpinner.vue";
import SortableTable from "./SortableTable.vue";
import TabSet from "./TabSet.vue";
import WordLink from "./WordLink.vue";

const route = useRoute();
const topics = inject("modelData").topics_words;

const tabs = [
    { id: "distribution", title: "Distribution in the corpus" },
    { id: "evolution", title: "Evolution over time" },
];
const topicColumns = [
    { key: "name", label: "Topic" },
    { key: "description", label: "Top 10 tokens" },
    { key: "frequency", label: "Word weight in topic" },
];

const tabIndex = ref(0);
const loading = ref(false);
const notFound = ref(false);
const documents = ref([]);
const topicDistribution = ref([]);
const simWordsByTopics = ref([]);
const simWordsByCooc = ref([]);
const similarWords = ref([]);
const singlePeriod = ref(null);
const wordMovers = ref(null);
const periodPairs = ref([]);
const vectorsFailed = ref(false);

const word = computed(() => unidecode(route.params.word || ""));
usePageTitle(() => [word.value, "Word usage"]);

const bold = (text) => ({ text, bold: true });

function pairSearch(other) {
    return {
        link: `/search?words=${word.value}%20OR%20${other}`,
        text: [{ text: "Find most relevant documents for " }, bold(word.value), { text: " and " }, bold(other)],
    };
}

function periodSearch(other, period) {
    const start = parseInt(period);
    return {
        link: `/search?words=${word.value}%20OR%20${other}&date=${period}<%3D>${start + 24}`,
        text: [
            { text: "Find most relevant documents for " }, bold(word.value), { text: " and " }, bold(other),
            { text: " between " }, bold(String(period)), { text: " and " }, bold(String(start + 24)),
        ],
    };
}

function cloudStyle(weighted) {
    return { fontSize: `${1 + weighted.size}rem`, color: cloudColor(weighted.color), padding: "0 .5rem" };
}

function topicDistributionOf(distribution) {
    return topics
        .map((topic, i) => ({ name: i, frequency: distribution.data[i].toFixed(3), description: topic.description }))
        .sort((a, b) => b.frequency - a.frequency)
        .slice(0, 5);
}

let request = 0;
function fetchData() {
    const current = ++request;
    hideForms();
    loading.value = true;
    const routeWord = route.params.word;
    wordMovers.value = null;
    periodPairs.value = [];
    singlePeriod.value = null;
    vectorsFailed.value = false;
    http.get(topologicApi(`get_word_data/${model}/${unidecode(routeWord)}`))
        .then(({ data }) => {
            if (current != request) return;
            if (data.documents.length > 0) {
                documents.value = data.documents.slice(0, 10);
                topicDistribution.value = topicDistributionOf(data.topic_distribution);
                simWordsByTopics.value = data.similar_words_by_topic;
                simWordsByCooc.value = data.similar_words_by_cooc;
                notFound.value = false;
            } else {
                notFound.value = true;
                tabIndex.value = 0;
                http.get(hubApi(`get_similar_words/${routeWord}`)).then((response) => {
                    if (current == request) similarWords.value = response.data;
                });
            }
        })
        .catch(() => {
            if (current == request) notFound.value = true;
        })
        .finally(() => {
            if (current == request) loading.value = false;
        });
    http.get(hubApi(`get_word_vectors/${routeWord}`))
        .then(({ data }) => {
            if (current != request) return;
            wordMovers.value = data.overall_movers;
            const periods = Object.keys(data.evolution);
            const pairs = [];
            for (let i = 0; i < periods.length - 1; i += 1) {
                pairs.push({
                    start: { period: periods[i], words: data.evolution[periods[i]] },
                    end: { period: periods[i + 1], words: data.evolution[periods[i + 1]] },
                    movers: data.movers[i],
                });
            }
            periodPairs.value = pairs;
            if (pairs.length === 0) singlePeriod.value = `${periods[0]}-${parseInt(periods[0]) + 25}`;
        })
        .catch(() => {
            if (current == request) vectorsFailed.value = true;
        });
}

watch(
    () => route.params.word,
    (value) => {
        if (value === undefined || route.name != "wordUse") return;
        fetchData();
    },
    { immediate: true }
);
</script>
