# Publicar NutriApp gratis

Con estos pasos tienes el panel, la API y la app del cliente funcionando en internet sin pagar nada.
Lo único que no tiene opción gratuita es la App Store de Apple; los clientes con iPhone usan la versión web.

| Pieza | Servicio gratuito |
| --- | --- |
| Servidor | Oracle Cloud "Always Free" (máquina virtual gratuita; piden tarjeta solo para verificar) |
| Dirección web con HTTPS | DuckDNS (subdominio gratuito) + Caddy (certificado gratuito de Let's Encrypt) |
| App para iPhone | Versión web en `https://tu-subdominio.duckdns.org/app`, se añade a la pantalla de inicio |
| App para Android | Archivo APK generado con el plan gratuito de Expo, se instala sin Google Play |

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

**iPhone:** que abran `https://tunutri.duckdns.org/app` en Safari, pulsen *Compartir > Añadir a pantalla de inicio*.
Funciona todo menos los recordatorios de comidas, que necesitan la app instalada.

**Android:** genera el APK una vez (necesitas una cuenta gratuita de Expo):

```bash
cd apps/mobile
# Cambia "https://tunutri.duckdns.org" en eas.json (perfil "apk") por tu dirección
npx eas-cli@latest build --platform android --profile apk
```

Al terminar te da un enlace de descarga del APK. Pásaselo a tus clientes; al instalarlo, Android les pedirá permitir
"instalar apps de origen desconocido". Los Android también pueden usar la versión web.

## Copias de seguridad

Todos los datos están en un único archivo dentro del volumen de Docker. Haz una copia cada cierto tiempo:

```bash
docker compose exec web node -e "require('better-sqlite3')('/data/nutriapp.db').backup('/data/copia.db')"
docker compose cp web:/data/copia.db ./copia-$(date +%F).db
```
