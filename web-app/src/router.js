import { createRouter, createWebHistory } from "vue-router";
import { appConfig } from "./config.js";
import HomeView from "./components/HomeView.vue";
import SearchResults from "./components/SearchResults.vue";

export const pageTitles = {
    home: "Intertextual Hub",
    Search: "Search results",
    SeqPairResultsSummary: "Text reuse",
    TextNavigation: "Reading view",
    wordUse: "Word usage",
    Topic: "Topic",
    Document: "Topic distribution",
};

export const router = createRouter({
    history: createWebHistory(appConfig.base),
    routes: [
        { path: "/", name: "home", component: HomeView },
        {
            path: "/navigate/:philoDb/:doc([\\d/]+)",
            name: "TextNavigation",
            component: () => import("./components/reader/TextNavigation.vue"),
        },
        {
            path: "/seq-pair/search",
            name: "SeqPairResultsSummary",
            component: () => import("./components/ResultSummary.vue"),
        },
        { path: "/word/:word", name: "wordUse", component: () => import("./components/Word.vue") },
        { path: "/topic/:topic", name: "Topic", component: () => import("./components/Topic.vue") },
        {
            path: "/document/:philoDb/:doc([\\d/]+)",
            name: "Document",
            component: () => import("./components/Document.vue"),
        },
        { path: "/search", name: "Search", component: SearchResults },
    ],
    scrollBehavior(to, from, savedPosition) {
        return savedPosition || { left: 0, top: 0 };
    },
});

router.afterEach((to) => {
    const title = pageTitles[to.name];
    document.title = !title || to.name == "home" ? "Intertextual Hub" : `${title} - Intertextual Hub`;
});
