# Dashboard de Finanzas

Dashboard personal de finanzas (uso individual). Lee notificaciones de bancos por
Gmail, muestra el patrimonio (invertido / ahorrado) y calcula lo **restante** del mes.

- **Stack:** Next.js 15 + React 19 + TypeScript + Tailwind (App Router).
- **Sin base de datos:** los datos viven en archivos JSON locales en `/data/` (ignorado por git).
- **Moneda:** peso colombiano (COP), formato `$1.000.000`.

## Correr en local

```bash
npm install
npm run dev          # http://localhost:3000
npm run build        # build de producción
```

Al primer uso, `/data/` se crea solo con archivos vacíos.

## Conexión con Gmail (opcional)

La detección automática de gastos requiere credenciales OAuth 2.0 de Google:

1. En [Google Cloud Console](https://console.cloud.google.com/): crea un proyecto,
   habilita la **Gmail API** y crea credenciales **OAuth 2.0 (aplicación web)**.
2. Agrega como *Authorized redirect URI*:
   `http://localhost:3000/api/auth/google/callback`
3. Copia `.env.local.example` a `.env.local` y completa `GOOGLE_CLIENT_ID`,
   `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI`.
4. En la app, botón **Conectar Gmail** → autoriza → luego **Sincronizar correos**.

El scope solicitado es solo lectura (`gmail.readonly`). El token se guarda en
`data/gmail-token.json` (fuera de git). **Nunca** subas `.env.local` ni `/data/`.

## Estructura

```
src/
  app/
    page.tsx                 # dashboard (server component)
    api/                     # finanzas, categorias, auth/google, gmail/sync
  components/                # Dashboard, CalculadorMensual, Patrimonio, ResumenGastos
  lib/
    format.ts fecha.ts types.ts storage.ts resumen.ts
    google/                  # oauth, gmail, parsers/ (uno por banco)
data/                        # JSON local (gitignored): config, categorias, gastos, token
```

## Estado y pendientes

Los **parsers de correo** (`src/lib/google/parsers/`) están como *stub*: hay que
confirmar remitentes/asuntos y el formato del monto de cada banco con correos reales
antes de confiar en la detección automática. Ver `CLAUDE.md` para el detalle.
