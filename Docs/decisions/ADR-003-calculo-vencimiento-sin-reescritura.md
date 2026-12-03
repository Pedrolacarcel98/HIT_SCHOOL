# ADR-003 — Cálculo del vencimiento sin reescribir fechas existentes

- **Estado:** aceptada; alcance ampliado a todos los recibos por ADR-004
- **Fecha:** 2026-12-03
- **Nivel:** SAD
- **Afecta a:** REQ-SYS-FUNC-BILL-001, billing-payments
- **Tipo:** técnica

## Contexto

Las cuotas existentes ya tienen una fecha de vencimiento almacenada. La nueva
regla exige considerar las cuotas pendientes impagadas desde el día 1 del mes
correspondiente, sin extender el cambio a libros ni pagos extraordinarios.

## Alternativas evaluadas

### A — Conservar las fechas y calcular el vencimiento efectivo

- **Descripción:** Mantener las fechas ya guardadas y aplicar la nueva regla al
  calcular y presentar el estado de las cuotas.
- **Impacto:** El backend y sus consumidores deben utilizar el mismo
  vencimiento efectivo; la fecha almacenada puede diferir.
- **Pros:** Evita reescribir el histórico y facilita revertir la regla.
- **Contras:** Las consultas directas a la fecha almacenada no bastan para
  determinar el vencimiento efectivo; hay que alinear todas las vistas.
- **Coste · riesgo · reversibilidad:** Requiere adaptar y verificar los
  consumidores; preserva los datos existentes y es reversible.

### B — Actualizar las fechas guardadas

- **Descripción:** Cambiar al día 1 las fechas almacenadas de las cuotas
  periódicas pendientes, incluidas las antiguas.
- **Impacto:** Modifica datos históricos y requiere una actualización segura
  y verificable de los registros afectados.
- **Pros:** La fecha almacenada refleja directamente la nueva regla.
- **Contras:** Se pierden las fechas anteriores si no se conservan aparte.
- **Coste · riesgo · reversibilidad:** Requiere respaldo y recuperación para
  revertir la modificación de datos.
- **Razón del descarte:** El usuario eligió conservar las fechas existentes.

## Decisión

Se elige la alternativa A. La regla efectiva se aplicará de forma coherente
en los puntos que presentan o cuentan impagos, sin reescribir fechas ya
almacenadas.

## Consecuencias

El diseño detallado deberá especificar cómo identificar las cuotas afectadas,
calcular el límite en hora de Madrid y mantener coherentes los consumidores.
Libros, pagos extraordinarios, pagos abonados y exentos conservan su tratamiento.
