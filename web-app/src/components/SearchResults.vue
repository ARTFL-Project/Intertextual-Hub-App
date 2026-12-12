<template>
    <div class="my-4">
        <h1 class="visually-hidden">Search results</h1>
        <div class="card shadow-sm mb-4 position-relative">
            <div class="card-body">
                <span v-if="searchTerms">
                    Input terms:
                    <b v-if="binding == 'OR'" lang="fr"
                        ><template v-for="(term, index) in searchTerms.split(' ')" :key="index"
                            ><span v-if="index > 0" class="or-separator"> OR </span>{{ term }}</template
                        ></b
                    >
                    <b v-else lang="fr">{{ searchTerms }}</b>
                </span>
                <span v-if="stemmed == 'yes'"><br />Input terms stemmed</span>
                <br />Bibliographic search criteria:
                <span v-if="author"> <b>Author:</b> <span lang="fr">{{ author }}</span> </span>
                <span v-if="title"> <b>Title:</b> <span lang="fr">{{ title }}</span> </span>
                <span v-if="date"> <b>Date:</b> {{ date }} </span>
                <span v-if="!author && !title && !date">None</span>
                <div v-if="loading" class="text-center loading-overlay">
                    <ProgressSpinner lg />
                </div>
                <div class="mt-2" role="status" v-else>
                    <span v-if="docCount > 0">
                        Number of documents
                        <span v-if="searchTerms">with {{ pluralize("this search term", searchTerms.split(" ").length) }}</span>:
                        <b>{{ docCount }}</b>
                        <span v-if="docCount > resultLimit">
                            <br />
                            Displaying first {{ resultLimit }} results: &nbsp;use search filters to narrow search
                            results
                            <span v-if="resultLimit != 500">or increase max results displayed</span>
                        </span>
                    </span>
                    <span v-else-if="results">No results.</span>
                </div>
            </div>
        </div>
        <ol class="list-unstyled result-list" v-if="results && results.length">
            <li class="card position-relative mb-2 shadow-sm" v-for="(result, index) in results" :key="result.philo_id">
                <div class="card-body">
                    <span class="count" aria-hidden="true">{{ index + 1 }}</span>
                    <span class="visually-hidden">Result {{ index + 1 }}:</span>
                    <Citations :doc-pair="result" :philo-db="result.philo_db" />
                    <span class="ps-2" v-if="!biblioQuery">(score: {{ result.score }})</span>
                    <div v-if="biblioQuery && philoDbs[result.philo_db].object_type != 'doc'">
                        <button
                            type="button"
                            class="btn btn-sm btn-secondary my-1"
                            :aria-expanded="sectionsShown[index] ? 'true' : 'false'"
                            :aria-controls="`sections-${index}`"
                            @click="sectionsShown[index] = !sectionsShown[index]"
                        >
                            {{ sectionsShown[index] ? "Hide" : "See all chapters or sections" }}
                        </button>
                        <Transition name="slide-fade">
                            <ul v-if="sectionsShown[index]" :id="`sections-${index}`" class="sections">
                                <li v-for="section in result.sections" :key="section.philo_id">
                                    <Citations :doc-pair="section" :philo-db="result.philo_db" />
                                </li>
                            </ul>
                        </Transition>
                    </div>
                </div>
            </li>
        </ol>
    </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { hubApi, http } from "@/api.js";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { philoDbs } from "@/config.js";
import { hideForms } from "@/state.js";
import { paramsToUrlString, pluralize } from "@/utils.js";
import Citations from "./Citations.vue";
import ProgressSpinner from "./ProgressSpinner.vue";

const route = useRoute();
const results = ref(null);
const docCount = ref(null);
const loading = ref(false);
const sectionsShown = ref([]);

const searchTerms = computed(() => route.query.words);
const author = computed(() => route.query.author);
const title = computed(() => route.query.title);
const binding = computed(() => route.query.binding);
const stemmed = computed(() => route.query.stemmed);
const biblioQuery = computed(() => !("words" in route.query));
const resultLimit = computed(() => Math.min(Number(route.query.limit) || 100, 1000));
const date = computed(() => (route.query.date ? route.query.date.replace(/<=>/, "-") : null));

usePageTitle(() => [searchTerms.value || author.value || title.value, "Search results"]);

let request = 0;
function fetchResults() {
    hideForms();
    const current = ++request;
    results.value = null;
    docCount.value = null;
    loading.value = true;
    http.get(hubApi(`search_texts?${paramsToUrlString(route.query)}`))
        .then((response) => {
            if (current != request) return;
            results.value = response.data.results;
            sectionsShown.value = results.value.map(() => false);
            docCount.value = response.data.doc_count;
        })
        .catch(() => {
            if (current == request) results.value = [];
        })
        .finally(() => {
            if (current == request) loading.value = false;
        });
}

watch(() => route.fullPath, () => route.name == "Search" && fetchResults(), { immediate: true });
</script>
