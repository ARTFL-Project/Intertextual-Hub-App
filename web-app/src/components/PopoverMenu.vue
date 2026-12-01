<template>
    <span class="popover-menu" @focusout="onFocusOut" ref="root">
        <a
            href="#"
            role="button"
            ref="trigger"
            :class="triggerClass"
            v-bind="triggerAttrs"
            :aria-expanded="open ? 'true' : 'false'"
            :aria-controls="menuId"
            @click.prevent="toggle"
            @keydown.space.prevent="toggle"
            @keydown.esc="close(true)"
            ><slot name="trigger"></slot
        ></a>
        <div
            v-if="open"
            :id="menuId"
            ref="menu"
            class="popover bs-popover-auto hub-popover-menu"
            role="group"
            :aria-labelledby="`${menuId}-title`"
            @keydown.esc.stop="close(true)"
        >
            <div class="popover-arrow" data-popper-arrow></div>
            <div class="popover-header" :id="`${menuId}-title`"><slot name="title"></slot></div>
            <div class="popover-body p-0">
                <ul class="list-group list-group-flush">
                    <slot></slot>
                </ul>
            </div>
        </div>
    </span>
</template>

<script setup>
import { createPopper } from "@popperjs/core";
import { nextTick, onBeforeUnmount, ref, useId } from "vue";

defineProps({
    triggerClass: { type: [String, Array, Object], default: "" },
    triggerAttrs: { type: Object, default: () => ({}) },
});

const menuId = `menu-${useId()}`;
const open = ref(false);
const root = ref(null);
const trigger = ref(null);
const menu = ref(null);
let popper = null;

function onDocumentPointer(event) {
    if (root.value && !root.value.contains(event.target)) close(false);
}

async function toggle() {
    if (open.value) return close(true);
    open.value = true;
    await nextTick();
    popper = createPopper(trigger.value, menu.value, {
        placement: "top",
        strategy: "fixed",
        modifiers: [
            { name: "offset", options: { offset: [0, 8] } },
            { name: "flip", options: { fallbackPlacements: ["bottom", "right", "left"] } },
            { name: "preventOverflow", options: { padding: 8 } },
        ],
    });
    document.addEventListener("pointerdown", onDocumentPointer);
    const first = menu.value.querySelector("a, button");
    if (first) first.focus();
}

function close(returnFocus) {
    if (!open.value) return;
    open.value = false;
    popper?.destroy();
    popper = null;
    document.removeEventListener("pointerdown", onDocumentPointer);
    if (returnFocus) trigger.value?.focus();
}

function onFocusOut(event) {
    if (open.value && event.relatedTarget && !root.value.contains(event.relatedTarget)) close(false);
}

defineExpose({ close });
onBeforeUnmount(() => close(false));
</script>
