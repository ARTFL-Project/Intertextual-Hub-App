<template>
    <header>
        <a href="#main-content" class="visually-hidden-focusable skip-link" @click.prevent="skipToMain">
            Skip to main content
        </a>
        <nav class="navbar navbar-expand-lg shadow px-2" aria-label="Main navigation">
            <router-link class="navbar-brand" to="/">TopoLogic</router-link>
            <button
                class="navbar-toggler"
                type="button"
                data-bs-toggle="collapse"
                data-bs-target="#topologic-nav"
                aria-controls="topologic-nav"
                aria-expanded="false"
                aria-label="Toggle navigation"
            >
                <span class="navbar-toggler-icon"></span>
            </button>
            <div class="collapse navbar-collapse" id="topologic-nav">
                <ul class="navbar-nav me-auto">
                    <li class="nav-item dropdown" v-on="{ 'shown.bs.dropdown': fitMenu }">
                        <button
                            class="nav-link dropdown-toggle"
                            type="button"
                            data-bs-toggle="dropdown"
                            aria-expanded="false"
                        >
                            Navigate Topics
                        </button>
                        <ul class="dropdown-menu topic-menu">
                            <li v-for="(topic, index) in topics" :key="index">
                                <router-link class="dropdown-item" :to="`/topic/${index}`">
                                    Topic {{ index }}: <span lang="fr">{{ topic.description }}</span>
                                </router-link>
                            </li>
                        </ul>
                    </li>
                    <li class="nav-item"><router-link class="nav-link" to="/view/word">Vocabulary</router-link></li>
                    <li class="nav-item" v-for="field in metadataDistributions" :key="field.field">
                        <router-link class="nav-link" :to="`/view/${field.field}?filter=${field.filterFrequency}`">
                            Topics in {{ field.label }}s
                        </router-link>
                    </li>
                    <li class="nav-item"><router-link class="nav-link" to="/time">Topics across Time</router-link></li>
                </ul>
                <form class="d-flex" role="search" @submit.prevent="searchVocab">
                    <label for="token-search" class="visually-hidden">Search for tokens</label>
                    <div class="input-group input-group-sm">
                        <input
                            id="token-search"
                            v-model="wordSelected"
                            class="form-control"
                            type="search"
                            placeholder="Search for tokens"
                        />
                        <button class="btn btn-secondary" type="submit">Search</button>
                    </div>
                </form>
            </div>
        </nav>
    </header>
    <main id="main">
        <div id="main-content" tabindex="-1" class="container-fluid">
            <router-view />
        </div>
    </main>
    <footer class="footer-bar">
        <div class="d-flex flex-column flex-sm-row justify-content-sm-between align-items-center gap-2">
            <a href="/">Part of the Intertextual Hub</a>
            <a href="https://accessibility.uchicago.edu/">
                <i class="bi bi-universal-access me-1" aria-hidden="true"></i>Accessibility
            </a>
        </div>
    </footer>
</template>

<script setup>
import { inject, ref } from "vue";
import { useRouter } from "vue-router";

const modelData = inject("modelData");
const router = useRouter();
const topics = modelData.topics_words || [];
const metadataDistributions = modelData.appConfig?.metadataDistributions || [];
const wordSelected = ref("");

function searchVocab() {
    const word = wordSelected.value.trim();
    if (!word) return;
    router.push(`/word/${word}`);
    wordSelected.value = "";
}

// Bootstrap leaves a navbar's dropdown unpositioned, so a wide menu would run past the window
function fitMenu(event) {
    const menu = event.target.closest(".dropdown").querySelector(".topic-menu");
    menu.style.left = "";
    const overflow = menu.getBoundingClientRect().right - (document.documentElement.clientWidth - 16);
    if (overflow > 0) menu.style.left = `-${overflow}px`;
}

function skipToMain() {
    const target = document.getElementById("main-content");
    if (!target) return;
    target.scrollIntoView();
    target.focus({ preventScroll: true });
}
</script>
