<template>
    <div class="spinner-container d-inline-block px-1">
        <div class="spinner-border progress-spinner" :class="{ 'spinner-border-sm': sm, 'spinner-large': lg }"></div>
        <div role="status" aria-live="polite" aria-atomic="true" class="visually-hidden">{{ statusMessage }}</div>
    </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps({
    sm: { type: Boolean, default: false },
    lg: { type: Boolean, default: false },
    message: { type: String, default: "Loading content, please wait" },
});

const statusMessage = ref("");
let timer = null;

onMounted(() => {
    timer = setTimeout(() => (statusMessage.value = `${props.message}...`), 100);
});

onBeforeUnmount(() => clearTimeout(timer));
</script>
