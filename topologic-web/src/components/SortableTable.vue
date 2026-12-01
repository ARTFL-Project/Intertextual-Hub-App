<template>
    <div class="table-responsive">
        <table class="table table-hover hub-table mb-0">
            <caption v-if="caption" class="visually-hidden">{{ caption }}</caption>
            <thead>
                <tr>
                    <th v-for="column in columns" :key="column.key" scope="col" :aria-sort="ariaSort(column)">
                        <button v-if="column.sortable" type="button" class="sort-button" @click="sortOn(column.key)">
                            {{ column.label }}
                            <i :class="sortIcon(column)" aria-hidden="true"></i>
                        </button>
                        <template v-else>{{ column.label }}</template>
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="row in sortedRows" :key="row[rowKey]" class="clickable-row" @click="onRowClick(row, $event)">
                    <td v-for="(column, index) in columns" :key="column.key" :class="column.cellClass">
                        <router-link v-if="index == 0 && rowLink" :to="rowLink(row)">
                            <slot :name="`cell-${column.key}`" :row="row" :value="row[column.key]">{{ row[column.key] }}</slot>
                        </router-link>
                        <slot v-else :name="`cell-${column.key}`" :row="row" :value="row[column.key]">{{
                            row[column.key]
                        }}</slot>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";

const props = defineProps({
    columns: { type: Array, required: true },
    rows: { type: Array, required: true },
    rowKey: { type: String, default: "name" },
    rowLink: { type: Function, default: null },
    sortBy: { type: String, default: "" },
    sortDesc: { type: Boolean, default: false },
    caption: { type: String, default: "" },
});

const router = useRouter();
const sortKey = ref(props.sortBy);
const descending = ref(props.sortDesc);
watch(
    () => [props.sortBy, props.sortDesc],
    ([key, desc]) => {
        sortKey.value = key;
        descending.value = desc;
    }
);

const collator = new Intl.Collator(undefined, { numeric: true });

function compare(a, b) {
    if (typeof a == "number" && typeof b == "number") return a - b;
    return collator.compare(String(a ?? ""), String(b ?? ""));
}

const sortedRows = computed(() => {
    if (!sortKey.value) return props.rows;
    const sign = descending.value ? -1 : 1;
    return [...props.rows].sort((a, b) => sign * compare(a[sortKey.value], b[sortKey.value]));
});

function sortOn(key) {
    if (sortKey.value == key) descending.value = !descending.value;
    else {
        sortKey.value = key;
        descending.value = false;
    }
}

function ariaSort(column) {
    if (!column.sortable) return undefined;
    if (sortKey.value != column.key) return "none";
    return descending.value ? "descending" : "ascending";
}

function sortIcon(column) {
    if (sortKey.value != column.key) return "bi bi-arrow-down-up";
    return descending.value ? "bi bi-sort-down" : "bi bi-sort-up";
}

function onRowClick(row, event) {
    if (!props.rowLink || event.target.closest("a, button")) return;
    router.push(props.rowLink(row));
}
</script>
