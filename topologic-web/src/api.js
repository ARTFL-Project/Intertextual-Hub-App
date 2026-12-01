import axios from "axios";
import { appConfig, model } from "./config.js";

export const http = axios.create();

export function topologicApi(path) {
    return `${appConfig.topologic.api}/${path}`;
}

export function fetchModelData() {
    return http.get(topologicApi(`get_config/${model}`), { params: { full_config: "True" } }).then((r) => r.data);
}
