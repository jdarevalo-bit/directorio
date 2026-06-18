# Casos de prueba

## CSV

1. Importar un CSV con columnas `TipoContacto,Identificacion,RazonSocial,Nombres,Apellidos,Correo,Telefono`.
   - Esperado: contactos válidos insertados y resumen con total procesado/insertado.

2. Importar un CSV con columnas adicionales.
   - Esperado: columnas extra ignoradas y sin rechazo por estructura.

3. Importar una fila con correo inválido.
   - Esperado: fila rechazada con motivo `Formato de correo inválido`.

4. Importar una fila con cédula/RUC inválido.
   - Esperado: fila rechazada con motivo `Número de identificación inválido`.

5. Importar una fila duplicada por identificación, correo, razón social o nombres + apellidos.
   - Esperado: fila marcada como `Duplicado`, sin actualizar ni eliminar el contacto existente.

6. Importar `exercises/contactos.csv`.
   - Esperado: 200 filas procesadas, 0 rechazadas, columna `direccion` ignorada.

## Google Contacts

1. Abrir `/contacts/import/google` sin variables OAuth.
   - Esperado: mensaje de configuración faltante y sin llamada a Google.

2. Configurar OAuth2 y seleccionar una cuenta Google.
   - Esperado: lectura de contactos vía People API, aplicación de las mismas reglas de CSV y auditoría `import_type = google`.

## Auditoría

1. Revisar `contact_import_audits` después de cada importación.
   - Esperado: usuario ejecutor, fecha, tipo, procesados, insertados, duplicados y rechazados.
