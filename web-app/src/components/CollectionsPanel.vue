<template>
    <div>
        <div class="card px-4 pb-4 border-top-0">
            <div class="row">
                <div class="col-12 col-md-6 col-lg-7">
                    <h2 class="h5 mt-4">Explore specific collections under PhiloLogic:</h2>
                    <ul class="list-group collections-list">
                        <li class="list-group-item" v-for="(db, key) in philoDbs" :key="key">
                            <a :href="db.url" target="_blank" rel="noopener">{{ db.name }}</a>
                            :
                            <span v-html="sanitize(db.description)"></span>
                        </li>
                    </ul>
                </div>
                <div class="col-12 col-md-6 col-lg-5">
                    <h2 class="h5 mt-4">What is the Intertextual Hub?</h2>
                    <p class="text-justify">
                        The Intertextual Hub is an experimental digital humanities reading environment that aims to
                        situate specific documents in their broader context of intertextual relations, whether in the
                        form of direct or indirect borrowings, shared topics with other texts or parts of texts, or
                        other kinds of lexical similarity. Intuitively, we believe that the conceptual relationships
                        discovered by text mining algorithms among texts in large, heterogeneous collections can
                        fruitfully inform and guide traditional close-reading approaches. More fundamentally, our
                        contention is that scholarly reading in the digital age—and the true usefulness of
                        computational analysis of texts—should be foregrounded on the discovery and navigation of
                        intertextual relationships. The model we have developed here allows users to navigate between
                        individual and larger groups of texts that are related through shared themes, ideas, and
                        passages. What the Intertextual Hub offers, then, along with the scalable reading tools, is an
                        approach to federating collections that can bypass the various competing problems of quality
                        (OCR vs. curated) and access (pay vs. public) inherent in digital collections today, and still
                        yield meaningful results.
                    </p>
                    <p class="h6">
                        <a href="/intertextual_hub_screencast.mp4">See screencast describing feature set</a
                        >{{ " " }}<span class="screencast-note">(video, 7 minutes, no captions)</span>
                    </p>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import DOMPurify from "dompurify";
import { philoDbs } from "@/config.js";

function sanitize(html) {
    return DOMPurify.sanitize(html, { ALLOWED_TAGS: ["i", "em", "b", "strong"], ALLOWED_ATTR: [] });
}
</script>
