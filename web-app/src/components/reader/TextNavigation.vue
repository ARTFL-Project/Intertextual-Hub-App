<template>
    <div class="my-4 reader" :class="side && `text-side-${side}`" :data-db="philoDb">
        <div class="reader-column">
            <h1 class="h5 text-center mb-4 reader-title" v-if="docMetadata">
                <Citations :doc-pair="docMetadata" :direction="direction" :philo-db="philoDb" />
            </h1>
            <ReaderTabs
                v-model:tab-index="tabIndex"
                :db="philoDb"
                :doc="route.params.doc"
                :similar-docs="similarDocs"
                :loading="simDocsLoading"
                :source-count="sourceReuseCount"
                :target-count="targetReuseCount"
                :docs-cited="docsCited"
                :reuse-direction="reuseDirection"
                :intertextual="route.query.intertextual"
                :intertextual-metadata="intertextualMetadata || []"
                :own-date="String(docMetadata?.[`${dbPrefix}date`] || '')"
                @go-to-passage="goToPassage"
            />
            <div class="alert alert-danger mt-4" role="alert" v-if="loadError">
                This text could not be loaded ({{ loadError }}).
                <router-link to="/">Go back to the Intertextual Hub's home page</router-link> or try again later.
            </div>
            <div class="mt-4" v-else-if="accessGranted">
                <ReaderNavBar
                    :db="philoDb"
                    :prev="prev"
                    :next="next"
                    :entries="toc.elements"
                    :position="toc.position"
                    :toc-ready="toc.ready"
                    :current-philo-id="currentPhiloId"
                    @stuck="stuck = $event"
                />
                <p class="reader-hint mb-0 mt-2">To look up a word in a dictionary, select the word and press 'd' on your keyboard.</p>
                <p class="reader-hint">
                    To find documents similar to a particular passage, select the passage and press 's' on your keyboard.
                </p>
                <article class="card text-view text-page mt-2 mb-4 shadow">
                    <div v-if="text === null && !loadError" class="text-center"><ProgressSpinner lg /></div>
                    <ReaderText
                        ref="readerText"
                        :html="text"
                        :db="philoDb"
                        :philo-id="currentPhiloId"
                        :direction="direction || ''"
                        :pairid="route.query.pairid || ''"
                        :byte="route.query.byte || ''"
                        :hash="route.hash"
                        :intertextual-metadata="intertextualMetadata || []"
                        :pages="pages"
                        :graphics="graphics"
                        @shortcut="lookUp"
                        @open-passage="openPassage"
                    />
                </article>
                <nav class="section-nav section-nav-end mb-4" aria-label="Sections of this text, end of section" v-if="text !== null">
                    <button type="button" class="section-button" :disabled="!prev" aria-label="Previous section" @click="goToSection(prev)">
                        <span aria-hidden="true">&larr;</span> Previous
                    </button>
                    <button type="button" class="section-button" :disabled="!next" aria-label="Next section" @click="goToSection(next)">
                        Next <span aria-hidden="true">&rarr;</span>
                    </button>
                </nav>
                <div class="back-to-top-wrap">
                    <button type="button" id="back-to-top" class="btn btn-sm" :class="{ visible: stuck }" aria-label="Back to top" @click="backToTop">
                        <span aria-hidden="true">&uarr;</span><span class="d-none d-sm-inline ms-1" aria-hidden="true">Back to top</span>
                    </button>
                </div>
            </div>
            <AccessControl v-else />
        </div>
        <HubModal id="text-reuse" ref="reuseDialog" title="Intertextual Links">
            <div v-if="intertextualPassages">
                <PassagePair
                    v-for="passage in intertextualPassages"
                    :key="passage.passageid"
                    :passage="passage"
                    :source-philo-id="passage.metadata.source_philo_id"
                    :source-philo-db="passage.metadata.source_philo_db"
                    :target-philo-id="passage.metadata.target_philo_id"
                    :target-philo-db="passage.metadata.target_philo_db"
                    message="all reuses in current text"
                    :pairid="route.query.pairid || passage.pairid"
                />
            </div>
        </HubModal>
        <HubModal id="similar-docs" ref="similarDialog" title="Documents similar to highlighted passage">
            <div v-if="passageSimilarDocs">
                <h3 class="h6 pt-2 px-2">20 most similar documents:</h3>
                <ul>
                    <li v-for="doc in passageSimilarDocs" :key="`${doc.philo_db}${doc.metadata.philo_id}`" class="similar-doc-item">
                        <Citations :doc-pair="doc.metadata" :philo-db="doc.philo_db" />
                    </li>
                </ul>
            </div>
        </HubModal>
    </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { hubApi, http, philoUrl } from "@/api.js";
import AccessControl from "@/components/AccessControl.vue";
import Citations from "@/components/Citations.vue";
import HubModal from "@/components/HubModal.vue";
import PassagePair from "@/components/PassagePair.vue";
import ProgressSpinner from "@/components/ProgressSpinner.vue";
import { usePageTitle } from "@/composables/usePageTitle.js";
import { philoDbs } from "@/config.js";
import { hideForms } from "@/state.js";
import { imageLists } from "@/textMarkup.js";
import { citationParts, dictionaryLink, textRequestId } from "@/utils.js";
import ReaderNavBar from "./ReaderNavBar.vue";
import ReaderTabs from "./ReaderTabs.vue";
import ReaderText from "./ReaderText.vue";

const route = useRoute();
const router = useRouter();
const readerText = ref(null);
const reuseDialog = ref(null);
const similarDialog = ref(null);

const text = ref(null);
const docMetadata = ref(null);
const intertextualMetadata = ref(null);
const docsCited = ref([]);
const direction = ref(route.query.direction);
const reuseDirection = ref(route.query.intertextual ? route.query.direction : null);
const philoDb = ref(route.params.philoDb);
const prev = ref("");
const next = ref("");
const pages = ref({ before: [], after: [] });
const graphics = ref({ before: [], after: [] });
const similarDocs = ref([]);
const simDocsLoading = ref(false);
const sourceReuseCount = ref(0);
const targetReuseCount = ref(0);
const accessGranted = ref(true);
const loadError = ref("");
const intertextualPassages = ref(null);
const passageSimilarDocs = ref([]);
const tabIndex = ref(route.query.intertextual == "true" ? 1 : 0);
const toc = reactive({ docId: null, elements: [], position: 0, ready: false });
const stuck = ref(false);

const currentPhiloId = computed(() => route.params.doc.split("/").join(" ").trim());
const dbPrefix = computed(() => (direction.value ? `${direction.value}_` : ""));
const side = computed(() => (["source", "target"].includes(direction.value) && intertextualMetadata.value?.length ? direction.value : null));

usePageTitle(() =>
    docMetadata.value
        ? [citationParts(docMetadata.value, philoDb.value, { direction: direction.value, nolink: true }).map((p) => p.field).filter(Boolean).join(", ")]
        : ["Reading view"]
);

function fetchToc() {
    const docId = currentPhiloId.value.split(" ")[0];
    if (docId === toc.docId) {
        toc.ready = true;
        return;
    }
    toc.ready = false;
    http.get(`${philoUrl(route.params.philoDb)}/scripts/get_table_of_contents.py`, { params: { philo_id: currentPhiloId.value } })
        .then(({ data }) => {
            toc.docId = docId;
            toc.elements = data.toc;
            toc.position = data.current_obj_position;
            toc.ready = true;
        })
        .catch(() => {});
}

let request = 0;
function fetchData() {
    const current = ++request;
    const db = route.params.philoDb;
    hideForms();
    reuseDialog.value?.hide();
    similarDialog.value?.hide();
    accessGranted.value = true;
    loadError.value = "";
    text.value = null;
    docMetadata.value = null;
    docsCited.value = [];
    similarDocs.value = [];
    direction.value = route.query.direction;
    reuseDirection.value = route.query.intertextual ? route.query.direction : null;
    tabIndex.value = route.query.intertextual == "true" ? 1 : 0;
    const philoId = textRequestId(db, route.params.doc);
    http.get(hubApi(`get_text/${db}`), {
        params: {
            philo_id: philoId,
            pairid: route.query.pairid,
            direction: route.query.direction,
            intertextual: route.query.intertextual,
            byte: route.query.byte,
        },
        withCredentials: true,
    })
        .then(({ data }) => {
            if (current != request) return;
            philoDb.value = route.query.direction ? data.doc_metadata[`${dbPrefix.value}philo_db`] : data.doc_metadata.philo_db;
            docMetadata.value = data.doc_metadata;
            intertextualMetadata.value = data.intertextual_metadata;
            docsCited.value = data.docs_cited;
            const root = philoDbs[philoDb.value]?.page_images_url_root;
            const hasImages = data.imgs && Object.keys(data.imgs).length > 0;
            pages.value = hasImages ? imageLists(data.imgs, root, "current_obj_img", "all_imgs") : { before: [], after: [] };
            graphics.value = hasImages ? imageLists(data.imgs, root, "current_graphic_img", "graphics") : { before: [], after: [] };
            prev.value = data.prev;
            next.value = data.next;
            text.value = data.text;
            fetchToc();
        })
        .catch((error) => {
            if (current != request) return;
            if (error.response?.status == 403) accessGranted.value = false;
            else loadError.value = error.response ? `the server answered ${error.response.status}` : "the server could not be reached";
        });
    http.get(hubApi(`check_for_alignments/${db}/`), { params: { philo_id: philoId } })
        .then(({ data }) => {
            if (current != request) return;
            sourceReuseCount.value = data.source_count;
            targetReuseCount.value = data.target_count;
        })
        .catch(() => {});
    simDocsLoading.value = true;
    http.get(hubApi(`get_similar_docs/${db}`), { params: { philo_id: philoId } })
        .then(({ data }) => {
            if (current == request) similarDocs.value = data;
        })
        .catch(() => {})
        .finally(() => {
            if (current == request) simDocsLoading.value = false;
        });
}

function openPassage(group) {
    if (!("intertextual" in route.query)) {
        http.get(hubApi(`retrieve_passage/${route.query.pairid}`), {
            params: { start_byte: group.offsets[0], direction: route.query.direction },
        }).then(({ data }) => {
            intertextualPassages.value = [{ ...data, metadata: { ...intertextualMetadata.value[0][0], ...docMetadata.value } }];
            reuseDialog.value.show();
        });
        return;
    }
    const passagesMetadata = intertextualMetadata.value[parseInt(group.n)];
    http.post(hubApi("retrieve_passages_all/"), {
        pairids: passagesMetadata.map((m) => m.pairid),
        passageids: passagesMetadata.map((m) => m.passageid),
    }).then(({ data }) => {
        intertextualPassages.value = passagesMetadata.map((metadata, i) => ({ ...data[i], metadata: { ...metadata, ...docMetadata.value } }));
        reuseDialog.value.show();
    });
}

function goToPassage(passageid) {
    const n = intertextualMetadata.value.findIndex((group) => group.some((passage) => passage.passageid == passageid));
    readerText.value?.scrollToPassage(n);
}

function backToTop() {
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    document.getElementById("main-content")?.focus({ preventScroll: true });
}

function goToSection(philoId) {
    router.push(`/navigate/${philoDb.value}/${philoId.split(/[- ]/).join("/")}`);
}

function lookUp(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const selection = window.getSelection().toString();
    if (event.key === "d") {
        window.open(dictionaryLink(selection, docMetadata.value?.[`${dbPrefix.value}date`]));
    } else if (event.key == "s") {
        http.post(hubApi("submit_passage"), { passage: selection }).then(({ data }) => {
            passageSimilarDocs.value = data;
            similarDialog.value.show();
        });
    }
}

watch(() => route.fullPath, () => route.name == "TextNavigation" && fetchData(), { immediate: true });
</script>
