<template>
    <a v-if="hubHref" :href="hubHref"><slot /></a>
    <router-link v-else :to="to"><slot /></router-link>
</template>

<script setup>
import { computed, inject } from "vue";
import { hubReaderLink } from "../hubTheme.js";

const props = defineProps({ to: { type: [String, Object], default: undefined } });
const dbUrl = inject("$dbUrl", "");
const hubHref = computed(() => hubReaderLink(props.to, dbUrl));
</script>
