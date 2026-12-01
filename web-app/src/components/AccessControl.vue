<template>
    <div class="container-fluid">
        <div id="access-control-container" class="mt-4">
            <section class="card text-center mt-4 shadow" aria-labelledby="access-title">
                <div class="card-body">
                    <h2 class="card-title h3" id="access-title">Access Restricted by our data use agreement</h2>
                    <p class="card-subtitle h6 mb-2 text-body-secondary">
                        If you wish to gain access to this resource, please get in touch by email at
                        <a href="mailto:artfl@artfl.uchicago.edu">artfl@artfl.uchicago.edu</a>
                    </p>
                    <form id="password-access" class="mt-4 p-4 text-start" @submit.prevent="submit" @reset.prevent="reset">
                        <h3 v-if="!accessDenied" class="h5 mt-2 mb-3">If you have a username and password, please enter them here:</h3>
                        <div role="alert">
                            <p class="h5 text-danger" v-if="accessDenied">Your username or password don't match. Please try again.</p>
                        </div>
                        <div class="row mb-3">
                            <div class="col-12 col-sm-6 col-md-5 col-lg-4">
                                <div class="input-group">
                                    <label class="input-group-text" for="access-username">Username</label>
                                    <input id="access-username" class="form-control" type="text" autocomplete="username" v-model="username" />
                                </div>
                            </div>
                        </div>
                        <div class="row mb-3">
                            <div class="col-12 col-sm-6 col-md-5 col-lg-4">
                                <div class="input-group">
                                    <label class="input-group-text" for="access-password">Password</label>
                                    <input
                                        id="access-password"
                                        class="form-control"
                                        type="password"
                                        autocomplete="current-password"
                                        v-model="password"
                                    />
                                </div>
                            </div>
                        </div>
                        <div class="btn-group">
                            <button type="submit" class="btn btn-secondary">Submit</button>
                            <button type="reset" class="btn btn-outline-secondary">Reset</button>
                        </div>
                    </form>
                </div>
            </section>
        </div>
    </div>
</template>

<script setup>
import { ref } from "vue";
import { hubApi, http } from "@/api.js";

const username = ref("");
const password = ref("");
const accessDenied = ref(false);

function submit() {
    http.post(hubApi("login"), { username: username.value, password: password.value }).then((response) => {
        if (response.data) window.location.reload();
        else accessDenied.value = true;
    });
}

function reset() {
    username.value = "";
    password.value = "";
}
</script>
