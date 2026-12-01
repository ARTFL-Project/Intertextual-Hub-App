<template>
    <div class="mb-3 date-field">
        <div class="input-group flex-nowrap">
            <label v-if="dateType == 'exact'" class="input-group-text" :for="`${id}-exact`">Date</label>
            <span v-else class="input-group-text" :id="`${id}-label`">Date</span>
            <div class="dropdown">
                <button
                    class="btn btn-outline-secondary dropdown-toggle rounded-0 h-100"
                    type="button"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                    :aria-label="`Date type: ${dateType}`"
                >
                    {{ dateType }}
                </button>
                <ul class="dropdown-menu">
                    <li><button class="dropdown-item" type="button" @click="$emit('update:dateType', 'exact')">exact</button></li>
                    <li><button class="dropdown-item" type="button" @click="$emit('update:dateType', 'range')">range</button></li>
                </ul>
            </div>
            <input
                v-if="dateType == 'exact'"
                :id="`${id}-exact`"
                class="form-control"
                type="text"
                :placeholder="`e.g. ${examples[0]}`"
                :aria-describedby="`${id}-hint`"
                :value="exact"
                @input="$emit('update:exact', $event.target.value)"
            />
            <div v-else class="d-flex flex-wrap range-parts" role="group" :aria-labelledby="`${id}-label`">
                <div class="input-group range-part">
                    <label class="input-group-text" :for="`${id}-from`">from</label>
                    <input
                        :id="`${id}-from`"
                        class="form-control"
                        type="text"
                        placeholder="e.g. 1770"
                        :aria-describedby="`${id}-hint`"
                        :value="from"
                        @input="$emit('update:from', $event.target.value)"
                    />
                </div>
                <div class="input-group range-part">
                    <label class="input-group-text" :for="`${id}-to`">to</label>
                    <input
                        :id="`${id}-to`"
                        class="form-control"
                        type="text"
                        placeholder="e.g. 1799"
                        :aria-describedby="`${id}-hint`"
                        :value="to"
                        @input="$emit('update:to', $event.target.value)"
                    />
                </div>
            </div>
        </div>
        <div class="form-text" :id="`${id}-hint`">Dates as YYYY, YYYY-MM or YYYY-MM-DD.</div>
    </div>
</template>

<script setup>
defineProps({
    id: { type: String, required: true },
    dateType: { type: String, default: "exact" },
    exact: { type: String, default: "" },
    from: { type: [String, Number], default: "" },
    to: { type: [String, Number], default: "" },
    examples: { type: Array, default: () => ["1789"] },
});
defineEmits(["update:dateType", "update:exact", "update:from", "update:to"]);
</script>
