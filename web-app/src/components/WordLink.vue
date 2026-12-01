<template>
    <PopoverMenu trigger-class="word-link" :trigger-attrs="weightLabel" class="d-inline-block">
        <template #trigger><span lang="fr">{{ word }}</span></template>
        <template #title><span lang="fr">{{ word }}</span></template>
        <li class="list-group-item" v-if="extraLink">
            <router-link :to="extraLink.link">
                <template v-for="(piece, index) in extraLink.text" :key="index"
                    ><b v-if="piece.bold" lang="fr">{{ piece.text }}</b
                    ><template v-else>{{ piece.text }}</template></template
                >
            </router-link>
        </li>
        <li class="list-group-item">
            <router-link :to="`/word/${word}`">Explore usage in corpus</router-link>
        </li>
        <li class="list-group-item">
            <a :href="concordanceLink(word, metadata)" target="_blank" rel="noopener" v-if="metadata">
                See all occurrences in document
            </a>
            <router-link :to="`/search?words=${word}`" v-else>Find most relevant documents</router-link>
        </li>
    </PopoverMenu>
</template>

<script setup>
import { computed } from "vue";
import { concordanceLink } from "@/utils.js";
import PopoverMenu from "./PopoverMenu.vue";

const props = defineProps({
    word: { type: String, required: true },
    metadata: { type: Object, default: null },
    extraLink: { type: Object, default: null },
    weight: { type: [String, Number], default: null },
});

const weightLabel = computed(() =>
    props.weight == null ? {} : { title: `weight ${props.weight}`, "aria-label": `${props.word}, weight ${props.weight}` }
);
</script>
