import { ref } from "vue";

export const panelOpen = ref(true);
export const selectedModule = ref("home");

export function hideForms() {
    panelOpen.value = false;
}

export function showForms() {
    panelOpen.value = true;
}
