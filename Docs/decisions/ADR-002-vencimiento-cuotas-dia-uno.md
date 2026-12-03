# ADR-002 — Vencimiento de cuotas periódicas el día 1

- **Estado:** alcance sustituido por ADR-004; vigentes las decisiones sobre histórico y momento
- **Fecha:** 2026-12-03
- **Nivel:** SRS
- **Afecta a:** REQ-SYS-FUNC-BILL-001
- **Tipo:** funcional

## Contexto

Las cuotas pendientes se muestran como vencidas después de un plazo de gracia
de diez días desde su vencimiento. Se necesita identificar los impagos desde
el primer día del mes de la cuota.

## Alternativas evaluadas

### Alcance

- **Elegida:** aplicar la regla a las cuotas periódicas, conservando el
  tratamiento de libros y pagos extraordinarios.
- **Descartada:** aplicar la regla también a libros y pagos extraordinarios.
  La elección del usuario limita el cambio a las cuotas periódicas.

### Aplicación temporal

- **Elegida:** incluir las cuotas pendientes de meses anteriores.
- **Descartada:** aplicarla solo al mes actual y los siguientes. El usuario
  eligió incluir también el histórico pendiente.

### Momento del vencimiento

- **Elegida:** el inicio del día 1 en la zona horaria de Madrid.
- **Descartada:** el final del día 1. El usuario eligió el inicio del día.

## Decisión

Aplicar las tres opciones elegidas por el usuario. Las decisiones técnicas
necesarias para materializarlas se abordarán en los niveles de diseño.

## Consecuencias

Los contadores y estados de impago deberán reflejar la nueva regla para las
cuotas afectadas. Los pagos de libros y extraordinarios conservarán su regla
actual.
