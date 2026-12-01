<template>
    <div class="card border-top-0">
        <div class="card-body">
            <form role="search" aria-label="Explore word usage" @submit.prevent="search">
                <div class="d-flex flex-wrap align-items-center gap-2" id="word">
                    <div class="input-group word-input-group">
                        <label class="input-group-text" for="word-input">Word</label>
                        <input id="word-input" class="form-control" type="text" v-model.lazy="word" placeholder="e.g. patrie" lang="fr" />
                        <button class="btn btn-secondary" type="submit">Search</button>
                    </div>
                    <span class="ps-2">Note that words are unaccented automatically.</span>
                </div>
            </form>
        </div>
    </div>
</template>

<script setup>
import { onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

const route = useRoute();
const router = useRouter();
const word = ref(route.params.word || "");

onMounted(() => {
    if ("word" in route.query) word.value = route.query.word;
});

watch(
    () => route.fullPath,
    () => (word.value = route.params.word || "")
);

function search() {
    router.push(`/word/${word.value}`);
}
</script>
