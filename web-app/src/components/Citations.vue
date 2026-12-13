<template>
    <span class="citation">
        <span v-for="(part, index) in parts" :key="index" :style="part.style" :data-field="part.name">
            <PopoverMenu v-if="part.link" trigger-class="citation-link">
                <template #trigger
                    ><span v-if="part.field" lang="fr">{{ part.field }}</span
                    ><template v-else>Unnamed section</template></template
                >
                <template #title>Choose between:</template>
                <li class="list-group-item px-2 py-2">
                    <router-link :to="readLink(philoDb, philoId)">Read document</router-link>
                </li>
                <li class="list-group-item px-2 py-2">
                    <router-link :to="topicLink(philoDb, philoId)">Explore topic distribution</router-link>
                </li>
            </PopoverMenu>
            <span v-else lang="fr">{{ part.field }}</span>
            <CitationSeparator v-if="part.separator" :after="part.field" />
        </span>
    </span>
</template>

<script setup>
import { computed } from "vue";
import { citationParts, readLink, topicLink } from "@/utils.js";
import CitationSeparator from "./CitationSeparator.vue";
import PopoverMenu from "./PopoverMenu.vue";

const props = defineProps({
    docPair: { type: Object, required: true },
    philoDb: { type: String, required: true },
    direction: { type: String, default: "" },
    nolink: { type: Boolean, default: false },
});

const parts = computed(() => citationParts(props.docPair, props.philoDb, props));
const philoId = computed(() => props.docPair[`${props.direction ? `${props.direction}_` : ""}philo_id`] || "");
</script>
