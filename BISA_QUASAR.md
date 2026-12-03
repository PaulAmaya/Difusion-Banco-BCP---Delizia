# Banco BISA / QUASAR: preparación de llaves

Primera etapa: apartado autenticado `/banco-bisa`, descarga de llave pública y generación local del par RSA. No se implementaron llamadas a BISA ni envío de pagos.

## Documentación revisada

- Propuesta Integración Automatica Lotes de Pago_2022.pdf: integración anterior por archivos SFTP, formatos de pagos y MT940.
- Especificación de servicio Quasar por APIS.pdf, revisión 1.0.2 de mayo de 2025: secciones 4.1–4.4, RSA mínimo 2048 bits, privada PEM PKCS#8 (`BEGIN PRIVATE KEY`), JWT RS256 y entrega de pública al banco.

## Archivos

- `secrets/bisa/private.key`: privada PKCS#8 PEM sin contraseña, para carga futura desde el backend. Excluida de Git y del contexto Docker del backend. Nunca entregar al banco ni colocar en frontend, variables VITE, logs o correos.
- `frontend/public/bisa/public.pem`: pública SPKI PEM, descargable desde el nuevo apartado. Excluida de Git por la política existente de archivos PEM; debe trasladarse junto con la instalación o suministrarse durante el despliegue del frontend.
- `frontend/public/bisa/key-info.json`: metadatos públicos y huella SHA-256 del SPKI DER.

`node scripts/generate-bisa-keys.mjs` genera el par con el generador criptográfico de Node, verifica una firma RSA-SHA256 y rechaza sobrescribir cualquier archivo existente. No ejecutarlo para rotar llaves ya registradas sin coordinación con BISA. En Windows revisar los permisos NTFS de la privada para limitarlos al operador y a la cuenta del servicio; el modo POSIX 0600 del script no sustituye las ACL de Windows. Conservar un respaldo seguro de la privada y transferirla mediante un canal seguro al servidor que firmará los JWT.

Las llaves no son certificados TLS ni acreditan una conexión habilitada. Pendientes: registro de la pública en BISA, client_id, URL IAM y API, VPN, configuración por ambiente y semilla para campos sensibles. Mantener pares separados por ambiente. El par generado corresponde a la preparación local y aún no está registrado en el banco.

La futura autenticación requiere `aud` con la URL IAM acordada, `iss` y `sub` con client_id, expiración corta y `jti` único en cada JWT; el ejemplo fijo de identificador del PDF no debe reutilizarse. La semilla para cifrado de campos es un secreto independiente del par RSA.
