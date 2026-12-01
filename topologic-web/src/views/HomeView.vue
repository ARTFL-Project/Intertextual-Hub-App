<template>
    <h1 class="visually-hidden">Topic model {{ model }}</h1>
    <ModelStatistics />
    <TopicDistributions />
</template>

<script setup>
import ModelStatistics from "@/components/ModelStatistics.vue";
import TopicDistributions from "@/components/TopicDistributions.vue";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { model } from "@/config.js";

usePageTitle(() => ["Topics"]);
</script>
