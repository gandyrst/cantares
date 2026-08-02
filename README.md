# Streamer

Reproductor de streaming web con autenticación. Reproduce vídeo desde **URLs externas** (YouTube, Vimeo, Dailymotion, HLS, DASH y archivos directos) y desde **archivos subidos localmente**, con playlist persistente y controles de reproductor completos.

## Características

- **Reproducción multi-fuente** con `react-player` (v3):
  - YouTube, Vimeo y Dailymotion
  - HLS (`.m3u8`) y DASH (`.mpd`) con streaming adaptativo
  - Archivos directos (MP4, WebM, OGG, MOV, MKV, M4V, TS)
- **Autenticación**: login con usuario/contraseña, sesión por cookie HttpOnly (`streamer_sid`), contraseñas con hash `scrypt` y salt.
- **Biblioteca**: añade fuentes por URL o sube archivos (máx. 1 GB por subida) vía multipart.
- **Playlist persistente** que se guarda en el servidor y se reproduce en orden (siguiente/anterior, autoplay al terminar).
- **Player con controles propios**: play/pausa, seek ±10s, barra de progreso con búfer, volumen, velocidad (0.25x–2x), pantalla completa, Picture-in-Picture y **atajos de teclado**.
- **Streaming eficiente**: el servidor soporta peticiones con rangos (`Range`/`206 Partial Content`) para el vídeo local.
- **Backend y frontend en un solo proceso** en producción (Express sirve el `dist/` de Vite).
- **Contenido de ejemplo** precargado al primer arranque (YouTube, HLS, DASH y MP4 de prueba).

## Stack

| Capa      | Tecnología                                                        |
| --------- | ----------------------------------------------------------------- |
| Frontend  | React 19, TypeScript, Vite 8, react-player 3.4                     |
| Backend   | Node.js, Express 5, Multer, TypeScript (`tsx` en dev)              |
| Persistencia | JSON en disco (`data/`) — sin base de datos                       |
| Herramientas | pnpm, Oxlint, concurrently                                       |

## Requisitos

- Node.js ≥ 20 (probado con Node 24)
- pnpm ≥ 9 (si usas fnm/corepack, recuerda activar pnpm en el PATH)
- Navegador moderno (Se necesita Chromium/Chrome/Brave para reproducir formatos como YouTube)

## Instalación

```bash
pnpm install
```

> Nota (pnpm 11): los builds de dependencias se permiten vía `pnpm-workspace.yaml`:
>
> ```yaml
> allowBuilds:
>   esbuild: true
> ```
>
> Sin esto, `pnpm install` puede quejarse de scripts de postinstall de `esbuild`.

## Desarrollo

Arranca frontend (Vite, puerto 5173) y backend (Express, puerto 3001) a la vez con recarga en caliente:

```bash
pnpm dev
```

O cada parte por separado:

```bash
pnpm dev:web   # solo Vite (http://localhost:5173)
pnpm dev:api   # solo API (http://localhost:3001)
```

En desarrollo, Vite hace proxy de `/api` y `/media` hacia `http://localhost:3001`.

## Producción

```bash
pnpm build     # typecheck frontend + compila server/ a dist-server/ + build de Vite a dist/
pnpm start     # sirve API + frontend en http://localhost:3001
```

El build genera dos carpetas:
- `dist/` — frontend estático (sirve Express si existe)
- `dist-server/` — backend compilado

### Variables de entorno

| Variable | Descripción            | Por defecto |
| -------- | ---------------------- | ----------- |
| `PORT`   | Puerto del servidor    | `3001`      |

## Autenticación

Al primer arranque se crea un usuario por defecto:

```
usuario:  admin
contraseña: admin
```

**Cambia la contraseña** (o crea otro usuario) con:

```bash
pnpm passwd <usuario> <nuevaContraseña>
```

- La sesión dura 7 días y se guarda en una cookie `HttpOnly`, `SameSite=Lax`, `Path=/`.
- Todas las rutas de datos (`/api/library`, `/api/playlist`, `/api/videos`, `/api/upload`, `/api/media`, `/media`) exigen sesión y devuelven `401` sin ella.
- Si la sesión caduca, el frontend detecta el `401` y te devuelve a la pantalla de login automáticamente.

## Uso

1. Inicia sesión con `admin`/`admin` (o tu usuario).
2. Desde **+ Añadir** puedes:
   - Pegar una URL externa (se detecta el tipo automáticamente: YouTube, Vimeo, Dailymotion, HLS, DASH o directo).
   - Subir un archivo de vídeo local.
3. Haz clic en una tarjeta de la **Biblioteca** para reproducirla y añadirla a la **Cola de reproducción**.
4. La cola reproduce en orden; usa los botones ◀ ▶ del header o la reproducción automática al terminar.

### Controles del player

| Acción                  | Botón / atajo         |
| ----------------------- | --------------------- |
| Play / Pausa            | Botón central o `Espacio` |
| Retroceder / avanzar 10s| Botones `-10` `+10` o `←` / `→` |
| Silenciar               | Botón de volumen o `M` |
| Velocidad               | Selector 0.25x–2x     |
| Pantalla completa       | Botón ⤢ o `F`         |
| Ventana flotante        | Botón PiP `⊞`         |
| Ocultar controles       | Automático a los 2.5s en reproducción (muévete para mostrarlos) |

## API

Todas las rutas devuelven JSON y las que mutan datos exigen cookie de sesión.

| Método | Ruta              | Descripción                                            |
| ------ | ----------------- | ------------------------------------------------------ |
| GET    | `/api/health`     | Estado del servidor (`{ ok: true }`)                   |
| POST   | `/api/auth/login` | Login. Body: `{ username, password }` → `{ username }` + cookie |
| POST   | `/api/auth/logout`| Cierra la sesión (borra la cookie)                     |
| GET    | `/api/auth/me`    | Devuelve el usuario actual o `401`                     |
| GET    | `/api/library`    | Lista la biblioteca de vídeos                          |
| POST   | `/api/videos`     | Añade por URL. Body: `{ title?, url, type?, source? }` |
| DELETE | `/api/videos/:id` | Elimina de biblioteca y playlist                       |
| GET    | `/api/playlist`   | Cola de reproducción                                   |
| PUT    | `/api/playlist`   | Guarda la cola (array de vídeos)                       |
| POST   | `/api/upload`     | Sube archivo (`multipart/form-data`, campo `file`, máx. 1 GB) |
| GET    | `/api/media`      | Lista los archivos locales                             |
| GET    | `/media/:file`    | Sirve el archivo con soporte de rangos (`Range`)       |

### Modelo de vídeo

```ts
interface Video {
  id: string
  title: string
  url: string
  type: 'youtube' | 'vimeo' | 'dailymotion' | 'hls' | 'dash' | 'file'
  source: 'url' | 'local' | 'sample'
  addedAt: string // ISO 8601
}
```

## Estructura del proyecto

```
streaming-player/
├── server/
│   ├── index.ts            # API Express + auth + subida + estáticos
│   └── set-password.ts     # CLI para usuarios (pnpm passwd)
├── src/
│   ├── api.ts              # cliente fetch (credenciales + manejo de 401)
│   ├── types.ts            # tipos compartidos (Video, VideoType)
│   ├── hooks/
│   │   ├── useAuth.tsx     # AuthProvider / useAuth
│   │   ├── useVideos.ts    # biblioteca (cargar/añadir/borrar)
│   │   └── usePlaylist.ts  # cola de reproducción persistente
│   ├── components/
│   │   ├── Login.tsx       # pantalla de login
│   │   ├── Library.tsx     # tarjetas de la biblioteca
│   │   ├── Playlist.tsx    # cola de reproducción
│   │   ├── Player.tsx      # reproductor con controles propios
│   │   └── AddSourceModal.tsx # añadir por URL o subida
│   ├── utils/
│   │   ├── videoType.ts    # detección de tipo por URL
│   │   └── time.ts         # formato mm:ss / h:mm:ss
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── data/                   # persistencia (generada, no versionar)
│   ├── library.json
│   ├── playlist.json
│   └── users.json
├── media/                  # archivos subidos (generada, no versionar)
├── dist/                   # build del frontend
├── dist-server/            # build del backend
├── vite.config.ts          # proxy /api y /media → :3001
└── pnpm-workspace.yaml     # allowBuilds: esbuild
```

## Scripts

| Script                 | Descripción                                          |
| ---------------------- | ---------------------------------------------------- |
| `pnpm dev`             | Frontend + backend con recarga en caliente           |
| `pnpm dev:web`         | Solo Vite                                            |
| `pnpm dev:api`         | Solo API (`tsx watch`)                               |
| `pnpm build`           | Typecheck + build frontend y backend                 |
| `pnpm build:server`    | Solo compilar el backend                             |
| `pnpm start`           | Servir producción (necesita `pnpm build` previo)     |
| `pnpm passwd <u> <p>`  | Cambiar/crear contraseña de usuario                  |
| `pnpm lint`            | Oxlint                                               |
| `pnpm preview`         | Vista previa del build de Vite                       |

## Notas

- La persistencia es JSON plano en `data/` (ignore de git). Para "resetear" los datos, borra `data/library.json` y `data/playlist.json`; se resiembran con los vídeos de ejemplo. Para reiniciar usuarios, borra `data/users.json` (recrea `admin`/`admin`).
- Los vídeos de ejemplo requieren acceso a Internet (Google, Mux, Akamai) y CORS habilitado en esas CDNs.
- Los archivos subidos a `media/` se guardan con el nombre original saneado y se sirven con soporte de rangos.
