<template>
    <div class="d-inline-block citation">
        <span v-for="(citation, index) in citations" :key="citation.field" :style="citation.style">
            <router-link v-if="citation.link && doc.doc_id != ''" :to="documentLink(philoDb, doc.metadata)" lang="fr">
                {{ doc.metadata[citation.field] || "Unnamed section" }}
            </router-link>
            <span v-else lang="fr">{{ doc.metadata[citation.field] }}</span>
            <CitationSeparator v-if="index != citations.length - 1" :after="doc.metadata[citation.field]" />
        </span>
        <br />
        <a v-if="doc.philo_type || doc.metadata.philo_type" :href="fullTextLink(philoDb, doc.metadata)" target="_blank" rel="noopener">Navigate to full text</a>
    </div>
</template>

<script setup>
import { computed, inject } from "vue";
import { documentLink, fullTextLink } from "@/utils.js";
import CitationSeparator from "./CitationSeparator.vue";

const props = defineProps({
    doc: { type: Object, required: true },
    philoDb: { type: String, required: true },
});

const modelData = inject("modelData");
const citations = computed(() => modelData.appConfig?.citations?.[props.philoDb] || []);
</script>
