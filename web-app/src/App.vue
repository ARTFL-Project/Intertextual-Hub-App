<template>
    <AppHeader @home="openCollections" />
    <main id="main">
        <ModuleTabs :route-name="routeName" />
        <div id="main-content" tabindex="-1" class="container-fluid">
            <router-view />
        </div>
    </main>
    <AppFooter />
</template>

<script setup>
import { computed, watch } from "vue";
import { useRoute } from "vue-router";
import AppFooter from "./components/AppFooter.vue";
import AppHeader from "./components/AppHeader.vue";
import ModuleTabs from "./components/ModuleTabs.vue";
import { panelOpen, selectedModule } from "./state.js";

const routeModules = {
    home: "home",
    Search: "search",
    SeqPairResultsSummary: "reuse",
    TextNavigation: "reuse",
    Topic: "topics",
    Document: "topics",
    wordUse: "word",
};

const route = useRoute();
const routeName = computed(() => route.name || "");

watch(
    () => [route.name, route.fullPath],
    ([name]) => {
        if (!name) return;
        selectedModule.value = routeModules[name] || selectedModule.value;
        panelOpen.value = name == "home";
    },
    { immediate: true }
);

function openCollections() {
    if (route.name == "home") {
        selectedModule.value = "home";
        panelOpen.value = true;
    }
}
</script>
