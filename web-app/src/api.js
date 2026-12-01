import axios from "axios";
import { appConfig } from "./config.js";

export const http = axios.create();

export const model = appConfig.topologic.dbname;

export function hubApi(path) {
    return `${appConfig.apiServer}/intertextual-hub-api/${path}`;
}

export function topologicApi(path) {
    return `${appConfig.topologic.api}/${path}`;
}

export function philoUrl(db) {
    return appConfig.philoDBs[db].url;
}

export function fetchModelData() {
    return http.get(topologicApi(`get_config/${model}`), { params: { full_config: "True" } }).then((r) => r.data);
}
