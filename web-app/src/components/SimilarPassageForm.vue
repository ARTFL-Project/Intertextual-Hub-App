<template>
    <div class="card position-relative border-top-0">
        <div class="card-body">
            <form aria-label="Explore text reuse" @submit.prevent="search" @reset.prevent="clearForm">
                <div class="row">
                    <div
                        v-for="direction in ['source', 'target']"
                        :key="direction"
                        class="col-12 col-md-6"
                        :class="[`side-${direction}`, { 'reuse-target-column': direction == 'target' }]"
                    >
                        <fieldset>
                            <legend class="h6 text-center pb-2 reuse-legend">{{ direction == "source" ? "Earlier text" : "Later text" }}</legend>
                            <div class="input-group mb-3" v-for="field in metadataFields[direction]" :key="field.value">
                                <label class="input-group-text" :for="`reuse-${field.value}`">{{ field.label }}</label>
                                <input
                                    :id="`reuse-${field.value}`"
                                    class="form-control"
                                    type="text"
                                    :placeholder="field.placeholder"
                                    v-model="formValues[field.value]"
                                />
                            </div>
                            <DateField
                                :id="`reuse-${direction}-date`"
                                :examples="['1750']"
                                v-model:date-type="dateType[direction]"
                                v-model:exact="exactDates[direction].value"
                                v-model:from="dateRange[direction].from"
                                v-model:to="dateRange[direction].to"
                            />
                        </fieldset>
                    </div>
                </div>
                <div class="btn-group">
                    <button type="submit" class="btn btn-secondary">Search</button>
                    <button type="reset" class="btn btn-outline-secondary">Reset</button>
                </div>
            </form>
        </div>
        <button type="button" class="btn btn-outline-secondary panel-close" @click="hideForms()">Close</button>
    </div>
</template>

<script setup>
import { computed, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { hideForms } from "@/state.js";
import { copyObject, paramsToRoute } from "@/utils.js";
import DateField from "./DateField.vue";

const route = useRoute();
const router = useRouter();

const metadataFields = {
    source: [
        { label: "Author", value: "source_author", placeholder: "e.g. Rousseau, Jean-Jacques" },
        { label: "Title", value: "source_title", placeholder: "e.g. Du contrat social" },
    ],
    target: [
        { label: "Author", value: "target_author", placeholder: "e.g. Robespierre, Maximilien" },
        { label: "Title", value: "target_title", placeholder: "e.g. Discours sur l'organisation des Gardes nationales" },
    ],
};

const formValues = ref(copyObject(route.query));
const dateType = reactive({ source: "exact", target: "exact" });
const dateRange = reactive({ source: { from: null, to: null }, target: { from: null, to: null } });
for (const direction of ["source", "target"]) {
    const date = route.query[`${direction}_date`];
    if (date && date.match("<=>")) {
        dateType[direction] = "range";
        [dateRange[direction].from, dateRange[direction].to] = date.split("<=>");
    }
}

const exactDates = Object.fromEntries(
    ["source", "target"].map((direction) => [
        direction,
        computed({
            get: () => formValues.value[`${direction}_date`] || "",
            set: (value) => (formValues.value[`${direction}_date`] = value),
        }),
    ])
);

function search() {
    delete formValues.value.direction;
    const values = { start: "0" };
    for (const key in formValues.value) {
        if (key.startsWith("source") || key.startsWith("target")) values[key] = formValues.value[key];
    }
    for (const direction of ["source", "target"]) {
        const range = dateRange[direction];
        if (dateType[direction] == "range" && range.from && String(range.from).length > 0) {
            values[`${direction}_date`] = `${range.from}<=>${range.to}`;
        }
    }
    router.push(paramsToRoute(values, "/seq-pair/search"));
}

function clearForm() {
    formValues.value = {};
}
</script>
