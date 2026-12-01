# intertextual-hub web app

Vue 3, built by Vite. The image builds it in the Dockerfile's `bundle` stage (`npm ci`, `npm test`, `npm run build`);
nothing here is needed to deploy.

```
npm ci
npm run dev       # a dev server; /intertextual-hub-api, /topologic-api and /philologic go to HUB_ORIGIN
npm test          # vitest
npm run build     # dist/, in the layout api/main.py mounts: dist/intertextual-hub/{css,js,img}
```

`HUB_ORIGIN` defaults to production, read-only use only. `config/appConfig.json` holds same-origin paths, so the bundle
calls whichever host serves it.

The theme is PhiloLogic 5's, `src/assets/styles/pl5/theme.module.scss`, a byte-for-byte copy of the pinned release's
`app/src/assets/styles/theme.module.scss`; the build compares the two and stops if they differ. The Hub's own rules are
in `src/assets/styles/hub.scss`, written in the theme's variables.
