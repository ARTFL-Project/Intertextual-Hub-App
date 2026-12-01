<template>
    <button
        type="button"
        ref="button"
        class="btn btn-link p-0 info-tip"
        :aria-label="`About this: ${text}`"
        :aria-describedby="open ? id : null"
        @mouseenter="show"
        @mouseleave="hideSoon"
        @focus="show"
        @blur="hide"
        @keydown.esc="hide"
    >
        <i class="bi bi-info-circle" aria-hidden="true"></i>
        <span v-if="open" :id="id" role="tooltip" class="info-tip-text" @mouseenter="cancelHide" @mouseleave="hideSoon">{{ text }}</span>
    </button>
</template>

<script setup>
import { ref, useId } from "vue";

defineProps({ text: { type: String, required: true } });

const id = `tip-${useId()}`;
const open = ref(false);
let timer = null;

function show() {
    cancelHide();
    open.value = true;
}
function hide() {
    cancelHide();
    open.value = false;
}
function hideSoon() {
    timer = setTimeout(hide, 300);
}
function cancelHide() {
    clearTimeout(timer);
}
</script>
