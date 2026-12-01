<template>
    <div id="main-tabs" class="shadow">
        <div class="btn-group w-100 module-switch" role="group" aria-label="Intertextual Hub tools">
            <button
                v-for="module in modules"
                :key="module.key"
                type="button"
                class="btn btn-secondary rounded-0"
                :class="{ active: selectedModule == module.key }"
                :id="`tab-${module.key}`"
                :aria-expanded="panelOpen && selectedModule == module.key ? 'true' : 'false'"
                :aria-controls="`panel-${module.key}`"
                @click="toggle(module.key)"
            >
                {{ module.label }}
            </button>
        </div>
        <div class="module-panels" :class="{ 'in-flow': routeName == 'home' }">
            <div
                v-for="module in modules"
                :key="module.key"
                :id="`panel-${module.key}`"
                class="module-panel"
                role="region"
                :aria-labelledby="`tab-${module.key}`"
                v-show="selectedModule == module.key && (panelOpen || module.key == 'home')"
            >
                <Transition name="slide-fade">
                    <component :is="module.component" v-if="panelOpen && selectedModule == module.key" />
                </Transition>
                <div class="neh-seal" v-if="module.key == 'home' && routeName != 'TextNavigation'">
                    <p class="mb-0">Sponsored by the</p>
                    <a href="https://neh.gov" target="_blank" rel="noopener">
                        <img :src="seal" width="140" height="64" alt="National Endowment for the Humanities" />
                    </a>
                </div>
            </div>
        </div>
        <button v-if="!panelOpen" id="show" type="button" class="btn btn-link" @click="showForms()">
            Click a tab to show navigation options
        </button>
    </div>
</template>

<script setup>
import { defineAsyncComponent } from "vue";
import { panelOpen, selectedModule, showForms } from "@/state.js";
import seal from "@/assets/img/NEH-Preferred-Seal820.jpg";
import CollectionsPanel from "./CollectionsPanel.vue";

defineProps({ routeName: { type: String, default: "" } });

const modules = [
    { key: "home", label: "Collections", component: CollectionsPanel },
    { key: "search", label: "Search and Retrieval", component: defineAsyncComponent(() => import("./SearchForm.vue")) },
    {
        key: "reuse",
        label: "Explore text reuse",
        component: defineAsyncComponent(() => import("./SimilarPassageForm.vue")),
    },
    {
        key: "topics",
        label: "Explore Topics",
        component: defineAsyncComponent(() => import("./TopicDistributions.vue")),
    },
    { key: "word", label: "Explore word usage", component: defineAsyncComponent(() => import("./WordSearch.vue")) },
];

function toggle(key) {
    panelOpen.value = !panelOpen.value || key != selectedModule.value;
    selectedModule.value = key;
}
</script>
