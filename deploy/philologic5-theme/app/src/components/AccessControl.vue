<template>
    <div class="container-fluid mt-4">
        <div id="access-control-container" class="mt-4">
            <section class="card mt-4 shadow" aria-labelledby="access-title">
                <div class="card-body">
                    <h1 class="card-title text-center h3" id="access-title">Access Restricted by our data use agreement</h1>
                    <p class="card-subtitle h6 mb-2 text-body-secondary text-center">
                        If you wish to gain access to this resource, please get in touch by email at
                        <a href="mailto:artfl@artfl.uchicago.edu">artfl@artfl.uchicago.edu</a>
                    </p>
                    <form @submit.prevent="submit" @reset="reset" id="password-access" class="mt-4 p-2">
                        <h2 v-if="!incorrectLogin" class="h5 mt-2 mb-3">
                            If you have a username and password, please enter them here:
                        </h2>
                        <div role="alert">
                            <p class="h5 text-danger pb-3" v-if="incorrectLogin" id="login-error">
                                Your username or password don't match. Please try again.
                            </p>
                        </div>
                        <div class="row mb-3">
                            <div class="col-12 col-sm-6 col-md-5 col-lg-4">
                                <div class="input-group">
                                    <label class="input-group-text" for="username-input">Username</label>
                                    <input
                                        type="text"
                                        class="form-control"
                                        id="username-input"
                                        name="username"
                                        autocomplete="username"
                                        style="max-width: 300px"
                                        :aria-invalid="incorrectLogin ? 'true' : null"
                                        :aria-describedby="incorrectLogin ? 'login-error' : null"
                                        v-model="accessInput.username"
                                    />
                                </div>
                            </div>
                        </div>
                        <div class="row mb-3">
                            <div class="col-12 col-sm-6 col-md-5 col-lg-4">
                                <div class="input-group">
                                    <label class="input-group-text" for="password-input">Password</label>
                                    <input
                                        type="password"
                                        class="form-control"
                                        id="password-input"
                                        name="password"
                                        autocomplete="current-password"
                                        style="max-width: 300px"
                                        :aria-invalid="incorrectLogin ? 'true' : null"
                                        :aria-describedby="incorrectLogin ? 'login-error' : null"
                                        v-model="accessInput.password"
                                    />
                                </div>
                            </div>
                        </div>
                        <div class="row">
                            <div class="col-12">
                                <div class="btn-group" role="group" aria-label="Login form actions">
                                    <button type="submit" class="btn btn-outline-secondary">Submit</button>
                                    <button type="button" class="btn btn-danger" @click="reset">Reset</button>
                                </div>
                            </div>
                        </div>
                    </form>
                </div>
            </section>
        </div>
    </div>
</template>
<script setup>
import { inject, reactive, ref } from "vue";

defineProps(["clientIp", "domainName"]);

const $http = inject("$http");
const $dbUrl = inject("$dbUrl");

const incorrectLogin = ref(false);
const accessInput = reactive({ username: "", password: "" });

function submit() {
    $http.post(`${$dbUrl}/scripts/access_request.py`, {
        username: accessInput.username,
        password: accessInput.password,
    }).then((response) => {
        if (response.data.access) {
            location.reload();
        } else {
            incorrectLogin.value = true;
        }
    });
}

function reset() {
    accessInput.username = "";
    accessInput.password = "";
    incorrectLogin.value = false;
}
</script>
