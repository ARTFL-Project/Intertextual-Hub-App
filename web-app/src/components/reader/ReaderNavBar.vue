<template>
    <div class="reader-nav-sentinel" ref="sentinel" aria-hidden="true"></div>
    <nav id="toc-wrapper" class="text-center mt-1" :class="{ stuck }" aria-label="Text navigation">
        <div id="toc-top-bar">
            <button
                type="button"
                id="back-to-top"
                class="btn btn-secondary btn-sm"
                :class="{ visible: stuck }"
                :tabindex="stuck ? 0 : -1"
                :aria-hidden="stuck ? null : 'true'"
                @click="backToTop"
            >
                <span class="d-none d-sm-inline-block">Back to top</span>
                <span class="d-inline-block d-sm-none">Top</span>
            </button>
            <div class="btn-group btn-group-sm" role="group" aria-label="Sections">
                <button type="button" id="prev-obj" class="btn btn-secondary" :disabled="!prev" aria-label="Previous section" @click="go(prev)">&lt;</button>
                <button
                    type="button"
                    id="show-toc"
                    class="btn btn-secondary"
                    :disabled="!tocReady"
                    :aria-expanded="tocOpen ? 'true' : 'false'"
                    aria-controls="toc-content"
                    @click="toggleToc"
                >
                    Table of contents
                </button>
                <button type="button" id="next-obj" class="btn btn-secondary" :disabled="!next" aria-label="Next section" @click="go(next)">&gt;</button>
            </div>
        </div>
        <div id="toc">
            <Transition name="slide-fade">
                <div id="toc-content" ref="tocPanel" class="card p-3 shadow" v-if="tocOpen" @keydown.esc="closeToc(true)">
                    <div class="toc-more before" v-if="start > 0">
                        <button type="button" class="btn btn-secondary btn-sm" @click="loadBefore">Show earlier entries</button>
                    </div>
                    <ul class="list-unstyled mb-0" lang="fr">
                        <li v-for="element in visibleEntries" :key="element.philo_id" :class="`toc-${element.philo_type}`">
                            <span :class="`bullet-point-${element.philo_type}`" aria-hidden="true"></span>
                            <router-link
                                :to="entryLink(element.philo_id)"
                                :class="{ 'current-obj': element.philo_id === currentPhiloId }"
                                :aria-current="element.philo_id === currentPhiloId ? 'page' : null"
                                @click="closeToc(false)"
                                >{{ element.label }}</router-link
                            >
                        </li>
                    </ul>
                    <div class="toc-more after" v-if="end < entries.length">
                        <button type="button" class="btn btn-secondary btn-sm" @click="loadAfter">Show later entries</button>
                    </div>
                </div>
            </Transition>
        </div>
    </nav>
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
    const current = tocPanel.value?.querySelector(".current-obj");
    if (current) {
        tocPanel.value.scrollTop = current.offsetTop - tocPanel.value.clientHeight / 2;
        current.focus({ preventScroll: true });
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
