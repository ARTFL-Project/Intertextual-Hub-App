import appConfig from "@config/appConfig.json";

export { appConfig };

export const model = window.location.pathname.split("/")[2] || "";

export const routerBase = `/topologic/${model}`;

export function philoUrl(db) {
    return appConfig.philoDBs[db]?.url;
}
