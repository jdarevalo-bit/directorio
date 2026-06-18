# Despliegue - carga masiva de contactos

## Alcance

Implementa importación masiva desde CSV y Google Contacts, amplía el modelo de contactos para personas/empresas y registra auditoría de cada importación.

## Pasos

1. Respaldar la base SQLite actual (`contacts.db`).
2. Instalar dependencias del proyecto si el ambiente está limpio:

   ```powershell
   npm.cmd install
   ```

3. Aplicar migraciones:

   ```powershell
   npm.cmd run migrate
   ```

4. Configurar Google Contacts si se usará esa fuente:

   ```powershell
   $env:GOOGLE_CLIENT_ID="cliente-oauth.apps.googleusercontent.com"
   $env:GOOGLE_CLIENT_SECRET="secreto-oauth"
   $env:GOOGLE_REDIRECT_URI="http://localhost:3000/contacts/import/google/callback"
   $env:GOOGLE_OAUTH_STATE_SECRET="valor-largo-aleatorio"
   ```

5. En Google Cloud Console, habilitar People API y registrar la URL de callback anterior como redirect URI autorizado.
6. Iniciar la aplicación:

   ```powershell
   npm.cmd start
   ```

7. Abrir `/contacts/import`.

## Verificación rápida

```powershell
npm.cmd test
```

Con el archivo `exercises/contactos.csv` se esperan 200 filas procesadas; las columnas no reconocidas, como `direccion`, se ignoran.
