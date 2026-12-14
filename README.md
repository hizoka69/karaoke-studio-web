# 🎤 Karaoke Studio — Sitio Web Oficial

Landing page y centro de descargas oficial de **Karaoke Studio by Hizoka**.

## ✨ Características
- **Cero dependencias / cero build**: HTML, CSS y JavaScript puro, carga instantánea.
- **Descargas siempre actualizadas**: consulta la API de GitHub Releases (`hizoka69/karaoke-studio`) en tiempo real para mostrar la última versión, peso del instalador, notas de lanzamiento y enlace directo al `.exe`.
- **Rutas limpias con slash**:
  - `/` → Landing principal ([index.html](index.html))
  - `/downloads` → Historial completo de versiones ([downloads/index.html](downloads/index.html))
  - `/downloads/latest.exe` → Redirección directa configurada en [vercel.json](vercel.json) y [_redirects](_redirects).

## 🚀 Cómo publicar gratis
1. Crea un repo en GitHub llamado `karaoke-studio-web` y sube esta carpeta.
2. Elige tu hosting gratis:
   - **GitHub Pages**: *Settings → Pages → Deploy from branch (`main`, `/root`)*.
   - **Vercel / Cloudflare Pages**: conecta el repo `karaoke-studio-web` (sin comando de build, directorio raíz `.`) y opcionalmente conecta tu dominio propio (ej. `hizoka.cl`).
