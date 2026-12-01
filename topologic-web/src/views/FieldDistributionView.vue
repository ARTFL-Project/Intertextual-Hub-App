<template>
    <div>
        <h1 class="visually-hidden">Topics of {{ route.params.fieldValue }}</h1>
        <div class="d-flex justify-content-center" v-if="loading"><ProgressSpinner lg /></div>
        <TopicDistributions
            v-if="topics.length"
            :topics="topics"
            :field-name="route.params.fieldName"
            :field-value="route.params.fieldValue"
        />
    </div>
</template>

<script setup>
import { ref, watch } from "vue";
import { useRoute } from "vue-router";
import { http, topologicApi } from "@/api.js";
import ProgressSpinner from "@/components/ProgressSpinner.vue";
import TopicDistributions from "@/components/TopicDistributions.vue";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { model } from "@/config.js";

const route = useRoute();
const topics = ref([]);
const loading = ref(false);

usePageTitle(() => [route.params.fieldValue, `Topics in ${route.params.fieldName}`]);

let request = 0;
function fetchData() {
    const current = ++request;
    loading.value = true;
    http.get(topologicApi(`get_field_distribution/${model}/${route.params.fieldName}`), { params: { value: route.params.fieldValue } })
        .then(({ data }) => {
            if (current == request) topics.value = data.topic_distribution;
        })
        .finally(() => {
            if (current == request) loading.value = false;
        });
}

watch(() => route.fullPath, () => route.name == "fieldDistribution" && fetchData(), { immediate: true });
</script>
