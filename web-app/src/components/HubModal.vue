<template>
    <div class="modal fade" :id="id" ref="el" tabindex="-1" :aria-labelledby="`${id}-title`" aria-hidden="true">
        <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-header">
                    <h2 class="modal-title h5" :id="`${id}-title`">{{ title }}</h2>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" :aria-label="`Close: ${title}`"></button>
                </div>
                <div class="modal-body"><slot></slot></div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { Modal } from "bootstrap";
import { onBeforeUnmount, onMounted, ref } from "vue";

defineProps({ id: { type: String, required: true }, title: { type: String, required: true } });

const el = ref(null);
let modal = null;
let opener = null;

function restoreFocus() {
    if (opener && document.contains(opener)) opener.focus();
    opener = null;
}

onMounted(() => {
    modal = new Modal(el.value);
    el.value.addEventListener("hidden.bs.modal", restoreFocus);
});
onBeforeUnmount(() => {
    el.value?.removeEventListener("hidden.bs.modal", restoreFocus);
    modal?.hide();
    modal?.dispose();
    document.querySelectorAll(".modal-backdrop").forEach((b) => b.remove());
    document.body.classList.remove("modal-open");
    document.body.style.removeProperty("overflow");
    document.body.style.removeProperty("padding-right");
});

defineExpose({
    show() {
        opener = document.activeElement;
        modal?.show();
    },
    hide() {
        modal?.hide();
    },
});
</script>
