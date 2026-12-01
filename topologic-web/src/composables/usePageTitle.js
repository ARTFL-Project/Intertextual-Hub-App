import { watchEffect } from "vue";
import { model } from "../config.js";

export function usePageTitle(parts) {
    watchEffect(() => {
        const items = [].concat(parts()).filter(Boolean);
        document.title = [...items, `TopoLogic ${model}`, "Intertextual Hub"].join(" - ");
    });
}
