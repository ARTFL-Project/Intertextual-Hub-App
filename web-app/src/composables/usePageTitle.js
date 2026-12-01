import { watchEffect } from "vue";

export function usePageTitle(parts) {
    watchEffect(() => {
        const items = [].concat(parts()).filter(Boolean);
        if (items.length) document.title = [...items, "Intertextual Hub"].join(" - ");
    });
}
