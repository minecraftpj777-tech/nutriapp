# Publicar NutriApp gratis

Con estos pasos tienes el panel, la API y la app del cliente funcionando en internet sin pagar nada.
Tus clientes no necesitan instalar nada de ninguna tienda: la app del cliente es una web que se añade a la pantalla de inicio del móvil (iPhone y Android) y se abre como una app normal.

| Pieza | Servicio gratuito |
| --- | --- |
| Servidor | Oracle Cloud "Always Free" (máquina virtual gratuita; piden tarjeta solo para verificar) |
| Dirección web con HTTPS | DuckDNS (subdominio gratuito) + Caddy (certificado gratuito de Let's Encrypt) |
| App del cliente (iPhone y Android) | Web instalable en `https://tu-subdominio.duckdns.org/app`, sin tiendas de apps |
| APK de Android (opcional) | Plan gratuito de Expo, solo si quieres recordatorios con notificaciones |

## 1. Crear el servidor (Oracle Cloud)

1. Regístrate en Oracle Cloud y elige una región de Europa (por ejemplo Madrid o Fráncfort).
2. Crea una instancia de cómputo con imagen **Ubuntu** y una forma marcada como *Always Free*
   (Ampere A1 o VM.Standard.E2.1.Micro). Si no hay capacidad, prueba más tarde o con la otra forma.
3. En la red virtual de la instancia, añade reglas de entrada para los puertos **80** y **443** (TCP).
4. Conéctate por SSH y abre también esos puertos en el cortafuegos de Ubuntu:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

5. Instala Docker:

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER && newgrp docker
```

## 2. Dirección gratuita (DuckDNS)

1. Entra en duckdns.org, crea un subdominio (por ejemplo `tunutri`) y pon la IP pública de tu servidor.
2. Tu dirección será `tunutri.duckdns.org`.

## 3. Instalar NutriApp

```bash
git clone https://github.com/minecraftpj777-tech/nutriapp && cd nutriapp
cat > .env <<'FIN'
DOMAIN=tunutri.duckdns.org
SESSION_SECRET=pon-aqui-una-cadena-aleatoria-de-al-menos-32-caracteres
FIN
docker compose up -d --build
```

(Para generar el secreto: `openssl rand -base64 48`.)

En unos minutos tendrás:

- Panel del nutricionista: `https://tunutri.duckdns.org`
- App del cliente en el navegador: `https://tunutri.duckdns.org/app`

Para actualizar a una versión nueva: `git pull && docker compose up -d --build`.

## 4. App para tus clientes

No hace falta App Store ni Google Play. En la ficha de cada paciente pulsa **Copiar mensaje para el cliente** y envíaselo
(por WhatsApp o email): lleva el enlace y su código.

- **iPhone:** abre `https://tunutri.duckdns.org/app` en Safari, *Compartir > Añadir a pantalla de inicio*.
- **Android:** abre el enlace en Chrome y pulsa **Instalar NutriApp** (o menú ⋮ > *Instalar aplicación*).

Queda un icono de NutriApp en el móvil que abre la app a pantalla completa. La propia app explica estos pasos al cliente.
Funciona todo: plan, cambios de alimentos, lista de la compra, diario, peso, analíticas, chat y citas con videollamada.
Lo único que no tiene la versión web son los recordatorios de comidas con notificaciones.

**APK de Android (opcional, solo si quieres esos recordatorios):** genera el APK una vez (necesitas una cuenta gratuita de Expo):

```bash
cd apps/mobile
# Cambia "https://tunutri.duckdns.org" en eas.json (perfil "apk") por tu dirección
npx eas-cli@latest build --platform android --profile apk
```

Al terminar te da un enlace de descarga del APK. Pásaselo a tus clientes; al instalarlo, Android les pedirá permitir
"instalar apps de origen desconocido".

## Copias de seguridad

Todos los datos están en un único archivo dentro del volumen de Docker. Haz una copia cada cierto tiempo:

```bash
docker compose exec web node -e "require('better-sqlite3')('/data/nutriapp.db').backup('/data/copia.db')"
docker compose cp web:/data/copia.db ./copia-$(date +%F).db
```
