<template>
    <div class="container-fluid mt-4">
        <section class="card shadow-sm mb-4" aria-labelledby="topic-distribution-title">
            <h2 class="card-header h6 mb-0 text-center" id="topic-distribution-title">
                Topics and their relative distribution in
                <b :lang="fieldValue ? 'fr' : null">{{ fieldValue || "the corpus" }}</b>
            </h2>
            <SortableTable
                :columns="columns"
                :rows="rows"
                :row-link="(row) => `/topic/${row.name}`"
                :sort-by="fieldValue ? 'frequency' : 'name'"
                :sort-desc="!!fieldValue"
                :caption="fieldValue ? `Topics of ${fieldValue}` : 'Topics and their weight across the corpus'"
            >
                <template #cell-name="{ value }"><span class="d-inline-block topic-name">Topic {{ value }}</span></template>
                <template #cell-description="{ value }"><span lang="fr">{{ value }}</span></template>
                <template #cell-frequency="{ value }">
                    <span class="frequency-cell">
                        <span class="frequency-value ps-2">{{ (value.toFixed(8) * 100).toFixed(4) }}%</span>
                        <span class="frequency-bar" :style="{ width: `${value * multiplier}%` }" aria-hidden="true"></span>
                    </span>
                </template>
            </SortableTable>
        </section>
    </div>
</template>

<script setup>
import { computed, inject } from "vue";
import SortableTable from "./SortableTable.vue";

const props = defineProps({
    topics: { type: [Array, Object], default: null },
    fieldName: { type: String, default: "" },
    fieldValue: { type: String, default: "" },
});

const topicData = inject("modelData").topics_words;
const localTopics = computed(() => props.topics || topicData);

const columns = computed(() => [
    { key: "name", label: "Topic", sortable: true },
    { key: "description", label: "Top 10 tokens" },
    {
        key: "frequency",
        label: props.fieldValue ? `Proportion in ${props.fieldName}` : "Relative global weight across corpus",
        sortable: true,
        cellClass: "frequency-td",
    },
]);

const rows = computed(() =>
    Object.keys(localTopics.value).map((name) => ({
        name: Number(name),
        description: topicData[name].description,
        frequency: localTopics.value[name].frequency,
    }))
);

const multiplier = computed(() => 100 / Math.max(...Object.values(localTopics.value).map((t) => t.frequency)));
</script>
