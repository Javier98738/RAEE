# RAEE Santa Elena

Prototipo educativo para registrar, clasificar y analizar entregas de residuos de aparatos eléctricos y electrónicos (RAEE) en Santa Elena.

## Tecnologías
- HTML5
- CSS3
- JavaScript
- LocalStorage del navegador

## Funcionalidades
- CRUD de entregas (crear, consultar, editar y eliminar).
- Clasificación sugerida según estado y destino seleccionado.
- Panel con kg recolectados, porcentajes por destino y CO₂ estimado.
- Reportes mensuales y exportación CSV.
- Estimación educativa de materiales recuperables.
- Respaldo e importación de registros en JSON.
- Configuración de factores ambientales ilustrativos.
- **Inicio de sesión con roles** (administrador y operador).
- **Gráficos mensuales** por año: kg por mes, destino por mes (apilado), CO₂ evitado por mes, entregas por día del mes y estado de los equipos.

## Acceso y roles
La primera vez que se abre el sistema pide crear la cuenta de **administrador** (no hay contraseña por defecto).

| Acción | Administrador | Operador |
|---|---|---|
| Registrar entregas y consultar | Sí | Sí |
| Ver panel, reportes, gráficos e impacto | Sí | Sí |
| Exportar CSV | Sí | Sí |
| Editar y eliminar entregas | Sí | No |
| Configuración, respaldo JSON, factores, borrar datos | Sí | No |
| Crear, eliminar operadores y cambiar claves | Sí | No |

Cada entrega guarda quién la registró (columna «Registrado por» en el CSV). Cada usuario puede cambiar su propia clave desde la barra lateral.

## Ejecutar localmente
Abre `index.html` en un navegador moderno. No requiere instalación de dependencias ni servidor.

