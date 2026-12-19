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

## Publicar en GitHub Pages
1. Sube `index.html`, `styles.css` y `app.js` a la raíz del repositorio.
2. En GitHub abre **Settings → Pages**.
3. En **Build and deployment**, selecciona **Deploy from a branch**.
4. Selecciona la rama `main` y la carpeta `/ (root)`, y guarda.
5. Espera a que GitHub Pages publique el sitio.

## Consideraciones
**Seguridad del login:** las cuentas se validan en el propio navegador (las contraseñas se guardan con PBKDF2 + sal, no en texto plano). Sirve para ordenar el acceso, pero no es seguridad real: quien tenga acceso al equipo puede manipular los datos desde las herramientas del navegador. Si se pierde la clave del administrador no hay recuperación; descarga respaldos JSON y, en último caso, borra los datos del sitio en el navegador para volver a empezar. Para acceso protegido y datos compartidos se necesita un backend (por ejemplo Firebase o Supabase).

Esta versión almacena información únicamente en el navegador y dispositivo donde se utiliza. No sincroniza datos entre usuarios ni ofrece autenticación o una base central. Exporta respaldos JSON con frecuencia.

Los factores ambientales incluidos son valores ilustrativos para demostrar el funcionamiento del módulo. Deben reemplazarse por factores documentados y fuentes verificables antes de presentar resultados como estimaciones científicas. La presencia de plomo y mercurio se señala de forma cualitativa; no se calcula su masa sin datos de composición.
