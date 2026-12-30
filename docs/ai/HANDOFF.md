# Dulcinea 1.1 · Tienda, administración y Caja

## Entrega local del 17 de diciembre de 2026

Base `chore/web-pending-work` en `974713f`. Se preservó la primera etapa local de diseño que toma la app cliente como guía. `src/styles` y `public/fonts` comparten Epilogue y Plus Jakarta Sans con su licencia.

### Recorrido actual

- En `src/features/public-catalog/CartDrawer.tsx`, `public-orders` y `src/styles/store.css` se separan edición, revisión y confirmación. Al cambiar cantidades se vuelve a cotizar. El comprobante de invitado se recupera al recargar.
- En `features/admin` se concentran las plantas por completar, inventario por estado y acceso a conteos desde Android. Compras lee 50 registros por página. Pedidos consulta 20 con hasta cuatro detalles simultáneos y permite buscar un folio completo. En `AdminOrders.tsx` y `web-order-service.ts` se identifica el pago devuelto, se excluye del importe vigente y se evitan acciones de entrega o cancelación incompatibles. La aprobación de cuentas exige correo verificado y confirmación de identidad.
- En `features/cashier`, Caja acepta VD y VW. La vista de detalle identifica la ficha, las partidas y la referencia de patio. `CashierPage.tsx` y `CashierPaymentPanel.tsx` muestran faltante o cambio desde un único cálculo en centavos. En un cobro de resultado incierto queda una sola acción para consultar el pago. El comprobante y la reimpresión conservan el total original y muestran la devolución validada por la API. Se ajustaron los campos de cierre y devolución y el diálogo de vinculación.

### Validación del 16 y 17 de diciembre

- `npm run build` y `npm run lint` correctos. Vitest del código actual con 702 pruebas aprobadas en 62 archivos, incluidas las pruebas HTTP de venta, compra, devolución y corte con una cuenta sintética independiente. El comando general también detectó tres copias históricas en `artifacts/`. Para evitar duplicar pruebas e intentos con una misma cuenta, usar `npm test -- --exclude "artifacts/**"` al probar con el entorno local.
- La prueba HTTP requiere la API Docker aislada de ViveroApp en `http://127.0.0.1:33003`, migraciones hasta 046, `VIVERO_WEB_HTTP_ORIGIN` y `VIVERO_WEB_HTTP_FIXTURE` apuntando a un archivo privado nuevo de `backend/test/android-workflow-fixture.js create`. Mantener los datos de ensayo fuera de Git y no reutilizar cuentas. Sin esta configuración la prueba HTTP se omite.
- Chrome con la API local y MariaDB 11.4.13. Se verificaron compra de invitado a 320 y 390 px, edición de $85 a $170, comprobante, aprobación de ficha, entrega tras pago y devoluciones. Ante una respuesta perdida y una consulta fallida se recuperó el ticket al reingresar sin duplicar el cobro. La reimpresión marcó el importe devuelto. El resumen visual de Caja coincidió con SQL en $590 netos. Se verificaron seis vistas con estilos de impresión. [Informe local](../../../ViveroApp/tmp/dulcinea-11/evidencia-20261216/index.html) con 39 capturas de los tres proyectos.

### Continuación

Se retiraron los contenedores y archivos temporales del ensayo. Una sesión ficticia impresa por error en un diagnóstico se invalidó en la base temporal. Sin operaciones remotas, publicación, Git de escritura ni uso de datos reales. Antes de probar impresora y cámara físicas confirmar la autorización del equipo. Una futura salida exige respaldo, 046 y API compatible antes de actualizar la web.

<details>
<summary>Contexto previo conservado para consultar contratos y evidencia anterior</summary>

# HANDOFF — Administración de Clientes

## Aprobación de cuenta de la app

18 de noviembre de 2026. Web local `main` en `0314594`. En Administración → Clientes, la acción «Cuenta de la app» consulta el estado de la ficha. Si el cliente ya verificó su correo, el administrador puede confirmar la pertenencia de la ficha y aprobar. La API coteja el correo revisado al momento de guardar. La edición de clientes usa el método `PATCH` del contrato compartido.

La implementación usa `AdminCustomers.tsx`, `CustomerAccountLinkDialog.tsx`, `useCustomerAccountLink.ts` y el servicio de clientes. Continuidad y evidencia del backend compartido en [ViveroApp](../../../ViveroApp/docs/ai/HANDOFF.md). Sin despliegue ni migración nueva.

Compilación y ESLint dirigido correctos. Vitest reportó 86 pruebas aprobadas en la ejecución local.

## Mapa técnico para Tony entregado

Checkpoint documental 2026-10-23, America/Chihuahua. Entrega activa en [ViveroApp/docs/arquitectura-tony](../../../ViveroApp/docs/arquitectura-tony/README.md): HTML autónomo, 11 diagramas Mermaid/SVG, índice navegable de 90 archivos, trazas de cinco procesos y estado Git por archivo. ZIP local: ViveroApp/output/arquitectura-tony/Dulcinea-arquitectura-y-flujos-Tony.zip.

- Bases sin cambios: Web main/031459478d987f4024a2afe429e7b2f4069257d9; App main/58afeb24ed2d4b4aa6743216d62866fadc4849ee. GitHub main consultados mediante conector de solo lectura: mismo SHA. Trabajo preexistente preservado; archivos modificados/sin seguimiento no están incluidos por clonar main. Sin add/commit/push ni otra escritura Git.
- Solo documentación; ningún cambio funcional, de datos, permisos, migraciones, VPS, producción, firma o APK. Sin ventas/cobros/inventario reales ni nuevos códigos de recuperación. Las fuentes y evidencia de publicación son locales; no se volvió a inspeccionar producción.
- Verificación en la carpeta entregable: 90 rutas, 212 referencias de símbolos, 638 archivos funcionales sin cambios por SHA256, 11 diagramas parseados/renderizados/revisados, navegación/zoom/búsqueda/filtros/móvil, descargas y funcionamiento sin red aprobados. ZIP de 32 archivos con CRC correcto. Suites de aplicación no repetidas por alcance documental.
- Entrada actual de compras: PurchasesDashboard monta ReceptionWizard; no usar PurchaseDraftWizard como prueba de la pantalla activa. Web usa AuthProvider único y adaptadores API, algunos con fetch directo. Los mapas muestran funciones/componentes reales, autoridad transaccional en API/MariaDB, intento durable de venta/pago y ticket posterior al resultado canónico.
- Release de referencia: 20261023-plant-polish-9dbbf5bf6176 según manifiestos/evidencia previa. Android pendiente de distribución y aceptación física; no asumir que el APK instalado contiene todos los flujos. [Pulido previo](../../../ViveroApp/docs/ai/PULIDO-FICHAS-2026-10-23.md). El [manual anterior](../../../ViveroApp/docs/manual-usuario/Manual-de-usuario-Dulcinea-1.0.md) y sus PDF siguen conservados; contrastar recepción con el mapa actual antes de reeditar esa guía.

Siguiente acción: Pedro comparte el ZIP o HTML con Tony. Mantener fuentes Mermaid junto a la documentación y reexportar/revisar las versiones visuales cuando cambie el código. Este resumen no autoriza operaciones productivas ni escrituras Git.

</details>
