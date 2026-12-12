<template>
    <div class="mt-4 position-relative">
        <h1 class="visually-hidden">Text reuse results</h1>
        <div role="status">
            <h2 class="h5" v-if="!loading && results">
                <template v-if="failed">The search could not be completed.</template>
                <template v-else-if="count == 0">No matches found.</template>
                <template v-else>Showing matches {{ currentStart + 1 }}-{{ currentStart + results.length }} of {{ count }}</template>
            </h2>
        </div>
        <div v-if="loading" class="text-center loading-overlay"><ProgressSpinner lg /></div>
        <ol class="list-unstyled" v-if="results">
            <li class="card mt-4 mb-4 shadow-sm reuse-pair" v-for="(documentPair, index) in results" :key="documentPair.pairid">
                <span class="count" aria-hidden="true">{{ index + 1 + currentStart }}</span>
                <span class="visually-hidden">Match {{ index + 1 + currentStart }}:</span>
                <div class="pair-grid px-3">
                    <h3 class="h6 text-center my-2 pair-heading">
                        {{ documentPair.passage_number }} common {{ pluralize("passage", documentPair.passage_number) }}
                    </h3>
                    <div class="pair-citations">
                        <div class="p-3 pair-source side-source">
                            <p class="side-label mb-1">Earlier</p>
                            <Citations :philo-db="documentPair.source_philo_db" :doc-pair="documentPair" direction="source" />
                        </div>
                        <div class="p-3 side-target">
                            <p class="side-label mb-1">Later</p>
                            <Citations :philo-db="documentPair.target_philo_db" :doc-pair="documentPair" direction="target" />
                        </div>
                    </div>
                    <div class="text-center mb-2 pair-toggle">
                        <button
                            type="button"
                            class="btn btn-sm btn-secondary"
                            :aria-expanded="passages[index] ? 'true' : 'false'"
                            :aria-controls="passages[index]?.length ? `passages-${index}` : null"
                            @click="togglePassages(documentPair, index)"
                        >
                            {{ pluralize(passages[index] ? "Hide passage" : "Show passage", documentPair.passage_number) }}
                        </button>
                        <p class="text-danger small mt-2 mb-0" role="alert" v-if="passageErrors[index]">
                            The passages of this pair could not be retrieved.
                        </p>
                    </div>
                </div>
                <Transition name="slide-fade">
                    <div class="pt-3 pb-2 pair-passages" :id="`passages-${index}`" v-if="passages[index] && passages[index].length">
                        <div v-for="(passage, passageIndex) in passages[index]" :key="passage.passageid">
                            <hr v-if="passageIndex != 0" />
                            <PassagePair
                                :passage="passage"
                                :source-philo-id="documentPair.source_philo_id"
                                :source-philo-db="documentPair.source_philo_db"
                                :target-philo-id="documentPair.target_philo_id"
                                :target-philo-db="documentPair.target_philo_db"
                                :passage-number="documentPair.passage_number"
                                :pairid="documentPair.pairid"
                            />
                        </div>
                    </div>
                </Transition>
            </li>
        </ol>
        <nav aria-label="Result pages" v-if="!loading && results && count > 0" class="overflow-auto">
            <ul class="pagination justify-content-center flex-wrap">
                <li class="page-item" :class="{ disabled: currentPage == 1 }">
                    <router-link class="page-link" :to="pageLink(1)" :aria-current="null" :aria-disabled="currentPage == 1 ? 'true' : null">First</router-link>
                </li>
                <li class="page-item" :class="{ disabled: currentPage == 1 }">
                    <router-link class="page-link" :to="pageLink(Math.max(1, currentPage - 1))" aria-label="Previous page" :aria-current="null"
                        :aria-disabled="currentPage == 1 ? 'true' : null">‹</router-link>
                </li>
                <li v-for="page in pageItems" :key="page.key" class="page-item" :class="{ active: page.number == currentPage, disabled: !page.number }">
                    <span v-if="!page.number" class="page-link" aria-hidden="true">…</span>
                    <router-link v-else class="page-link" :to="pageLink(page.number)" :aria-current="page.number == currentPage ? 'page' : null"
                        :aria-label="`Page ${page.number}`">{{ page.number }}</router-link>
                </li>
                <li class="page-item" :class="{ disabled: currentPage == pageCount }">
                    <router-link class="page-link" :to="pageLink(Math.min(pageCount, currentPage + 1))" aria-label="Next page" :aria-current="null"
                        :aria-disabled="currentPage == pageCount ? 'true' : null">›</router-link>
                </li>
                <li class="page-item" :class="{ disabled: currentPage == pageCount }">
                    <router-link class="page-link" :to="pageLink(pageCount)" :aria-current="null" :aria-disabled="currentPage == pageCount ? 'true' : null">Last</router-link>
                </li>
            </ul>
        </nav>
    </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { hubApi, http } from "@/api.js";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { hideForms } from "@/state.js";
import { pageItemsFor } from "@/pagination.js";
import { paramsToUrlString, pluralize } from "@/utils.js";
import Citations from "./Citations.vue";
import PassagePair from "./PassagePair.vue";
import ProgressSpinner from "./ProgressSpinner.vue";

const route = useRoute();
const results = ref(null);
const passages = ref([]);
const passageErrors = ref([]);
const count = ref(0);
const currentStart = ref(0);
const loading = ref(false);
const failed = ref(false);

usePageTitle(() => [route.query.source_author || route.query.target_author || route.query.source_title, "Text reuse"]);

const pageCount = computed(() => Math.max(1, Math.ceil(count.value / 50)));
const currentPage = computed(() => Math.floor(currentStart.value / 50) + 1);
const pageItems = computed(() => pageItemsFor(currentPage.value, pageCount.value, 10));

function pageLink(page) {
    return `/seq-pair/search?${paramsToUrlString({ ...route.query, start: ((page - 1) * 50).toString() })}`;
}

let request = 0;
function fetchResults() {
    hideForms();
    const current = ++request;
    results.value = [];
    count.value = 0;
    failed.value = false;
    loading.value = true;
    http.get(hubApi(`search_alignments?${paramsToUrlString(route.query)}`))
        .then((response) => {
            if (current != request) return;
            count.value = parseInt(response.data.count);
            results.value = response.data.results;
            currentStart.value = parseInt(route.query.start) || 0;
            passages.value = results.value.map(() => null);
            passageErrors.value = results.value.map(() => false);
        })
        .catch(() => {
            if (current == request) failed.value = true;
        })
        .finally(() => {
            if (current == request) loading.value = false;
        });
}

function togglePassages(documentPair, index) {
    if (passages.value[index]) {
        passages.value[index] = null;
        return;
    }
    passageErrors.value[index] = false;
    http.get(hubApi(`retrieve_passages/${documentPair.pairid}`))
        .then((response) => {
            response.data[0].metadata = Object.fromEntries(
                ["source", "target"].flatMap((d) =>
                    ["author", "title", "head", "date"].map((f) => [`${d}_${f}`, documentPair[`${d}_${f}`]])
                )
            );
            passages.value[index] = response.data;
        })
        .catch(() => {
            passageErrors.value[index] = true;
        });
}

watch(() => route.fullPath, () => route.name == "SeqPairResultsSummary" && fetchResults(), { immediate: true });
</script>
