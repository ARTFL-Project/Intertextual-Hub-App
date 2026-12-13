<template>
    <span class="separator position-relative"><span class="visually-hidden">{{ pause }}</span><span aria-hidden="true">&#9679;</span></span>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
    after: { type: [String, Number], default: "" },
});

// What a screen reader hears for the dot: a comma and a space, or only the space after a part that ends in punctuation.
// A no-break space survives every engine's whitespace collapsing; position-relative keeps the hidden text inside a clipped line
const pause = computed(() => (/[.,;:!?/]\s*$/.test(String(props.after)) ? "\u00a0" : ",\u00a0"));
</script>
