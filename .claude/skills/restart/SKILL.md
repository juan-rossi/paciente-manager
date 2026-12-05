---
name: restart
description: Reinicia el entorno LOCAL de Semio360 completo y en orden seguro — frena `next dev`, reinicia la base Prisma Dev `paciente-manager` y vuelve a levantar `next dev` — y verifica que el login funcione de punta a punta. Usar cuando el usuario pide "restart", "reiniciá el servidor local", "reiniciá next", "levantá el server de nuevo", "se cayó el local", o cuando el local da "Server has closed the connection" / JWTSessionError / login que rebota.
---

# Reiniciar el servidor local

El local son **dos procesos**: `next dev` (puerto 3000) y la base, un
servidor **Prisma Dev** con nombre `paciente-manager` (PGlite, NO el
`docker-compose.yml`). Tienen una trampa: cuando a `next dev` se lo mata de
golpe (Ctrl+C, `taskkill /F`), corta sus conexiones y la base queda
**medio muerta** (`npx prisma dev ls` puede seguir diciendo `running` pero
las queries fallan con "Server has closed the connection" y el login rebota a
/login sin error). Por eso reiniciar next **siempre** implica reiniciar
también la base, en este orden:

1. Frenar `next dev`.
2. Frenar y volver a arrancar la base.
3. Verificar que la base responda.
4. Levantar `next dev`.
5. Verificar el login de punta a punta.

No preguntes nada: es una operación local y reversible. Nunca toques QA ni
prod. Nunca borres datos de la base (es un dump anonimizado de prod, no se
puede regenerar).

## 1. Frenar `next dev`

Buscá el proceso de next de **este** proyecto por línea de comandos (no por
puerto: otro proyecto del usuario, LoteoAguila, ocupa el 3000 de IPv4 y no
hay que matarlo):

```powershell
Get-CimInstance Win32_Process |
  Where-Object { $_.CommandLine -match 'next' -and $_.CommandLine -match 'paciente-manager' } |
  Select-Object ProcessId, ParentProcessId, CommandLine
```

Si hay un `next dev` corriendo como tarea en segundo plano de esta misma
sesión de Claude, frenalo con `TaskStop`. Si no, matá el árbol con
`taskkill /PID <pid> /T /F` (el padre `npm run dev`/`node ... next dev`).
Excluí siempre procesos de `prisma dev` (su línea de comandos tiene
`@prisma/dev` o `daemon.cjs`) — esos se frenan en el paso 2.

Si no había ningún next corriendo, seguí igual (el usuario puede querer
solo levantarlo).

## 2. Reiniciar la base Prisma Dev

> **NUNCA uses `npx prisma dev start`.** Se auto-actualiza a `@prisma/dev`
> 0.27 (PGlite 0.6 = Postgres 19), que no migra los datos PG17: renombra la
> carpeta de datos a `.pglite.pg17[-<hash>].bak` y arranca una base **vacía**.
> Ya pasó el 2026-12-04 y el 2026-12-05. La base se arranca con el daemon
> 0.25.2 directo (abajo).

**Frenar** (este sí se puede con npx; solo frena, no toca los datos):

```bash
npx prisma dev stop paciente-manager
```

Si el daemon corre como tarea en segundo plano de esta sesión, el `stop`
igual es la forma correcta (no `TaskStop` ni `taskkill /F`: forzarlo obliga
a una recuperación del WAL al próximo arranque).

**Antes de arrancar, chequeá la carpeta de datos**
`%LOCALAPPDATA%\prisma-dev-nodejs\Data\paciente-manager\`:

- `.pglite` tiene que pesar ~190 MB+ (`du -sh .pglite`). Si pesa ~40 MB y hay
  un `.pglite.pg17-<hash>.bak` más nuevo y pesado, alguien corrió el `start`
  de 0.27: renombrá `.pglite` → `.pglite.pg19.empty-<fecha>` y el `.bak` →
  `.pglite`. Solo renombres, nunca borres nada.
- `server.json` tiene que tener `"port"` y `"databasePort": 51225` (el puerto
  de `.env`). Si le falta `port`, el daemon 0.25 lo ignora y arranca en otro
  puerto (p. ej. 51214): dejalo arrancar una vez, frenalo, y en el
  `server.json` que reescribió cambiá `databasePort` y las URLs a 51225
  (backup del archivo antes).

**Arrancar** con el daemon 0.25.2, en segundo plano (`run_in_background`),
redirigiendo su log (es enorme) a un archivo del scratchpad:

```bash
node "C:/Users/JP/AppData/Local/Temp/@prisma/cli-dev@latest-1796094000000/node_modules/@prisma/dev/dist/daemon.cjs" paciente-manager > "<scratchpad>/daemon.log" 2>&1
```

Si esa ruta ya no existe (limpiaron `%TEMP%`), buscá con Glob otro
`@prisma/dev/package.json` con `"version": "0.25.x"`; el fallback es
`node_modules/@prisma/dev` del propio repo (0.24.x, también PGlite 0.4).
Nunca uno 0.27+.

Problemas conocidos:

1. **`ELOCKED` sobre `durable-streams\paciente-manager\server.lock`**: lock
   huérfano del arranque/stop anterior. Pasa casi siempre justo después de
   un `stop`; esperá 15–60 s y relanzalo (puede hacer falta 2 veces).
2. **No escucha en 51225**: mirá `netstat -ano | grep LISTEN | grep 512`. Si
   otro proceso ocupa los puertos (ya pasó con el Pylance de VS Code),
   avisale al usuario qué proceso es; no lo mates sin preguntar. Si escucha
   en otro puerto, es el `server.json` sin `port` (ver arriba).

## 3. Verificar que la base responda

`ls` diciendo `running` no alcanza. Hacé una query real:

```bash
npx prisma migrate status
```

Tiene que terminar en "Database schema is up to date!" (o listar migraciones
pendientes: eso también prueba que responde; avisale al usuario si hay
pendientes, pero no las apliques sin que lo pida). Si da error de conexión,
volvé al paso 2.

Si aparecen **todas** las migraciones pendientes (100+), la base está vacía:
arrancó una PG19 nueva. **Nunca** corras `migrate dev/deploy` sobre eso;
frená y recuperá la carpeta de datos como dice el paso 2.

## 4. Levantar `next dev`

Desde la raíz del repo (`d:\Dev projects\paciente-manager`), con
`run_in_background: true` para que siga vivo entre turnos:

```bash
npm run dev
```

Esperá a que el log diga `Ready` (usá `Monitor` sobre la salida de la tarea,
no `sleep`). Si falla porque el puerto está ocupado, revisá con el paso 1 que
no haya quedado otro next de este proyecto colgado.

## 5. Verificar el login de punta a punta

Contra `http://[::1]:3000` (IPv6: en IPv4 el 3000 lo puede tener
LoteoAguila), con las credenciales `SEED_USER_EMAIL` / `SEED_USER_PASSWORD`
de `.env` (leelas del archivo; no las muestres en el chat):

1. `GET /api/auth/csrf` guardando cookies → `csrfToken`.
2. `POST /api/auth/callback/credentials` (form: `csrfToken`, `email`,
   `password`) con las mismas cookies. Tiene que ir urlencoded
   (`curl --data-urlencode`), no multipart (`--form-string` da
   `MissingCSRF`).
3. `GET /api/auth/session` → tiene que devolver un `user`.

Si la sesión vuelve vacía y el log de next muestra `JWTSessionError` o
"Server has closed the connection", la base quedó mal: volvé al paso 1
(sí, de nuevo todo en orden).

## 6. Cierre

Contale al usuario en una o dos líneas: que el local está arriba en
http://localhost:3000, si hubo que reintentar algo con la base, y que
`next dev` ahora corre como tarea en segundo plano de esta sesión de Claude
(se frena si se cierra la sesión; si prefiere tenerlo en su propia terminal,
que corra `npm run dev` ahí).
