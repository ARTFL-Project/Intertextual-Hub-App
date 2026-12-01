<template>
    <header>
        <a href="#main-content" class="visually-hidden-focusable skip-link" @click.prevent="skipToMain">
            Skip to main content
        </a>
        <nav class="navbar navbar-expand-lg shadow px-1" aria-label="Main navigation">
            <div class="header-main">
                <button
                    class="navbar-toggler"
                    type="button"
                    data-bs-toggle="collapse"
                    data-bs-target="#hub-nav-links"
                    aria-controls="hub-nav-links"
                    aria-expanded="false"
                    aria-label="Toggle navigation"
                >
                    <span class="navbar-toggler-icon"></span>
                </button>
                <div class="collapse navbar-collapse top-links" id="hub-nav-links">
                    <ul class="navbar-nav">
                        <li class="nav-item" v-for="link in leftLinks" :key="link.href">
                            <a class="nav-link" :href="link.href">{{ link.text }}</a>
                        </li>
                        <li class="nav-item d-lg-none">
                            <a class="nav-link" :href="feedback" target="_blank" rel="noopener">User feedback</a>
                        </li>
                    </ul>
                </div>
                <router-link class="navbar-brand" to="/" @click="$emit('home')">Intertextual Hub</router-link>
                <ul class="navbar-nav top-links right-links d-none d-lg-flex">
                    <li class="nav-item">
                        <a class="nav-link feedback" :href="feedback" target="_blank" rel="noopener">User feedback</a>
                    </li>
                </ul>
            </div>
        </nav>
    </header>
</template>

<script setup>
defineEmits(["home"]);

const leftLinks = [
    { href: "https://intertextual-hub.org", text: "Home" },
    { href: "https://artfl-project.uchicago.edu", text: "ARTFL Project" },
    { href: "https://textual-optics-lab.uchicago.edu", text: "Textual Optics Lab" },
    { href: "https://neh.gov", text: "NEH" },
];
const feedback = "https://forms.gle/SZUV6AzRk31fw1ky8";

function skipToMain() {
    const target = document.getElementById("main-content");
    if (!target) return;
    target.scrollIntoView();
    target.focus({ preventScroll: true });
}
</script>
