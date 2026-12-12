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
                    <div class="direction-toggle" role="group" aria-label="Direction of reuse">
                        <router-link v-if="targetCount > 0" :to="directionLink('target')" class="direction-option"
                            :class="{ active: reuseDirection == 'target' }" :aria-current="reuseDirection == 'target' ? 'true' : null"
                            >Reuses of earlier texts ({{ targetCount }})</router-link
                        >
                        <span v-else class="direction-option" role="link" aria-disabled="true">Reuses of earlier texts (0)</span>
                        <router-link v-if="sourceCount > 0" :to="directionLink('source')" class="direction-option"
                            :class="{ active: reuseDirection == 'source' }" :aria-current="reuseDirection == 'source' ? 'true' : null"
                            >Reused in later texts ({{ sourceCount }})</router-link
                        >
                        <span v-else class="direction-option" role="link" aria-disabled="true">Reused in later texts (0)</span>
                    </div>
                    <section class="reuse-summary" :class="`side-${otherSide}`" v-if="otherTexts.length" aria-labelledby="reuse-summary-heading">
                        <div class="summary-header">
                            <h2 class="summary-heading" id="reuse-summary-heading">{{ summaryHeading }}</h2>
                            <button type="button" class="summary-toggle" :aria-expanded="String(!summaryHidden)" aria-controls="reuse-summary-list" @click="toggleSummary">
                                {{ summaryHidden ? "Show" : "Hide" }}<span class="visually-hidden"> texts sharing passages</span>
                            </button>
                        </div>
                        <div id="reuse-summary-list" v-show="!summaryHidden">
                            <ul class="summary-list">
                                <li v-for="other in otherTexts" :key="other.key">
                                    <div class="summary-row">
                                        <p class="summary-citation" :title="other.label" lang="fr">
                                            <template v-if="other.author">{{ other.author }}<span class="separator" aria-hidden="true">&#9679;</span></template
                                            ><i>{{ other.title }}</i
                                            ><template v-if="other.year"><span class="separator" aria-hidden="true">&#9679;</span>{{ other.year }}</template>
                                        </p>
                                        <span class="summary-gap" v-if="other.gap">{{ other.gap }}</span>
                                    </div>
                                    <div class="passage-links">
                                        <button type="button" class="passage-chip" v-for="chip in shownChips(other)" :key="chip.n" :title="chip.head || null"
                                            @click="$emit('go-to-passage', chip.passageid)">
                                            <span class="visually-hidden">Passage </span>{{ chip.n + 1 }}
                                        </button>
                                        <button type="button" class="chip-more" v-if="other.chips.length > chipLimit" :aria-expanded="String(!!expanded[other.key])"
                                            @click="expanded[other.key] = !expanded[other.key]">
                                            {{ expanded[other.key] ? "fewer" : `${other.chips.length - chipLimit} more` }}<span class="visually-hidden"> passages</span>
                                        </button>
                                    </div>
                                </li>
                            </ul>
                            <p class="summary-footer">Numbers are passages in the order of the text: choose one to go to it.</p>
                        </div>
                    </section>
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
    intertextualMetadata: { type: Array, default: () => [] },
    ownDate: { type: String, default: "" },
});
defineEmits(["update:tabIndex", "go-to-passage"]);

const chipLimit = 24;
const showAll = ref(false);
const expanded = ref({});
const summaryHidden = ref(localStorage.getItem("hub.hideReuseSummary") == "true");
const hasReuses = computed(() => props.sourceCount > 0 || props.targetCount > 0);
const tabs = computed(() => [
    { id: "similar", title: "Similar documents" },
    { id: "reuse", title: hasReuses.value ? "Text reuses" : "No text reuses", disabled: !hasReuses.value },
]);
const shownDocs = computed(() => (showAll.value ? props.similarDocs : props.similarDocs.slice(0, 5)));
const otherSide = computed(() => (props.reuseDirection == "source" ? "target" : "source"));

const passageNumbers = computed(() => {
    const numbers = new Map();
    props.intertextualMetadata.forEach((group, n) => group.forEach((passage) => numbers.set(passage.passageid, n)));
    return numbers;
});

const otherTexts = computed(() =>
    (props.reuseDirection && props.docsCited ? props.docsCited : []).map((doc, index) => {
        const side = doc.direction;
        const chips = new Map();
        for (const passage of doc.metadata) {
            const n = passageNumbers.value.get(passage.passageid);
            if (n !== undefined && !chips.has(n)) chips.set(n, { n, passageid: passage.passageid, head: passage[`${side}_head`] });
        }
        const author = doc.doc_metadata[`${side}_author`];
        const title = doc.doc_metadata[`${side}_title`];
        const year = doc.doc_metadata[`${side}_date`];
        return {
            key: `${index}-${title}`,
            author,
            title,
            year,
            label: [author, title, year].filter(Boolean).join(" • "),
            gap: yearGap(year),
            chips: [...chips.values()].sort((a, b) => a.n - b.n),
        };
    })
);

const summaryHeading = computed(() => {
    const passages = plural(props.intertextualMetadata.length, "passage");
    const texts = otherTexts.value.length;
    if (props.reuseDirection == "source") return `${passages} reused in ${plural(texts, "later text")}`;
    return `${passages} reusing ${plural(texts, "earlier text")}`;
});

function plural(count, noun) {
    return `${count} ${noun}${count == 1 ? "" : "s"}`;
}

function yearOf(date) {
    const match = /-?\d{1,4}/.exec(String(date || ""));
    return match ? parseInt(match[0]) : NaN;
}

function yearGap(theirDate) {
    const own = yearOf(props.ownDate);
    const theirs = yearOf(theirDate);
    if (isNaN(own) || isNaN(theirs)) return null;
    const gap = Math.abs(theirs - own);
    if (gap == 0) return "same year";
    return `${plural(gap, "year")} ${theirs > own ? "later" : "earlier"}`;
}

function shownChips(other) {
    return expanded.value[other.key] ? other.chips : other.chips.slice(0, chipLimit);
}

function toggleSummary() {
    summaryHidden.value = !summaryHidden.value;
    localStorage.setItem("hub.hideReuseSummary", summaryHidden.value);
}

function directionLink(direction) {
    return `/navigate/${props.db}/${props.doc}?intertextual=true&direction=${direction}`;
}

watch(() => props.similarDocs, () => (showAll.value = false));
watch(() => props.docsCited, () => (expanded.value = {}));
</script>
