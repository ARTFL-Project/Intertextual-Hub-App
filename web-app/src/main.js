import "bootstrap";
import { createApp } from "vue";
import App from "./App.vue";
import { fetchModelData } from "./api.js";
import { router } from "./router.js";
import "bootstrap-icons/font/bootstrap-icons.min.css";
import "./assets/styles/app.scss";

fetchModelData()
    .then((modelData) => {
        const app = createApp(App);
        app.provide("modelData", modelData);
        app.use(router);
        app.mount("#app");
    })
    .catch(() => {
        document.getElementById("app").innerHTML =
            '<p class="m-4" role="alert">The Intertextual Hub could not load its topic model. Please try again later.</p>';
    });
