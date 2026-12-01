<template>
    <PopoverMenu trigger-class="word-link" :trigger-attrs="weightLabel" class="d-inline-block">
        <template #trigger><span lang="fr">{{ word }}</span></template>
        <template #title><span lang="fr">{{ word }}</span></template>
        <li class="list-group-item">
            <router-link :to="`/word/${word}`">Explore usage in corpus</router-link>
        </li>
        <li class="list-group-item">
            <a v-if="metadata" :href="concordanceLink(word, metadata)" target="_blank" rel="noopener">See all occurrences in document</a>
            <a v-else :href="corpusSearchLink(word)" target="_blank" rel="noopener">Find most relevant documents</a>
        </li>
    </PopoverMenu>
</template>

<script setup>
import { computed } from "vue";
import { concordanceLink, corpusSearchLink } from "@/utils.js";
import PopoverMenu from "./PopoverMenu.vue";

const props = defineProps({
    word: { type: String, required: true },
    metadata: { type: Object, default: null },
    weight: { type: [String, Number], default: null },
});

const weightLabel = computed(() =>
    props.weight == null ? {} : { title: `weight ${props.weight}`, "aria-label": `${props.word}, weight ${props.weight}` }
);
</script>
