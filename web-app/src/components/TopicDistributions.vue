<template>
    <div class="card border-top-0 topic-table-card">
        <SortableTable
            :columns="columns"
            :rows="rows"
            :row-link="(row) => `/topic/${row.name}`"
            :sort-by="route.name == 'home' ? 'name' : 'frequency'"
            :sort-desc="route.name != 'home'"
            caption="Topics and their importance across collections"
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
    </div>
</template>

<script setup>
import { computed, inject } from "vue";
import { useRoute } from "vue-router";
import SortableTable from "./SortableTable.vue";

const route = useRoute();
const topics = inject("modelData").topics_words;

const columns = [
    { key: "name", label: "Topic", sortable: true },
    { key: "description", label: "Top 10 tokens" },
    { key: "frequency", label: "Importance across collections", sortable: true, cellClass: "frequency-td" },
];

const rows = computed(() =>
    topics.map((topic, index) => ({ name: index, description: topic.description, frequency: topic.frequency }))
);
const multiplier = computed(() => 100 / Math.max(...topics.map((t) => t.frequency)));
</script>
