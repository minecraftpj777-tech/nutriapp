# NutriApp

Aplicación para nutricionistas y sus clientes, en español.

- **Panel web** (`apps/web`, Next.js) para el nutricionista.
- **App del cliente** (`apps/mobile`, Expo / React Native): se publica como **web instalable** en `/app` del mismo servidor (iPhone y Android, sin tiendas) y, si se quiere, también como app nativa.
- **Cálculos compartidos** (`packages/core`): fórmulas nutricionales, generador de menús, equivalencias y facturación, con pruebas.

La guía de uso para el día a día está en [GUIA.md](GUIA.md).

## Funciones

**Panel del nutricionista**
- Pacientes con historia clínica, alergias, medicación y objetivo; archivo de pacientes.
- Mediciones (peso, % grasa, masa muscular, cintura, cadera) con gráficas, IMC e índice cintura-cadera.
- Gasto energético en reposo y total (Mifflin-St Jeor y Harris-Benedict revisada) con nivel de actividad.
- Analíticas (glucosa, HbA1c, colesterol, triglicéridos, hierro, ferritina, vitaminas, TSH…) con gráficas y aviso fuera de rango.
- Base de alimentos con buscador, alimentos propios e importación CSV (por ejemplo, la tabla BEDCA).
- Planes de comida por comidas con macros por comida y por día, cantidades editables, lista de la compra e impresión a PDF.
- Generador automático de menús según calorías, con opciones vegetariano, vegano, sin lactosa, sin gluten, sin frutos secos, sin marisco, sin huevo y sin pescado.
- Agenda de citas presenciales y online, con enlace de videollamada automático (Jitsi Meet) o el tuyo propio.
- Cobros, bonos de sesiones (con saldo restante), facturas numeradas por año con IVA e impresión, y resumen anual.
- Notas de consulta, chat con cada cliente, cuestionario inicial y registros que el cliente hace desde la app.

**App del cliente**
- Alta con el código de invitación de su nutricionista, cuestionario inicial y consentimiento RGPD.
- Plan del día con macros por comida y alimentos equivalentes para cambiar ("Cambiar por…").
- Lista de la compra para 3, 7 o 14 días con casillas para marcar.
- Diario de agua, comidas y hábitos; registro de peso con evolución; sus analíticas.
- Chat con el nutricionista, próximas citas con botón de videollamada y recordatorios diarios de comidas.
- Web instalable (PWA) en `/app`: se añade a la pantalla de inicio, abre a pantalla completa, guarda la app para abrir rápido y explica al cliente cómo instalarla. El panel tiene un botón para copiar el mensaje con el enlace y el código.

## Arrancar en local

Requisitos: Node.js 22 o superior.

```bash
npm install
npm run db:seed -w web      # opcional: datos de demostración
npm run dev:web             # http://localhost:3000
```

Para servir también la app del cliente en `http://localhost:3000/app`, ejecuta antes `npm run build:client-web`.

Cuentas de demostración (tras `db:seed`): nutricionista `demo@nutriapp.es` / `demo1234`,
cliente `cliente@nutriapp.es` / `demo1234`.

App móvil en tu teléfono:

```bash
cd apps/mobile
EXPO_PUBLIC_API_URL=http://TU_IP_LOCAL:3000 npx expo start
```

Instala **Expo Go** en el móvil, conéctalo a la misma wifi que el ordenador y escanea el código QR.
`TU_IP_LOCAL` es la IP del ordenador en la red (por ejemplo `192.168.1.20`).

## Publicar en internet

**Gratis:** sigue [PUBLICAR-GRATIS.md](PUBLICAR-GRATIS.md) (Oracle Cloud Always Free + DuckDNS + APK de Android + versión web para iPhone).

### Panel web y API (servidor con Docker)

En un servidor con Docker (por ejemplo un VPS en la UE de 5 €/mes) y un dominio apuntando a su IP:

```bash
git clone https://github.com/minecraftpj777-tech/nutriapp && cd nutriapp
cat > .env <<'FIN'
DOMAIN=app.tudominio.es
SESSION_SECRET=pon-aqui-una-cadena-aleatoria-de-al-menos-32-caracteres
FIN
docker compose up -d --build
```

Caddy obtiene el certificado HTTPS automáticamente. Los datos se guardan en el volumen `nutriapp-data`
(un único archivo SQLite): haz copia de seguridad con

```bash
docker compose exec web node -e "require('better-sqlite3')('/data/nutriapp.db').backup('/data/copia.db')"
docker compose cp web:/data/copia.db ./copia-$(date +%F).db
```

### App nativa (opcional: App Store y Google Play)

No es necesaria: la web instalable en `/app` hace lo mismo salvo los recordatorios con notificaciones.

1. Cambia `EXPO_PUBLIC_API_URL` en `apps/mobile/eas.json` por tu dominio.
2. Crea una cuenta de Expo y las de desarrollador de Apple (99 $/año) y Google Play (25 $ una vez).
3. Desde `apps/mobile`: `npx eas-cli@latest build --platform all --profile production` y después
   `npx eas-cli@latest submit --platform all`.

## Demostración sin servidor

`npm run build:demo` (con el panel ya compilado) crea `apps/mobile/dist-demo/index.html`: la app del cliente en un solo archivo y sin servidor, para enseñarla con un enlace. Empieza vacía: quien la prueba rellena sus datos y la app calcula sus calorías y le prepara el plan.

## Pruebas

```bash
npm test          # pruebas unitarias de los cálculos (20 pruebas)
npm run typecheck # comprobación de tipos de web, móvil y cálculos
npm run e2e       # pruebas de extremo a extremo del panel y de la app móvil (necesita Google Chrome)
```

## Notas

- La base de alimentos inicial (64 alimentos comunes) tiene valores **orientativos**. Para uso clínico, importa la
  tabla BEDCA desde *Alimentos > Importar CSV*.
- Los rangos de referencia de las analíticas son orientativos para adultos; cada laboratorio da los suyos.
- Las facturas usan el IVA y la nota que configures en *Ajustes*. Confirma con tu gestoría lo que te aplica.
- Jitsi Meet puede pedir que quien abre la sala inicie sesión (Google o GitHub). Si prefieres Zoom o Google Meet,
  pega tu enlace al crear la cita.
- Base de datos: SQLite en un único servidor. Para varios servidores, se puede migrar a PostgreSQL cambiando el
  dialecto de Drizzle.
