# Mayan POS - Búsqueda de socios y productos

Módulo independiente `mayan_pos_search`, versión `18.0.1.0.0`, para Odoo 18.
Depende de `point_of_sale` y del módulo privado `mayangolf`.

## Funciones

- Columna **Código de socio** en el selector de clientes. En móvil aparece
  debajo del nombre.
- Búsqueda por nombre o por código de socio completo o parcial. Conserva las
  búsquedas habituales por teléfono, correo, NIT y código de barras.
- **Buscar más** / Enter también consulta `codigo_socio` en el servidor,
  incluyendo clientes que no se cargaron al abrir el POS.
- Productos con formato **[Referencia interna] Nombre** en el catálogo y las
  líneas del pedido. Conserva los atributos de las variantes y evita repetir
  una referencia que ya esté al principio del nombre.
- Los recibos y las comandas que utilizan el nombre de la línea del POS también
  muestran la referencia. No modifica el nombre maestro del producto.
- Búsqueda de productos por nombre o referencia interna completa o parcial,
  utilizando la búsqueda nativa de Odoo 18, tanto local como en el servidor.
  Conserva los filtros de disponibilidad y las categorías permitidas del POS.

El campo existente `res.partner.codigo_socio` es un entero definido por
`mayangolf`; no se redefine. Los clientes sin código (valor cero) muestran la
celda vacía. Un producto sin referencia conserva su nombre habitual.
Las funciones se aplican automáticamente a los POS donde se instala el módulo.
La búsqueda local funciona con los registros ya cargados; **Buscar más** requiere
conexión al servidor. Los ceros a la izquierda no forman parte de un código
de socio numérico.

## Instalación

1. Clonar este repositorio como `<ruta_addons>/mayan_pos_search`, junto a
   `mayangolf`. La raíz del repositorio es directamente la raíz del módulo:
   allí se encuentran `__manifest__.py`, `models`, `static` y `tests`.
2. Reiniciar Odoo, actualizar la lista de aplicaciones y quitar el filtro
   **Aplicaciones** si el módulo no aparece.
3. Instalar **Mayan POS - Búsqueda de socios y productos**.
4. Recargar completamente las pestañas del POS para cargar los nuevos assets.

Instalación por consola, sobre la base de datos correspondiente:

```bash
odoo-bin -d NOMBRE_BD -i mayan_pos_search --stop-after-init
```

Para actualizar una instalación existente, usar `-u mayan_pos_search`.

## Validación

Con una copia de pruebas de Mayan, comprobar:

1. Buscar un socio por nombre, por código completo y por parte del código;
   seleccionarlo y confirmar que queda asignado al pedido.
2. Repetir con un cliente fuera de la carga inicial usando **Buscar más**.
3. Buscar productos por nombre y referencia, incluidos productos no cargados
   inicialmente usando Enter; comprobar las categorías permitidas.
4. Agregar productos con referencia, sin referencia y con variantes. Revisar
   los nombres en el pedido, el recibo y las comandas.
5. Comprobar el selector de clientes en una pantalla móvil.

Las pruebas JavaScript ejecutan los métodos reales del código fuente de Odoo 18
con servicios simulados. Requieren Node.js 20 o posterior y un checkout de Odoo
18; no requieren una base de datos ni incorporan código de Odoo al addon.
Ejecutar desde la raíz de este repositorio:

```bash
ODOO_SOURCE_DIR=/ruta/odoo18 node --test tests/search.test.mjs
```

Para verificar los XPath contra las plantillas de Odoo, con Python y `lxml`:

```bash
ODOO_SOURCE_DIR=/ruta/odoo18 python3 tests/check_templates.py
```

Las pruebas ORM se ejecutan en una base de pruebas con `mayangolf` y sus
dependencias instalados:

```bash
odoo-bin -d MAYAN_PRUEBAS -i mayan_pos_search --test-enable \
  --test-tags /mayan_pos_search --stop-after-init
```

Referencias de compatibilidad: [selector de clientes de Odoo 18](https://github.com/odoo/odoo/blob/18.0/addons/point_of_sale/static/src/app/screens/partner_list/partner_list.js)
y [búsqueda de productos de Odoo 18](https://github.com/odoo/odoo/blob/18.0/addons/point_of_sale/static/src/app/screens/product_screen/product_screen.js).
