# Facturación, cuotas e impagos

## Descripción y responsabilidades

El subsistema `billing-payments` gestiona los recibos y sus estados. Para
REQ-SYS-FUNC-BILL-001 deberá determinar el vencimiento efectivo de todos los
recibos pendientes desde el inicio del día 1 de su mes en Madrid, sin cambiar
las fechas existentes almacenadas, según ADR-002, ADR-003 y ADR-004.

## Interfaces y datos

El backend proporciona los estados de pago a las vistas de administración,
alumno y tutor, y los indicadores de impagos del panel. Todos deberán aplicar
la misma regla a cuotas, libros y pagos extraordinarios.

Las matrículas académicas y los recibos son los datos de referencia. Los
detalles de identificación, consulta y presentación se establecerán en los
niveles inferiores.

## Dependencias

Depende de las matrículas de `academics-courses` y de la persistencia de
`platform-shell`. El acceso financiero debe respetar los límites de roles
definidos en la visión general.

## Divergencia actual

El código vigente utiliza una fecha almacenada y un plazo de diez días para
determinar el impago; además, las vistas no comparten todas el mismo cálculo.
El comportamiento descrito arriba es el cambio solicitado, todavía pendiente
de diseño detallado e implementación.
