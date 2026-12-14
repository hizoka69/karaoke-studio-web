<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-black.svg">
  <img src="assets/logo.svg" width="96" alt="Karaoke Studio logo">
</picture>

# Karaoke Studio — Sitio Web Oficial

**Landing page y centro de descargas de [Karaoke Studio](https://github.com/hizoka69/karaoke-studio).**

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?logo=javascript&logoColor=black)
![Deploy](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)

</div>

---

> [!NOTE]
> Este repositorio contiene únicamente la **página web estática**. El código fuente de la aplicación de escritorio, el motor de IA y los instaladores `.exe` viven en **[hizoka69/karaoke-studio](https://github.com/hizoka69/karaoke-studio)**.

## Qué incluye

| | |
|---|---|
| **Cero dependencias** | HTML, CSS y JavaScript puro, sin paso de build ni frameworks pesados. |
| **Descargas en tiempo real** | Consulta la API pública de GitHub Releases (`hizoka69/karaoke-studio`) para mostrar automáticamente la última versión, peso exacto en MB, contador de descargas, notas y enlace directo al `.exe`. |
| **Demo interactiva** | Vista previa del reproductor a 60 FPS (Original/Karaoke + slider de Voz Guía) y del asistente de configuración de 4 pasos. |
| **Rutas limpias** | `/` (landing principal), `/downloads` (historial de lanzamientos) y `/downloads/latest.exe` (redirección al último Release vía [vercel.json](vercel.json)). |

## Estructura

```text
karaoke-studio-web/
├── index.html          Landing page principal
├── downloads/
│   └── index.html      Archivo histórico de versiones
├── styles.css          Estilos responsivos e interfaz oscura
├── app.js              Integración con GitHub Releases API y demo interactiva
├── assets/
│   ├── logo.svg        Logo HZZ blanco
│   ├── logo-black.svg  Logo HZZ negro
│   └── demo-cover.jpg  Portada del reproductor demo
├── vercel.json         Clean URLs y redirecciones en Vercel
└── _redirects          Redirecciones compatibles con Cloudflare Pages / Netlify
```

## Despliegue

Conecta este repositorio en **Vercel** (o Cloudflare Pages / GitHub Pages) con:

- **Framework Preset:** `Other`
- **Build Command:** *(vacío)*
- **Output Directory:** `.`

Cada vez que publiques un nuevo tag `v*` en `hizoka69/karaoke-studio`, la web actualizará el botón de descarga y el historial automáticamente sin necesidad de redesplegar.
