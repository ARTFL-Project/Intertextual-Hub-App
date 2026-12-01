<template>
    <div class="hub-tabs">
        <div role="tablist" class="nav nav-tabs" :class="{ 'nav-justified': justified }" :aria-label="label">
            <button
                v-for="(tab, index) in tabs"
                :key="tab.id"
                :ref="(el) => (buttons[index] = el)"
                type="button"
                role="tab"
                class="nav-link"
                :class="{ active: index == modelValue }"
                :id="`${uid}-tab-${tab.id}`"
                :aria-selected="index == modelValue ? 'true' : 'false'"
                :aria-controls="`${uid}-panel-${tab.id}`"
                :tabindex="index == modelValue ? 0 : -1"
                :disabled="tab.disabled"
                @click="select(index)"
                @keydown="onKey($event, index)"
            >
                <slot :name="`title-${tab.id}`">{{ tab.title }}</slot>
            </button>
        </div>
        <div
            v-for="(tab, index) in tabs"
            :key="tab.id"
            role="tabpanel"
            class="tab-content-panel"
            :class="panelClass"
            :id="`${uid}-panel-${tab.id}`"
            :aria-labelledby="`${uid}-tab-${tab.id}`"
            tabindex="0"
            v-show="index == modelValue"
        >
            <slot :name="tab.id"></slot>
        </div>
    </div>
</template>

<script setup>
import { useId } from "vue";

const props = defineProps({
    tabs: { type: Array, required: true },
    modelValue: { type: Number, default: 0 },
    label: { type: String, required: true },
    justified: { type: Boolean, default: false },
    panelClass: { type: String, default: "" },
});
const emit = defineEmits(["update:modelValue", "select"]);

const uid = `tabs-${useId()}`;
const buttons = [];

function select(index) {
    if (props.tabs[index].disabled) return;
    emit("update:modelValue", index);
    emit("select", index);
}

function onKey(event, index) {
    const enabled = props.tabs.map((tab, i) => (tab.disabled ? -1 : i)).filter((i) => i >= 0);
    const position = enabled.indexOf(index);
    let next = null;
    if (event.key == "ArrowRight") next = enabled[(position + 1) % enabled.length];
    else if (event.key == "ArrowLeft") next = enabled[(position - 1 + enabled.length) % enabled.length];
    else if (event.key == "Home") next = enabled[0];
    else if (event.key == "End") next = enabled[enabled.length - 1];
    if (next == null) return;
    event.preventDefault();
    select(next);
    buttons[next]?.focus();
}
</script>
