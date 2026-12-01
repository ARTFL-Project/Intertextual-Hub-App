import appConfig from "@config/appConfig.json";

export { appConfig };

export const philoDbs = appConfig.philoDBs;

export const objectLevels = Object.fromEntries(
    Object.entries(philoDbs).map(([db, config]) => [db, config.object_type])
);

export function dbLang(db) {
    return philoDbs[db]?.lang || "fr";
}
