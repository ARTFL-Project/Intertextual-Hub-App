<template>
    <section class="card shadow-sm mt-4 reader-tabs" aria-label="Related documents">
        <TabSet :tabs="tabs" :model-value="tabIndex" label="Related documents" panel-class="card-body" @update:model-value="$emit('update:tabIndex', $event)">
            <template #similar>
                <div v-if="loading" class="text-center loading-overlay"><ProgressSpinner /></div>
                <div v-if="similarDocs.length > 0">
                    <h2 class="h6 pt-2 px-2">20 most similar documents (top 5 displayed):</h2>
                    <ul class="mb-1">
                        <li v-for="doc in shownDocs" :key="`${doc.philo_db}${doc.metadata.philo_id}`" class="similar-doc-item">
                            <Citations :doc-pair="doc.metadata" :philo-db="doc.philo_db" />
                        </li>
                    </ul>
                    <button type="button" class="btn btn-link p-0 view-all" v-if="!showAll" @click="showAll = true">View all</button>
                </div>
                <h2 class="h6 p-2" v-else-if="!loading">No similar docs were found.</h2>
            </template>
            <template #reuse>
                <template v-if="hasReuses">
                    <ul class="list-unstyled direction-toggle mb-0" aria-label="Reuses to show">
                        <li v-if="targetCount > 0">
                            <router-link :to="directionLink('target')" class="direction-option" :class="{ selected: reuseDirection == 'target' }"
                                :aria-current="reuseDirection == 'target' ? 'true' : null">View reuses from earlier texts</router-link>
                        </li>
                        <li v-if="sourceCount > 0">
                            <router-link :to="directionLink('source')" class="direction-option" :class="{ selected: reuseDirection == 'source' }"
                                :aria-current="reuseDirection == 'source' ? 'true' : null">View reuses in later texts</router-link>
                        </li>
                    </ul>
                    <div v-if="docsCited && docsCited.length">
                        <h2 class="h6 pt-4">Reuses from these documents:</h2>
                        <ul class="docs-cited-list">
                            <li v-for="(doc, docIndex) in docsCited" :key="docIndex" :id="`reuse-${docIndex}`">
                                <span v-if="doc.doc_metadata[`${doc.direction}_author`]" lang="fr"
                                    >{{ doc.doc_metadata[`${doc.direction}_author`] }}&nbsp;&#9679;&nbsp;</span
                                ><button
                                    type="button"
                                    class="btn btn-link p-0 docs-cited"
                                    :aria-expanded="openHeads[docIndex] ? 'true' : 'false'"
                                    :aria-controls="`reuse-heads-${docIndex}`"
                                    @click="openHeads[docIndex] = true"
                                ><i lang="fr">{{ doc.doc_metadata[`${doc.direction}_title`] }}</i></button>
                                &nbsp;&#9679;&nbsp;
                                {{ doc.doc_metadata[`${doc.direction}_date`] }}
                                <div v-show="openHeads[docIndex]" :id="`reuse-heads-${docIndex}`">
                                    <h3 class="h6 reuse-heads-title">Passages listed in order of occurrence in document:</h3>
                                    <ul>
                                        <li v-for="(metadata, metadataIndex) in doc.metadata" :key="metadata.passageid">
                                            <span lang="fr">{{ metadata[`${doc.direction}_head`] }}</span>:
                                            <button type="button" class="btn btn-link p-0 docs-cited-heads" @click="$emit('go-to-passage', metadata.passageid)">
                                                passage {{ metadataIndex + 1 }}
                                            </button>
                                        </li>
                                    </ul>
                                </div>
                            </li>
                        </ul>
                    </div>
                    <div class="p-2" v-if="intertextual && !docsCited">
                        No reuses from
                        <span v-if="reuseDirection == 'source'">later</span>
                        <span v-if="reuseDirection == 'target'">earlier</span>
                        texts were found.
                    </div>
                </template>
            </template>
        </TabSet>
    </section>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import Citations from "@/components/Citations.vue";
import ProgressSpinner from "@/components/ProgressSpinner.vue";
import TabSet from "@/components/TabSet.vue";

const props = defineProps({
    tabIndex: { type: Number, default: 0 },
    db: { type: String, required: true },
    doc: { type: String, required: true },
    similarDocs: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
    sourceCount: { type: Number, default: 0 },
    targetCount: { type: Number, default: 0 },
    docsCited: { type: Array, default: null },
    reuseDirection: { type: String, default: null },
    intertextual: { type: String, default: undefined },
});
defineEmits(["update:tabIndex", "go-to-passage"]);

const showAll = ref(false);
const openHeads = ref({});
const hasReuses = computed(() => props.sourceCount > 0 || props.targetCount > 0);
const tabs = computed(() => [
    { id: "similar", title: "Similar documents" },
    { id: "reuse", title: hasReuses.value ? "Text reuses" : "No text reuses", disabled: !hasReuses.value },
]);
const shownDocs = computed(() => (showAll.value ? props.similarDocs : props.similarDocs.slice(0, 5)));

function directionLink(direction) {
    return `/navigate/${props.db}/${props.doc}?intertextual=true&direction=${direction}`;
}

watch(() => props.similarDocs, () => (showAll.value = false));
watch(() => props.docsCited, () => (openHeads.value = {}));
</script>
