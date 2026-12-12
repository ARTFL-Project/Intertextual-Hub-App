<template>
    <div class="reader-nav-sentinel" ref="sentinel" aria-hidden="true"></div>
    <nav id="toc-wrapper" class="section-bar" :class="{ stuck }" aria-label="Sections of this text">
        <div class="section-nav">
            <button type="button" id="prev-obj" class="section-button" :disabled="!prev" aria-label="Previous section" @click="go(prev)">
                <span aria-hidden="true">&larr;</span> Previous
            </button>
            <p class="section-label" :title="current?.label">
                <template v-if="current">
                    <span class="section-position">Section {{ currentIndex + 1 }} of {{ entries.length }}</span>
                    <span class="section-head" lang="fr">{{ current.label }}</span>
                </template>
            </p>
            <button type="button" id="next-obj" class="section-button" :disabled="!next" aria-label="Next section" @click="go(next)">
                Next <span aria-hidden="true">&rarr;</span>
            </button>
            <button
                type="button"
                id="show-toc"
                class="section-button toc-toggle"
                :disabled="!tocReady"
                :aria-expanded="tocOpen ? 'true' : 'false'"
                aria-controls="toc-content"
                @click="toggleToc"
            >
                <span class="d-sm-none">Contents</span><span class="d-none d-sm-inline">Table of contents</span>
            </button>
        </div>
        <div id="toc-content" ref="tocPanel" class="section-toc" v-if="tocOpen" @keydown.esc="closeToc(true)">
            <div class="toc-more before" v-if="start > 0">
                <button type="button" class="section-button" @click="loadBefore">Show earlier entries</button>
            </div>
            <ul class="list-unstyled mb-0" lang="fr">
                <li v-for="element in visibleEntries" :key="element.philo_id" :class="`toc-${element.philo_type}`">
                    <router-link
                        :to="entryLink(element.philo_id)"
                        class="toc-item"
                        :class="{ 'current-obj': element.philo_id === currentPhiloId }"
                        :aria-current="element.philo_id === currentPhiloId ? 'page' : null"
                        @click="closeToc(false)"
                        >{{ element.label }}</router-link
                    >
                </li>
            </ul>
            <div class="toc-more after" v-if="end < entries.length">
                <button type="button" class="section-button" @click="loadAfter">Show later entries</button>
            </div>
        </div>
    </nav>
    <button type="button" id="back-to-top" class="btn btn-sm" :class="{ visible: stuck }" aria-label="Back to top" @click="backToTop">
        <span aria-hidden="true">&uarr;</span><span class="d-none d-sm-inline ms-1" aria-hidden="true">Back to top</span>
    </button>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";

const props = defineProps({
    db: { type: String, required: true },
    prev: { type: String, default: "" },
    next: { type: String, default: "" },
    entries: { type: Array, default: () => [] },
    position: { type: Number, default: 0 },
    tocReady: { type: Boolean, default: false },
    currentPhiloId: { type: String, default: "" },
});

const router = useRouter();
const sentinel = ref(null);
const tocPanel = ref(null);
const stuck = ref(false);
const tocOpen = ref(false);
const start = ref(0);
const end = ref(0);
let observer = null;

watch(
    () => [props.position, props.entries],
    () => {
        start.value = Math.max(0, props.position - 100);
        end.value = props.position + 100;
    },
    { immediate: true }
);

const visibleEntries = computed(() => props.entries.slice(start.value, end.value));
const currentIndex = computed(() => props.entries.findIndex((entry) => entry.philo_id === props.currentPhiloId));
const current = computed(() => (props.tocReady ? props.entries[currentIndex.value] : null));
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function entryLink(philoId) {
    return `/navigate/${props.db}/${philoId.split(/[- ]/).join("/")}`;
}

function go(philoId) {
    tocOpen.value = false;
    router.push(entryLink(philoId));
}

async function toggleToc() {
    tocOpen.value = !tocOpen.value;
    if (!tocOpen.value) return;
    await nextTick();
    const item = tocPanel.value?.querySelector(".current-obj");
    if (item) {
        tocPanel.value.scrollTop = item.offsetTop - tocPanel.value.clientHeight / 2;
        item.focus({ preventScroll: true });
    }
}

function closeToc(returnFocus) {
    tocOpen.value = false;
    if (returnFocus) document.getElementById("show-toc")?.focus();
}

function loadBefore() {
    start.value = Math.max(0, start.value - 200);
}

function loadAfter() {
    end.value += 200;
}

function backToTop() {
    window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
    document.getElementById("main-content")?.focus({ preventScroll: true });
}

onMounted(() => {
    observer = new IntersectionObserver(([entry]) => (stuck.value = !entry.isIntersecting && entry.boundingClientRect.top < 0));
    if (sentinel.value) observer.observe(sentinel.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>
