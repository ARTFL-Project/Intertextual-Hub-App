<template>
    <div class="container-fluid">
        <div class="d-flex justify-content-center field-loading" v-if="loading"><ProgressSpinner lg /></div>
        <h1 class="h5 text-center mt-4 mb-4" v-if="!loading">{{ header }}</h1>
        <div class="row" v-if="!loading">
            <div class="col-6" v-for="(half, halfIndex) in groups" :key="halfIndex">
                <section
                    class="card mb-4 shadow-sm"
                    v-for="group in half"
                    :key="group.initial"
                    :aria-labelledby="`initial-${halfIndex}-${group.initial}`"
                >
                    <h2 class="card-header h6 mb-0" :id="`initial-${halfIndex}-${group.initial}`" lang="fr">{{ group.initial }}</h2>
                    <ul class="list-group list-group-flush">
                        <li class="list-group-item field-value" v-for="(value, index) in group.values" :key="index">
                            <router-link :to="fieldName == 'word' ? `/word/${value}` : `/metadata/${fieldName}/${value}`" lang="fr">{{
                                value
                            }}</router-link>
                        </li>
                    </ul>
                </section>
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed, ref, shallowRef, watch } from "vue";
import { useRoute } from "vue-router";
import { http, topologicApi } from "@/api.js";
import ProgressSpinner from "@/components/ProgressSpinner.vue";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { model } from "@/config.js";
import { groupByInitial } from "@/utils.js";

const route = useRoute();
const fieldName = ref(route.params.fieldName);
const groups = shallowRef([[], []]);
const totalFields = ref(0);
const loading = ref(false);

const header = computed(() => {
    if (fieldName.value == "word") return `${totalFields.value} distinct tokens across the corpus`;
    if (route.query.filter == 1) return `${totalFields.value} ${fieldName.value}s across the corpus`;
    return `${totalFields.value} ${fieldName.value}s (with at least ${route.query.filter} instances) across the corpus`;
});

usePageTitle(() => [fieldName.value == "word" ? "Vocabulary" : `Topics in ${fieldName.value}s`]);

let request = 0;
function fetchData() {
    const current = ++request;
    fieldName.value = route.params.fieldName;
    groups.value = [[], []];
    totalFields.value = 0;
    loading.value = true;
    const params = { field: route.params.fieldName };
    if (typeof route.query.filter != "undefined") params.filter = route.query.filter;
    http.get(topologicApi(`get_all_field_values/${model}`), { params }).then(({ data }) => {
        if (current != request) return;
        totalFields.value = data.field_values.length;
        groups.value = groupByInitial(data.field_values);
        loading.value = false;
    });
}

watch(() => route.fullPath, () => route.name == "fieldView" && fetchData(), { immediate: true });
</script>
