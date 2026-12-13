<template>
    <div class="row mb-4 passage-pair" :id="passage.passageid">
        <template v-if="passage.metadata">
            <div class="col-12 col-md-6 mt-2 side-source">
                <h3 class="h6 text-center pb-2">Earlier use</h3>
                <p class="pt-3 px-3">
                    <Citations :doc-pair="passage.metadata" direction="source" :philo-db="sourcePhiloDb" />
                </p>
                <button type="button" class="btn btn-sm btn-outline-secondary ms-3 mb-2" @click="goToDocument('source')">
                    See {{ seeWhat }} in document
                </button>
            </div>
            <div class="col-12 col-md-6 mt-2 pair-target-column side-target">
                <h3 class="h6 text-center pb-2">Later use</h3>
                <p class="pt-3 px-3">
                    <Citations :doc-pair="passage.metadata" direction="target" :philo-db="targetPhiloDb" />
                </p>
                <button type="button" class="btn btn-sm btn-outline-secondary ms-3 mb-2" @click="goToDocument('target')">
                    See {{ seeWhat }} in document
                </button>
            </div>
        </template>
        <div class="col-12 col-md-6 mb-2 text side-source">
            <p class="side-label px-3 mb-0">Earlier</p>
            <p class="card-text text-justify px-3 pt-2 mb-4" lang="fr">
                {{ passage.source_context_before }}
                <span class="source-passage"
                    ><template v-if="diffs"
                        ><template v-for="(piece, index) in diffs.source" :key="index"
                            ><del v-if="piece.removed" class="removed">{{ piece.text }}</del
                            ><template v-else>{{ piece.text }}</template></template
                        ></template
                    ><template v-else>{{ passage.source_passage }}</template></span
                >
                {{ passage.source_context_after }}
            </p>
        </div>
        <div class="col-12 col-md-6 mb-2 text pair-target-column side-target">
            <p class="side-label px-3 mb-0">Later</p>
            <p class="card-text text-justify px-3 pt-2 mb-4" lang="fr">
                {{ passage.target_context_before }}
                <span class="target-passage"
                    ><template v-if="diffs"
                        ><template v-for="(piece, index) in diffs.target" :key="index"
                            ><ins v-if="piece.added" class="added">{{ piece.text }}</ins
                            ><template v-else>{{ piece.text }}</template></template
                        ></template
                    ><template v-else>{{ passage.target_passage }}</template></span
                >
                {{ passage.target_context_after }}
            </p>
        </div>
        <div class="col-12 text-center">
            <button type="button" class="diff-btn" :aria-pressed="diffs ? 'true' : 'false'" @click="toggleDifferences">
                {{ diffs ? "Hide differences" : "Show differences" }}
            </button>
            <div class="diff-loading" v-if="diffing"><ProgressSpinner sm message="Comparing the passages" /></div>
        </div>
    </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import { useRouter } from "vue-router";
import { navigateRoute, pluralize } from "@/utils.js";
import Citations from "./Citations.vue";
import ProgressSpinner from "./ProgressSpinner.vue";

const props = defineProps({
    passage: { type: Object, required: true },
    sourcePhiloDb: { type: String, required: true },
    sourcePhiloId: { type: String, required: true },
    targetPhiloDb: { type: String, required: true },
    targetPhiloId: { type: String, required: true },
    passageNumber: { type: [Number, String], default: 1 },
    pairid: { type: String, default: "" },
    message: { type: String, default: "" },
});

const router = useRouter();
const diffs = ref(null);
const diffing = ref(false);
let worker = null;

if (props.passage.metadata) {
    props.passage.metadata.source_philo_id = props.sourcePhiloId;
    props.passage.metadata.target_philo_id = props.targetPhiloId;
}

const seeWhat = computed(
    () => props.message || `${pluralize("this", props.passageNumber)} ${pluralize("passage", props.passageNumber)}`
);

function goToDocument(direction) {
    const pairid = props.pairid || props.passage.metadata.pairid;
    const [db, id] = direction == "source" ? [props.sourcePhiloDb, props.sourcePhiloId] : [props.targetPhiloDb, props.targetPhiloId];
    router.push(navigateRoute(db, id, pairid, direction));
}

function toggleDifferences() {
    if (diffs.value) {
        diffs.value = null;
        return;
    }
    const source = props.passage.source_passage || "";
    const target = props.passage.target_passage || "";
    if (source.length > 50000 || target.length > 50000) {
        window.alert("Passage of 50000 words or more may take up a long time to compare");
    }
    diffing.value = true;
    worker = new Worker(new URL("../workers/diff.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (event) => {
        const result = { source: [], target: [] };
        for (const [op, text] of event.data) {
            if (op === 0) {
                result.source.push({ text });
                result.target.push({ text });
            } else if (op === -1) result.source.push({ text, removed: true });
            else result.target.push({ text, added: true });
        }
        diffs.value = result;
        diffing.value = false;
        worker.terminate();
        worker = null;
    };
    worker.postMessage([source, target]);
}

onBeforeUnmount(() => worker?.terminate());
</script>
