<template>
    <div class="container-fluid">
        <section class="card shadow-sm" aria-labelledby="corpus-statistics">
            <h2 class="card-header h6 mb-0" id="corpus-statistics">
                <button
                    v-if="!showStats"
                    type="button"
                    id="show-stats"
                    class="btn btn-link p-0 align-baseline"
                    aria-expanded="false"
                    aria-controls="corpus-statistics-body"
                    @click="show"
                >
                    Show
                </button>
                Corpus Statistics
                <span v-if="showStats" ref="summary" tabindex="-1">
                    :
                    {{ config.corpus_size }} documents with
                    <router-link to="/view/word">{{ config.vocabularySize }} unique tokens</router-link>
                </span>
            </h2>
            <div class="row p-4" id="corpus-statistics-body" v-if="showStats">
                <div class="col-12 col-md-6 mb-3 mb-md-0">
                    <div class="card shadow-sm p-4 h-100">
                        <h3 class="h6">Vectorization parameters:</h3>
                        <ul>
                            <li class="p-1">Corpus using {{ config.vectorization }} weighting.</li>
                            <li class="p-1">Tokens include unigrams and bigrams</li>
                            <li class="p-1">
                                Tokens occurring in more than {{ 100 - config.maxTf * 100 }}% and less than
                                {{ config.minTf * 100 }}% of documents were filtered out.
                            </li>
                        </ul>
                    </div>
                </div>
                <div class="col-12 col-md-6">
                    <div class="card shadow-sm p-4 h-100">
                        <h3 class="h6 mt-4">Topic Modeling parameters:</h3>
                        <ul>
                            <li class="p-1">The {{ config.method }} algorithm was used to generate the topic model.</li>
                            <li class="p-1">The topic model contains {{ config.topics }} topics</li>
                        </ul>
                    </div>
                </div>
            </div>
        </section>
    </div>
</template>

<script setup>
import { inject, nextTick, ref } from "vue";

const config = inject("modelData");
const showStats = ref(false);
const summary = ref(null);

async function show() {
    showStats.value = true;
    await nextTick();
    summary.value?.focus();
}
</script>
