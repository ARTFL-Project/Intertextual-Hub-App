import { createRouter, createWebHistory } from "vue-router";
import { routerBase } from "./config.js";
import DocumentView from "./views/DocumentView.vue";
import FieldDistributionView from "./views/FieldDistributionView.vue";
import FieldView from "./views/FieldView.vue";
import HomeView from "./views/HomeView.vue";
import TimeView from "./views/TimeView.vue";
import TopicView from "./views/TopicView.vue";
import WordView from "./views/WordView.vue";

export const router = createRouter({
    history: createWebHistory(routerBase),
    routes: [
        { path: "/", name: "home", component: HomeView },
        { path: "/topic/:topic", name: "topic", component: TopicView },
        { path: "/document/:philoDb/:doc([\\d/]+)", name: "document", component: DocumentView },
        { path: "/word/:word", name: "word", component: WordView },
        { path: "/view/:fieldName", name: "fieldView", component: FieldView },
        { path: "/metadata/:fieldName/:fieldValue", name: "fieldDistribution", component: FieldDistributionView },
        { path: "/time", name: "time", component: TimeView },
    ],
    scrollBehavior(to, from, savedPosition) {
        return savedPosition || { left: 0, top: 0 };
    },
});
