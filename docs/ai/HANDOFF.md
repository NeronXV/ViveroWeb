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
