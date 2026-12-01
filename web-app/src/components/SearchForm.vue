<template>
    <div class="card position-relative border-top-0 search-form-card">
        <div class="card-body">
            <div class="row">
                <div class="col-12 col-lg-8 col-xl-7">
                    <form role="search" aria-label="Search and retrieval" @submit.prevent="search" @reset.prevent="clearForm">
                        <div class="input-group mb-1" id="words">
                            <label class="input-group-text" for="search-words">Words</label>
                            <input
                                id="search-words"
                                class="form-control"
                                type="text"
                                v-model.lazy="formValues.words"
                                placeholder="e.g. conspirateurs aristocrates ennemis royalistes"
                                lang="fr"
                            />
                            <div class="dropdown topic-dropdown">
                                <button
                                    class="btn btn-outline-secondary dropdown-toggle rounded-0 rounded-end h-100"
                                    type="button"
                                    data-bs-toggle="dropdown"
                                    data-bs-offset="0,10"
                                    aria-expanded="false"
                                >
                                    Select topic
                                </button>
                                <ul class="dropdown-menu dropdown-menu-end topic-menu">
                                    <li v-for="topic in topics" :key="topic.name">
                                        <button class="dropdown-item" type="button" @click="selectTopic(topic.description)">
                                            <b>Topic {{ topic.name }}:</b> <span lang="fr">{{ topic.description }}</span>
                                        </button>
                                    </li>
                                </ul>
                            </div>
                        </div>
                        <div class="mb-3 d-flex flex-wrap align-items-center gap-3">
                            <div class="form-check mb-0">
                                <input class="form-check-input" type="checkbox" id="search-stemmed" v-model="stemmed" />
                                <label class="form-check-label" for="search-stemmed">stem words</label>
                            </div>
                            <div class="form-check mb-0">
                                <input class="form-check-input" type="checkbox" id="search-binding" v-model="orSearch" />
                                <label class="form-check-label" for="search-binding">OR search</label>
                            </div>
                            <button type="button" class="btn btn-sm btn-outline-secondary" @click="addAssociatedWords()">
                                add 10 most associated words
                            </button>
                        </div>
                        <div class="alert alert-danger alert-dismissible" role="alert" v-if="alert">
                            The term <b lang="fr">{{ alertWord }}</b> is not present in the associated words index
                            <button type="button" class="btn-close" aria-label="Close this message" @click="alert = ''"></button>
                        </div>
                        <div class="input-group mb-3" v-for="field in metadataFields" :key="field.value">
                            <label class="input-group-text" :for="`search-${field.value}`">{{ field.label }}</label>
                            <input
                                :id="`search-${field.value}`"
                                class="form-control"
                                type="text"
                                v-model="formValues[field.value]"
                                :placeholder="`e.g. ${field.example}`"
                            />
                        </div>
                        <DateField
                            id="search-date"
                            v-model:date-type="dateType"
                            v-model:exact="exactDate"
                            v-model:from="dateRange.from"
                            v-model:to="dateRange.to"
                        />
                        <div class="input-group mb-3">
                            <label class="input-group-text" for="search-collections">Collections</label>
                            <select id="search-collections" class="form-select" v-model="collectionSelected">
                                <option v-for="option in collections" :key="option.text" :value="option.value">
                                    {{ option.text }}
                                </option>
                            </select>
                        </div>
                        <div class="input-group mb-3">
                            <label class="input-group-text" for="search-periods">Period</label>
                            <select id="search-periods" class="form-select" v-model="periodSelected">
                                <option v-for="option in periods" :key="option.text" :value="option.value">
                                    {{ option.text }}
                                </option>
                            </select>
                        </div>
                        <fieldset class="mb-3 limit-field">
                            <legend class="input-group-text mb-0">Max results displayed</legend>
                            <div class="btn-group" role="group">
                                <template v-for="limit in limits" :key="limit">
                                    <input
                                        type="radio"
                                        class="btn-check"
                                        name="search-limit"
                                        :id="`search-limit-${limit}`"
                                        :value="limit"
                                        v-model="formValues.limit"
                                    />
                                    <label class="btn btn-outline-secondary rounded-0" :for="`search-limit-${limit}`">{{ limit }}</label>
                                </template>
                            </div>
                        </fieldset>
                        <div class="btn-group mt-4">
                            <button type="submit" class="btn btn-secondary">Search</button>
                            <button type="reset" class="btn btn-outline-secondary">Reset</button>
                        </div>
                    </form>
                </div>
                <div class="col d-none d-lg-block">
                    <p>Term queries run from this form return a list of documents ranked by revelance.</p>
                    <p>
                        Queries can be executed just with search terms or can be delimited using bibliographic
                        criteria. Simple bibliographic queries work, as well. Author and Title fields accept boolean
                        ORs.
                    </p>
                    <p>
                        Metadata permitting, queries can be delimited by date down to the day. The format for dates is
                        "YYYY-MM-DD", "YYYY-MM", or just "YYYY". End dates support date-range searching.
                    </p>
                </div>
            </div>
        </div>
        <button type="button" class="btn btn-outline-secondary panel-close" @click="hideForms()">Close</button>
    </div>
</template>

<script setup>
import { computed, inject, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { hubApi, http } from "@/api.js";
import { appConfig, philoDbs } from "@/config.js";
import { hideForms } from "@/state.js";
import { copyObject, paramsToRoute } from "@/utils.js";
import DateField from "./DateField.vue";

const route = useRoute();
const router = useRouter();
const modelData = inject("modelData");

const metadataFields = [
    { label: "Author", value: "author", example: "Rousseau, Jean-Jacques" },
    { label: "Title", value: "title", example: "Du contrat social" },
];
const limits = [100, 250, 500];
const collections = [
    { text: "All collections", value: null },
    ...Object.keys(philoDbs).map((db) => ({ value: db, text: philoDbs[db].name })),
];
const periods = [{ text: "All periods", value: null }, ...appConfig.periods];
const topics = modelData.topics_words;

const formValues = ref({ limit: 100, stemmed: "yes" });
const dateType = ref("exact");
const dateRange = reactive({ from: null, to: null });
const collectionSelected = ref(null);
const periodSelected = ref(null);
const alert = ref("");
const alertWord = ref("");

const query = route.query;
if (Object.keys(query).length > 0) {
    formValues.value = copyObject(query);
    if (formValues.value.limit) formValues.value.limit = Number(formValues.value.limit);
    if (query.date && query.date.match("<=>")) {
        dateType.value = "range";
        [dateRange.from, dateRange.to] = query.date.split("<=>");
    }
    if (query.collections) collectionSelected.value = query.collections;
    if (query.periods) periodSelected.value = query.periods;
}

const stemmed = computed({
    get: () => formValues.value.stemmed == "yes",
    set: (on) => (formValues.value.stemmed = on ? "yes" : false),
});
const orSearch = computed({
    get: () => formValues.value.binding == "OR",
    set: (on) => (formValues.value.binding = on ? "OR" : ""),
});
const exactDate = computed({
    get: () => formValues.value.date || "",
    set: (value) => (formValues.value.date = value),
});

watch(dateType, (type) => {
    if (type == "exact") formValues.value.date = "";
});

function search() {
    alert.value = "";
    const values = { ...formValues.value };
    if (dateType.value == "range") {
        if (dateRange.from || dateRange.to) {
            if (!dateRange.from) dateRange.from = 1700;
            if (!dateRange.to) dateRange.to = 1800;
            values.date = `${dateRange.from}<=>${dateRange.to}`;
        } else {
            dateType.value = "exact";
        }
    }
    if (collectionSelected.value) values.collections = collectionSelected.value;
    else delete values.collections;
    if (periodSelected.value) values.periods = periodSelected.value;
    else delete values.periods;
    router.push(paramsToRoute(values, "/search"));
}

function clearForm() {
    alert.value = "";
    formValues.value = {};
    periodSelected.value = null;
    collectionSelected.value = null;
    dateType.value = "exact";
    dateRange.from = null;
    dateRange.to = null;
}

function selectTopic(description) {
    formValues.value.words = description.replace(/,/g, "");
    formValues.value.binding = "OR";
}

function addAssociatedWords() {
    alert.value = "";
    const words = (formValues.value.words || "").trim();
    if (!words || words.split(" ").length > 1) {
        window.alert("This feature only works with one word in the search box");
        return;
    }
    http.get(hubApi(`get_associated_words/${formValues.value.words}`))
        .then((response) => {
            formValues.value.words = `${formValues.value.words} ${response.data.map((w) => w.word).join(" ")}`;
            formValues.value.binding = "OR";
        })
        .catch(() => {
            alertWord.value = formValues.value.words;
            alert.value = "unknown";
        });
}
</script>
