<template>
    <div class="reader-text">
        <div
            id="main-text"
            ref="textRoot"
            class="text"
            lang="fr"
            tabindex="0"
            role="region"
            aria-label="Text"
            v-html="html"
            @keydown="$emit('shortcut', $event)"
            @click="onTextClick"
        ></div>
        <div
            v-if="card.open && cardMetadata.length"
            ref="cardEl"
            class="passage-card shadow px-2 pt-2"
            role="tooltip"
            :id="cardId"
            @mouseenter="keepCard"
            @mouseleave="hideCardSoon"
        >
            <h3 class="h6 mb-3"><strong>Passage found in:</strong></h3>
            <div class="px-2" v-for="(metadata, index) in cardShown" :key="index">
                <Citations v-if="direction == 'target'" :doc-pair="metadata" direction="source" :philo-db="metadata.source_philo_db" nolink />
                <Citations v-else :doc-pair="metadata" direction="target" :philo-db="metadata.target_philo_db" nolink />
                <hr class="m-2" v-if="index != cardShown.length - 1" />
            </div>
            <p class="px-2 mt-2 mb-0" v-if="cardMetadata.length > cardShown.length">
                and {{ cardMetadata.length - cardShown.length }} more {{ cardMetadata.length - cardShown.length == 1 ? "text" : "texts" }}
            </p>
            <p class="mt-3 mb-0"><strong>Click on passage to see reuse.</strong></p>
        </div>
    </div>
</template>

<script setup>
import { createPopper } from "@popperjs/core";
import { Popover } from "bootstrap";
import DOMPurify from "dompurify";
import GLightbox from "glightbox";
import "glightbox/dist/css/glightbox.min.css";
import { computed, nextTick, onBeforeUnmount, reactive, ref, useId, watch } from "vue";
import { useRouter } from "vue-router";
import { http, philoUrl } from "@/api.js";
import Citations from "@/components/Citations.vue";
import { galleryItems, labelPageBreaks, markHeadings, pageNumberOf, passageGroups, rewriteInternalLinks } from "@/textMarkup.js";

const props = defineProps({
    html: { type: String, default: null },
    db: { type: String, required: true },
    philoId: { type: String, required: true },
    direction: { type: String, default: "" },
    pairid: { type: String, default: "" },
    byte: { type: String, default: "" },
    hash: { type: String, default: "" },
    intertextualMetadata: { type: Array, default: () => [] },
    pages: { type: Object, default: () => ({ before: [], after: [] }) },
    graphics: { type: Object, default: () => ({ before: [], after: [] }) },
});
const emit = defineEmits(["shortcut", "open-passage", "processed"]);

const router = useRouter();
const textRoot = ref(null);
const cardEl = ref(null);
const cardId = `passage-card-${useId()}`;
const card = reactive({ open: false, n: null, anchor: null });
let popper = null;
let resizer = null;
let hideTimer = null;
let popovers = [];
let gallery = null;
let cleanups = [];

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const cardMetadata = computed(() => (card.n == null ? [] : props.intertextualMetadata?.[parseInt(card.n)] || []));
const cardShown = computed(() => cardMetadata.value.slice(0, 5));

function scrollToElement(el, offset = 150) {
    const top = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top, behavior: reduceMotion() ? "auto" : "smooth" });
}

async function showCard(n, anchor) {
    clearTimeout(hideTimer);
    // Hovered, then pressed: placed again rather than rebuilt, so it never jumps under the pointer
    if (card.open && card.n === n && card.anchor === anchor) return popper?.update();
    if (card.anchor && card.anchor !== anchor) card.anchor.removeAttribute("aria-describedby");
    markPassage(n);
    card.n = n;
    card.anchor = anchor;
    card.open = true;
    document.addEventListener("keydown", escapeCard);
    await nextTick();
    if (!cardEl.value) return;
    if (anchor.tagName == "BUTTON") anchor.setAttribute("aria-describedby", cardId);
    popper?.destroy();
    const margin = marginBeside(anchor);
    cardEl.value.style.maxWidth = margin ? `${margin.width}px` : "";
    popper = createPopper(margin?.reference || anchor, cardEl.value, {
        placement: margin ? "right-start" : "top",
        strategy: "fixed",
        modifiers: [
            { name: "offset", options: { offset: [0, margin ? 24 : 8] } },
            { name: "flip", enabled: !margin },
            { name: "preventOverflow", options: { padding: 8, tether: !margin } },
            { name: "fitRoom", enabled: true, phase: "beforeRead", fn: ({ state }) => fitRoom(state, !!margin) },
        ],
    });
    popper.forceUpdate();
    ownMarker(n);
    resizer?.disconnect();
    if (window.ResizeObserver) {
        resizer = new ResizeObserver(() => popper?.update());
        resizer.observe(cardEl.value);
    }
}

// The passage's own marker stays above its card, so a press on it always reaches it
function ownMarker(n) {
    for (const el of textRoot.value?.querySelectorAll(".owns-card") || []) el.classList.remove("owns-card");
    if (n != null) textRoot.value?.querySelector(`.passage-marker[n="${n}"] .passage-marker-button`)?.classList.add("owns-card");
}

// No taller than the window beside the page, or than the larger room above or below the passage: the card scrolls
function fitRoom(state, beside) {
    const el = state.elements.popper;
    const box = state.elements.reference.getBoundingClientRect();
    const room = beside ? window.innerHeight - 16 : Math.max(box.top, window.innerHeight - box.bottom) - 24;
    el.style.maxHeight = `${room}px`;
    state.rects.popper.height = Math.min(el.offsetHeight - el.clientHeight + el.scrollHeight, room);
}

// The card beside the page, level with the passage, where the margin has room for it; above the passage otherwise
function marginBeside(anchor) {
    const page = textRoot.value?.closest(".text-page");
    const width = page ? Math.min(420, window.innerWidth - page.getBoundingClientRect().right - 48) : 0;
    if (width < 260) return null;
    const reference = {
        contextElement: anchor,
        getBoundingClientRect() {
            const top = anchor.getBoundingClientRect().top;
            const right = page.getBoundingClientRect().right;
            return { top, bottom: top, left: right, right, width: 0, height: 0, x: right, y: top };
        },
    };
    return { reference, width };
}

function markPassage(n) {
    for (const el of textRoot.value?.querySelectorAll(".passage-active") || []) el.classList.remove("passage-active");
    if (n != null) for (const el of textRoot.value.querySelectorAll(`.passage-${n}`)) el.classList.add("passage-active");
}

function escapeCard(event) {
    if (event.key == "Escape") hideCard();
}

function hideCard() {
    clearTimeout(hideTimer);
    document.removeEventListener("keydown", escapeCard);
    markPassage(null);
    card.anchor?.removeAttribute("aria-describedby");
    card.open = false;
    resizer?.disconnect();
    resizer = null;
    ownMarker(null);
    popper?.destroy();
    popper = null;
}

function hideCardSoon() {
    clearTimeout(hideTimer);
    if (card.anchor && card.anchor === document.activeElement) return;
    hideTimer = setTimeout(hideCard, 300);
}

function keepCard() {
    clearTimeout(hideTimer);
}

function listen(el, type, handler) {
    el.addEventListener(type, handler);
    cleanups.push(() => el.removeEventListener(type, handler));
}

function setUpPassages(root) {
    for (const group of passageGroups(root)) {
        let quiet = false;
        // Focus on the passage's button first, for the dialog to return it there
        const open = () => {
            quiet = true;
            button.focus({ preventScroll: true });
            quiet = false;
            hideCard();
            emit("open-passage", group);
        };
        const button = document.createElement("button");
        button.type = "button";
        button.className = "passage-marker-button";
        button.textContent = String(parseInt(group.n) + 1);
        button.setAttribute("aria-label", `Reused passage ${parseInt(group.n) + 1}: show its reuse`);
        group.marker.replaceChildren(button);
        listen(button, "click", open);
        listen(button, "focus", () => quiet || showCard(group.n, button));
        listen(button, "blur", hideCardSoon);
        for (const span of group.spans) {
            listen(span, "click", open);
            listen(span, "mouseenter", () => showCard(group.n, span));
            listen(span, "mouseleave", hideCardSoon);
        }
        listen(group.marker, "mouseenter", () => showCard(group.n, button));
        listen(group.marker, "mouseleave", hideCardSoon);
    }
}

function notePopover(note, content) {
    const popover = new Popover(note, {
        html: true,
        content: DOMPurify.sanitize(content),
        trigger: "focus",
        customClass: "custom-popover text-view shadow-lg note-popover",
    });
    listen(note, "shown.bs.popover", () => {
        const tip = Popover.getInstance(note)?.tip;
        if (tip) tip.setAttribute("lang", "fr");
    });
    listen(note, "keydown", (event) => {
        if (event.key == "Escape") popover.hide();
    });
    popovers.push(popover);
    return popover;
}

function setUpNotes(root) {
    [...root.querySelectorAll(".note")].forEach((note, index) => {
        const content = note.nextElementSibling?.classList.contains("note-content") ? note.nextElementSibling.innerHTML : "";
        if (!content) return;
        const label = note.textContent.trim() == "note" ? "" : note.textContent.trim();
        note.setAttribute("role", "button");
        note.setAttribute("tabindex", "0");
        note.setAttribute("aria-label", `Note ${label || index + 1}`.trim());
        note.removeAttribute("data-toggle");
        notePopover(note, content);
    });
    [...root.querySelectorAll(".note-ref")].forEach((noteRef, index) => {
        noteRef.setAttribute("role", "button");
        noteRef.setAttribute("tabindex", "0");
        noteRef.setAttribute("aria-label", `Note ${noteRef.textContent.trim() || index + 1}`);
        noteRef.removeAttribute("data-toggle");
        let started = false;
        listen(noteRef, "focus", () => {
            if (started) return;
            started = true;
            http.get(`${philoUrl(props.db)}/scripts/get_notes.py`, {
                params: { target: noteRef.getAttribute("target"), philo_id: props.philoId },
            }).then((response) => {
                const popover = notePopover(noteRef, response.data.text || "");
                if (document.activeElement === noteRef) popover.show();
            });
        });
    });
}

const lightboxHTML = `<div id="glightbox-body" class="glightbox-container" tabindex="-1" role="dialog" aria-label="Page images" aria-hidden="false">
    <div class="gloader visible"></div>
    <div class="goverlay"></div>
    <div class="gcontainer">
    <div id="glightbox-slider" class="gslider"></div>
    <button class="gfull gbtn" aria-label="Open the full-size image in a new tab" data-taborder="4">&nearr;</button>
    <button class="gclose gbtn" aria-label="Close" data-taborder="3">{closeSVG}</button>
    <button class="gprev gbtn" aria-label="Previous" data-taborder="2">{prevSVG}</button>
    <button class="gnext gbtn" aria-label="Next" data-taborder="1">{nextSVG}</button>
</div>
</div>`;

function openGallery(imageType, clicked) {
    const lists = imageType == "page-image-link" ? props.pages : imageType == "inline-img" ? props.graphics : { before: [], after: [] };
    const items = galleryItems(textRoot.value, imageType, lists.before, lists.after);
    const start = Math.max(0, items.findIndex((item) => item.el === clicked));
    gallery?.destroy();
    gallery = GLightbox({
        elements: items.map((item) => {
            const page = pageNumberOf(item.label, item.href);
            return { href: item.href, type: "image", alt: imageType == "page-image-link" ? `Page ${page}` : `Image ${page}` };
        }),
        startAt: start,
        loop: false,
        touchNavigation: true,
        keyboardNavigation: true,
        lightboxHTML,
    });
    gallery.on("open", () => {
        document.querySelector(".glightbox-container .gfull")?.addEventListener("click", () => {
            const item = items[gallery.index] || items[start];
            if (item) window.open(item.large, "_blank", "noopener");
        });
    });
    gallery.on("close", () => clicked?.focus({ preventScroll: true }));
    gallery.open();
}

function onTextClick(event) {
    const image = event.target.closest(".page-image-link, .inline-img, .external-img");
    if (image && textRoot.value.contains(image)) {
        event.preventDefault();
        const type = ["page-image-link", "inline-img", "external-img"].find((t) => image.classList.contains(t));
        openGallery(type, image);
        return;
    }
    const link = event.target.closest("a.xml-ref-cross, a.link-back");
    const href = link?.getAttribute("href");
    if (href && href.startsWith(`/navigate/${props.db}/`)) {
        event.preventDefault();
        const [path, hash] = href.split("#");
        if (path == window.location.pathname && hash) {
            const target = document.getElementById(hash);
            if (target) {
                scrollToElement(target, 250);
                target.focus({ preventScroll: true });
            }
        } else router.push(href);
    }
}

function scrollToTarget(root) {
    if (props.pairid) {
        const first = root.querySelector(".passage-marker");
        if (first) return scrollToElement(first);
    }
    const highlight = root.querySelector(".highlight");
    if (highlight) {
        const inNote = highlight.closest(".note-content");
        const target = inNote ? inNote.previousElementSibling : highlight;
        scrollToElement(target);
        if (inNote) setTimeout(() => target.focus({ preventScroll: true }), 500);
        return;
    }
    if (props.hash) {
        const target = document.getElementById(props.hash.slice(1));
        if (target) {
            scrollToElement(target, 250);
            target.focus({ preventScroll: true });
        }
    }
}

function teardown() {
    hideCard();
    cleanups.forEach((fn) => fn());
    cleanups = [];
    popovers.forEach((p) => p.dispose());
    popovers = [];
    gallery?.destroy();
    gallery = null;
}

async function process() {
    teardown();
    await nextTick();
    const root = textRoot.value;
    if (!root || props.html == null) return;
    rewriteInternalLinks(root, props.db);
    labelPageBreaks(root);
    markHeadings(root);
    setUpPassages(root);
    setUpNotes(root);
    scrollToTarget(root);
    emit("processed");
}

function scrollToPassage(n) {
    const marker = textRoot.value?.querySelector(`.passage-marker[n='${n}']`);
    if (!marker) return;
    scrollToElement(marker);
    setTimeout(() => marker.querySelector("button")?.focus({ preventScroll: true }), reduceMotion() ? 0 : 700);
}

defineExpose({ scrollToPassage });
watch(() => props.html, process, { immediate: true });
onBeforeUnmount(teardown);
</script>
