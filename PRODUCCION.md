# Portal Delizia 2.0: preparacion de produccion

La configuracion productiva es independiente de las pruebas.

## Archivos y credenciales

Copiar `.env.production.example` a `.env.production` en el servidor y completar los campos vacios. Restringir los permisos de este archivo al administrador y al proceso de despliegue. No publicarlo ni agregarlo a Git.

Para valores con caracteres especiales como `$` o `#`, usar comillas simples en el archivo de entorno para conservar el valor literal. No pegar contrasenas en el chat. El archivo productivo privado ya esta creado como plantilla y no se usa en el despliegue local.

`BCP_BASIC_USERNAME` y `BCP_BASIC_PASSWORD` son Basic Auth. `BANK_DIFFUSION_PASSWORD`, `BCP_COMPANY_ID` y los campos `BANK_DIFFUSION_DOCUMENT_*` son la cabecera del JSON, compartida con extractos. `BCP_GENERIC_USER_ACCESS` es solo una referencia administrativa y no se envia al banco.

Colocar los tres certificados productivos en una carpeta protegida FUERA del repositorio. Configurar `BCP_CERT_HOST_DIRECTORY` con su ruta en el servidor y los tres `*_CERTIFICATE_PATH` con sus nombres dentro de `/run/bcp-certs/`. Docker los monta solo para lectura. Las contrasenas PFX se configuran por separado, nunca en React ni en logs. Confirmar con BCP la funcion de cada archivo: autenticacion PFX, firma/encriptacion PFX y BUSINESS CER; el CER publico no requiere contrasena.

Para pagos completar tambien concepto, correo y autorizadores reales en `BANK_DIFFUSION_APPROVERS_JSON`. `fundSource` se genera segun la cuenta de origen BCP LP o BCP SC; `fundDestination` se genera con los CardCode de los socios incluidos en el lote. Verificar las cuentas de origen antes de enviar. No se usan los autorizadores de prueba en produccion.

## Acceso por red

`PORTAL_BIND_IP` es la IP privada real del SERVIDOR. `PORTAL_PORT=8081` publica el frontend, no el backend. `FRONTEND_ORIGIN` debe ser la direccion HTTP completa que usaran los usuarios, incluyendo el puerto, por ejemplo `http://192.168.1.50:8081`.

Este despliegue publica HTTP interno y no requiere `fullchain.pem` ni `private.key`. Por ello las credenciales SAP y los datos mostrados por el portal no quedan cifrados entre el navegador y el servidor. Debe limitarse estrictamente a la red corporativa y no exponerse a Internet. Los certificados BCP siguen siendo obligatorios y protegen la comunicacion entre el backend y el banco, no el acceso web de los usuarios.

Autorizar el puerto TCP 8081 en el firewall SOLO para la red corporativa permitida. No publicar MySQL ni el backend, ni abrir el portal a Internet. Backend y base de datos permanecen en redes Docker; Nginx comunica `/api` internamente. La cookie de sesion se configura sin la marca `Secure` exclusivamente para este modo HTTP.

## Despliegue

Validar primero, sin imprimir el contenido expandido del entorno:

```powershell
docker compose --env-file .env.production -f compose.production.yaml config --quiet
docker compose --env-file .env.production -f compose.production.yaml up -d --build
docker compose --env-file .env.production -f compose.production.yaml ps
docker compose --env-file .env.production -f compose.production.yaml logs --tail 100 backend
```

Abrir `http://IP_O_NOMBRE_DEL_SERVIDOR:8081` desde el servidor y desde otro equipo autorizado. Probar login SAP, filtros, consulta de extractos y descarga/visualizacion de respuestas. `BCP_PAYMENTS_ENABLED=false` bloquea inicialmente las consultas/envios al banco; habilitarlo expresamente solo despues de validar credenciales y certificados.

TLS al banco inicia con TLS 1.3 y validacion de servidor activa; confirmar el protocolo negociado en productivo. La compatibilidad RSA antigua queda exclusivamente en sandbox. La reversion local de documentos esta deshabilitada en produccion. No existen reintentos automaticos para pagos ambiguos.

El proyecto Compose `defusion-bcp-production` usa volumenes de base de datos y logs separados del sandbox. No importar documentos de pruebas. Implementar copias de seguridad y probar restauracion. Las respuestas historicas dependen del material criptografico con que se guardaron; conservar protegidas las versiones anteriores de certificados antes de rotarlos. El cifrado de almacenamiento requiere una revision de seguridad independiente del protocolo criptografico heredado del banco.

## Diagnosticar login 503

Un 401 de `/api/auth/me` antes de entrar es normal. Un 503 de `/api/auth/login` requiere revisar la comunicacion del backend con SAP; no se resuelve cambiando la contrasena del portal ni desactivando CSRF.

En `/opt/defusion-bcp/app`, ejecutar:

```bash
docker compose --env-file .env.production -f compose.production.yaml logs --tail=100 backend
```

Buscar `SAP_LOGIN_CONNECTION_FAILED`, `SAP_LOGIN_HTTP_FAILED` o `SAP_LOGIN_FAILED` y su `Caused by`. Un timeout o connection refused requiere revisar ruta, firewall, puerto y Service Layer desde la red Docker. `UnknownHostException` requiere corregir DNS. `SSLHandshakeException` / PKIX requiere montar la CA SAP y configurar `SAP_TLS_TRUST_CERTIFICATE_PATH`; un nombre de certificado distinto requiere usar su DNS o configurar `SAP_TLS_EXPECTED_HOSTNAME`. Mantener la validacion TLS activa. La ruta del certificado debe existir DENTRO del backend: actualmente puede colocarse en el directorio protegido `BCP_CERT_HOST_DIRECTORY` y referenciarse como `/run/bcp-certs/nombre-ca-sap.cer`. No subir certificados ni el entorno a Git.

Para este servidor, `FRONTEND_ORIGIN=http://192.168.42.184:8081` y `PORTAL_BIND_IP=192.168.42.184`. `SAP_BASE_URL` debe apuntar al Service Layer real, nunca a localhost del contenedor. No cambiar estos valores sin verificar la configuracion instalada.

El error observado `PKIX path validation failed: signature check failed / Signature does not match` indica que no se valida la firma de la cadena SAP. Verificar con el administrador SAP si cambio la CA o si Service Layer envia una cadena incorrecta. No descargar el certificado de una conexion fallida y confiar en el sin verificar su huella por un canal independiente.

Una vez recibida y verificada la CA/cadena correcta, colocarla fuera del repositorio, por ejemplo `/opt/defusion-bcp/sap-certs/sap-ca.pem`, y ajustar en `.env.production`:

```dotenv
SAP_TLS_REJECT_UNAUTHORIZED=true
SAP_CERT_HOST_DIRECTORY=/opt/defusion-bcp/sap-certs
SAP_TLS_TRUST_CERTIFICATE_PATH=/run/sap-certs/sap-ca.pem
```

Si se conecta a SAP por IP y su certificado tiene un nombre DNS, configurar tambien `SAP_TLS_EXPECTED_HOSTNAME` con ese nombre verificado. El backend admite un PEM con varios certificados. Si la cadena presentada por SAP esta mal firmada, corregirla en SAP antes de reintentar. Tras actualizar el codigo y el entorno:

```bash
cd /opt/defusion-bcp/app
bash scripts/deploy-production.sh
```

## Actualizacion automatica desde GitHub

Se incluye `.github/workflows/deploy-production.yml`: cada push a `main` despliega el commit en el servidor, una vez habilitado. No abre SSH al exterior. Requiere Docker Compose con `up --wait`, Git y Bash en Linux.

1. En GitHub, Settings > Actions > Runners > New self-hosted runner, registrar un runner Linux en este servidor con la etiqueta adicional `defusion-production`. Instalarlo como servicio del usuario `integraciones`, en un directorio separado de `/opt/defusion-bcp/app`.
2. Dar a ese usuario acceso a Docker y lectura Git del repositorio (clave de despliegue de solo lectura si es privado). El checkout `/opt/defusion-bcp/app` debe estar en `main`, sin cambios locales en archivos versionados. Conservar `.env.production`, certificados y datos existentes fuera de Git.
3. En Settings > Secrets and variables > Actions > Variables, crear `PRODUCTION_DEPLOY_ENABLED=true`. Subir el workflow y los scripts a `main`. Puede probarse tambien con Run workflow.

El runner ejecuta codigo del repositorio con acceso al servidor: restringirlo a este repositorio y a mantenedores autorizados. Este workflow no ejecuta pull requests. Los despliegues se serializan, no interrumpen uno activo y se detienen si hay cambios locales versionados o historia divergente. No se ejecuta reset, clean ni down de volumenes. Si falla, revisar Actions; no hay rollback automatico de migraciones.

La activacion del runner y la variable se realiza una sola vez en el servidor/GitHub; agregar el YAML por si solo no instala el runner.

## Validacion pendiente

No se puede certificar acceso en la red destino ni conectividad BCP hasta disponer del servidor, certificados productivos y credenciales. Realizar primero una consulta de extractos; cualquier pago real requiere revision y confirmacion del operador y autorizacion bancaria.
