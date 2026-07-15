# Fuentes

- **DM Sans** y **Arimo**: Google Fonts, licencia OFL. Estos archivos sí están en el repo.
- **Neue Machina** (`NeueMachina-Light.otf`, `NeueMachina-Regular.otf`, `NeueMachina-Ultrabold.otf`): licencia "free for personal use", **no incluida en el repo** (ver `.gitignore`). Para desarrollo local, conseguí los archivos por tu cuenta y colocalos en esta carpeta con esos mismos nombres — la app los referencia vía `@font-face` en `src/app/globals.css`. Sin ellos, el navegador usa el fallback (`"Arial Black", sans-serif`) para los títulos en `font-display`.
