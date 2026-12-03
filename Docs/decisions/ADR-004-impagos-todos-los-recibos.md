# ADR-004 — Regla del día 1 para todos los recibos

- **Estado:** aceptada
- **Fecha:** 2026-12-03
- **Nivel:** SRS
- **Afecta a:** REQ-SYS-FUNC-BILL-001, ADR-002, ADR-003
- **Tipo:** funcional

## Contexto

ADR-002 limitó la regla del día 1 a cuotas periódicas. Los conceptos de los
recibos pueden editarse, por lo que no siempre hay una marca inequívoca que
diferencie una cuota renombrada de otro cargo.

## Alternativas evaluadas

### A — Aplicar la regla a todos los conceptos

- **Descripción:** Determinar el impago desde el inicio del día 1 del mes
  correspondiente para cualquier recibo pendiente, incluidos libros y extras.
- **Impacto:** También cambia el criterio de impago de los conceptos no
  periódicos. El tratamiento de pagados y exentos permanece.
- **Pros:** Todos los recibos siguen una regla uniforme, sin identificar
  conceptos editados.
- **Contras:** Los libros y extras dejan de utilizar el plazo anterior.
- **Coste · riesgo · reversibilidad:** Afecta a los consumidores de estados
  de pago; al conservar las fechas existentes, la regla es reversible.

### B — Aplicar solo al concepto «Cuota mensual»

- **Descripción:** Cambiar el criterio únicamente para los recibos con ese
  concepto literal.
- **Impacto:** Deja fuera las cuotas cuyo concepto se haya cambiado.
- **Pros:** No cambia automáticamente el criterio de libros ni extras.
- **Contras:** No cubre todas las cuotas periódicas.
- **Coste · riesgo · reversibilidad:** Implementación acotada, pero con riesgo
  de omitir cuotas renombradas.
- **Razón del descarte:** El usuario eligió aplicar la regla a todos los
  conceptos.

### C — Revisar los conceptos renombrados antes de decidir

- **Descripción:** Identificar manualmente los casos ambiguos antes de aplicar
  la regla.
- **Impacto:** Requiere revisión de datos y tratamiento de excepciones.
- **Pros:** Permite conservar el tratamiento anterior de los extras.
- **Contras:** Retrasa el cambio y no resuelve por sí solo casos futuros.
- **Coste · riesgo · reversibilidad:** Depende de revisión operativa y de la
  calidad de los datos disponibles.
- **Razón del descarte:** El usuario eligió una regla uniforme para todos.

## Decisión

Se elige la alternativa A. Se mantienen las decisiones de ADR-002 sobre el
histórico pendiente y la hora de Madrid, y la decisión de ADR-003 de no
reescribir fechas existentes.

## Consecuencias

Los libros y pagos extraordinarios pendientes también se consideran impagados
desde el día 1 de su mes. Los niveles inferiores pendientes de adaptación
deberán reflejar este alcance antes de implementar.
