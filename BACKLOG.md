# Backlog de Plata en Mano

Esta es la lista de tareas de la plataforma. **✅ completada** · **⬜ pendiente**. Una historia se tilda recién cuando se probó funcionando en la app.

## Qué es

La plataforma interna de "Plata en mano" es donde vive todo el circuito de un crédito prendario, de punta a punta. Reúne en un solo lugar a las cuatro personas que participan: el cliente que pide el préstamo, la concesionaria que vende el auto, el asesor que arma la operación y el admin que controla todo. Sirve para cotizar, pedir y aprobar créditos, coordinar con la concesionaria y seguir cada operación paso a paso, para que todo sea más rápido, claro y ordenado.

El cotizador actual (pestañas "Comprá tu auto" y "Tu auto como garantía", con moneda, monto, valor del vehículo, plazo y tipo de cliente) es el punto de entrada del cliente y se mantiene igual.

---

## Cliente

### MVP
- ✅ **CLI-01** Como cliente quiero cotizar un crédito ingresando el valor del auto, el monto y el plazo para ver al instante cuánto puedo pedir y mi cuota.
- ✅ **CLI-02** Como cliente quiero elegir entre "comprar un auto" o "usar mi auto como garantía" para resolver mi necesidad según mi situación.
- ✅ **CLI-03** Como cliente quiero elegir la moneda (pesos o dólares) para tomar el crédito en la que me conviene.
- ✅ **CLI-04** Como cliente quiero solicitar un crédito para comprar un auto para financiar la compra sin tener todo el efectivo.
- ✅ **CLI-05** Como cliente quiero dejar mi vehículo como prenda para recibir dinero sin vender mi auto.
- ✅ **CLI-06** Como cliente quiero ver cuánto tengo que poner de anticipo para saber cuánta plata propia necesito.
- ✅ **CLI-07** Como cliente quiero cargar mis datos y documentación para que evalúen mi solicitud.
- ✅ **CLI-08** Como cliente quiero conocer el estado de mi solicitud (en revisión, aprobada, rechazada) para saber cómo va mi trámite.
- ✅ **CLI-09** Como cliente quiero hablar con un asesor para resolver dudas o avanzar con mi caso.
- ✅ **CLI-10** Como cliente quiero ver el detalle de mi crédito aprobado (monto, cuotas, vencimientos) para entender a qué me comprometo.

### No MVP
- ⬜ **CLI-11** Como cliente quiero ver y pagar mis cuotas online para no pagar de forma presencial.
- ⬜ **CLI-12** Como cliente quiero seguir el estado de mi trámite paso a paso para saber cuándo recibo el dinero o el auto.
- ⬜ **CLI-13** Como cliente quiero recibir recordatorios de vencimiento para no atrasarme.
- ⬜ **CLI-14** Como cliente quiero subir mi documentación con una foto y que se valide sola para agilizar el proceso.
- ⬜ **CLI-15** Como cliente quiero firmar el contrato digitalmente para no firmar en papel.
- ⬜ **CLI-16** Como cliente quiero una pre-aprobación instantánea para saber al toque si califico.
- ⬜ **CLI-17** Como cliente quiero simular una cancelación anticipada para saber cuánto ahorro si pago antes.
- ⬜ **CLI-18** Como cliente quiero referir a un conocido para obtener un beneficio.

---

## Concesionaria

### MVP
- ✅ **CON-01** Como concesionaria quiero iniciar una solicitud de financiación para un cliente que quiere comprar un auto para no perder la venta.
- ✅ **CON-02** Como concesionaria quiero ver cuánto va a financiar "Plata en mano" de un auto para saber cuánto tiene que poner el cliente de anticipo.
- ✅ **CON-03** Como concesionaria quiero cargar los datos del auto (valor, modelo, patente) para que se arme la operación.
- ✅ **CON-04** Como concesionaria quiero ver el estado de cada operación en curso (aprobado, documentación, prenda en inscripción, dinero liberado) para saber en qué etapa está.
- ✅ **CON-05** Como concesionaria quiero saber cuándo y cuánto dinero voy a recibir para planificar mi caja y la entrega del auto.
- ✅ **CON-06** Como concesionaria quiero ver qué parte paga el cliente (anticipo) y qué parte paga "Plata en mano" (préstamo) para tener claro de dónde viene cada monto.
- ✅ **CON-07** Como concesionaria quiero contactar al asesor asignado a mi operación para destrabar dudas rápido.

### No MVP
- ⬜ **CON-08** Como concesionaria quiero recibir notificaciones automáticas de cada cambio de estado para no tener que preguntar.
- ⬜ **CON-09** Como concesionaria quiero ver un panel con todas mis operaciones históricas (volumen, montos, tiempos) para entender mi relación con "Plata en mano".
- ⬜ **CON-10** Como concesionaria quiero cargar la documentación del auto y la factura directamente para evitar idas y vueltas.
- ⬜ **CON-11** Como concesionaria quiero ver la comisión que gano por cada operación para medir mi beneficio.
- ⬜ **CON-12** Como concesionaria quiero pre-aprobar a un cliente antes de cerrar la venta para dar seguridad en el momento.
- ⬜ **CON-13** Como concesionaria quiero condiciones preferenciales por volumen para que me convenga trabajar seguido con "Plata en mano".

---

## Asesor

### MVP
- ✅ **ASE-01** Como asesor quiero ver la cola de solicitudes entrantes para atenderlas por orden.
- ✅ **ASE-02** Como asesor quiero revisar los datos del cliente y su situación en el BCRA (por CUIT) para evaluar el riesgo.
- ✅ **ASE-03** Como asesor quiero aprobar o rechazar una solicitud para avanzar o frenar la operación.
- ✅ **ASE-04** Como asesor quiero ajustar el monto a financiar (hasta el 80%) en los casos que superan el 40% automático para armar la mejor operación posible.
- ✅ **ASE-05** Como asesor quiero verificar y cargar la documentación de la operación para que pueda inscribirse la prenda.
- ✅ **ASE-06** Como asesor quiero cambiar el estado de la operación para que el cliente y la concesionaria vean el avance.
- ✅ **ASE-07** Como asesor quiero autorizar la liberación del dinero una vez inscripta la prenda para pagar con la garantía asegurada.
- ✅ **ASE-08** Como asesor quiero ver la información de contacto del cliente y la concesionaria en la operación para comunicarme con ellos por mail o WhatsApp.
- ✅ **ASE-09** Como asesor quiero ver todas mis operaciones asignadas y su estado para no dejar ninguna trabada.

### No MVP
- ⬜ **ASE-10** Como asesor quiero una recomendación automática de aprobación (scoring) para decidir más rápido.
- ⬜ **ASE-11** Como asesor quiero que se genere solo el contrato de prenda y los formularios para ahorrar trabajo administrativo.
- ⬜ **ASE-12** Como asesor quiero recibir alertas de operaciones trabadas o demoradas para destrabarlas a tiempo.
- ⬜ **ASE-13** Como asesor quiero verificar automáticamente el auto (deuda de patentes, prenda previa, dominio) para evitar garantías con problemas.
- ⬜ **ASE-14** Como asesor quiero usar plantillas de comunicación para responder más rápido.
- ⬜ **ASE-15** Como asesor quiero ver mis métricas (operaciones cerradas, tiempos promedio) para medir mi rendimiento.
- ⬜ **ASE-16** Como asesor quiero reasignar una operación a otro asesor para cubrir ausencias.

---

## Admin

### MVP
- ✅ **ADM-01** Como admin quiero gestionar los usuarios y sus roles (asesores, concesionarias) para controlar quién accede a qué.
- ✅ **ADM-02** Como admin quiero ver todas las operaciones de la empresa para tener la foto completa.
- ✅ **ADM-03** Como admin quiero configurar los parámetros del negocio (tope de LTV, tasas, plazos, monedas) para ajustar las reglas sin depender de un desarrollador.
- ✅ **ADM-04** Como admin quiero dar de alta concesionarias para sumarlas al sistema.
- ✅ **ADM-05** Como admin quiero ver indicadores de gestión (cartera, operaciones, tiempos, mora) para tomar decisiones.

### No MVP
- ⬜ **ADM-06** Como admin quiero un log de auditoría de las acciones para saber quién hizo qué.
- ⬜ **ADM-07** Como admin quiero configurar reglas de scoring y aprobación automática para estandarizar el criterio.
- ⬜ **ADM-08** Como admin quiero gestionar las comisiones de las concesionarias para administrar los acuerdos.
- ⬜ **ADM-09** Como admin quiero ver alertas de riesgo de cartera (mora, concentración) para anticiparme a problemas.
- ⬜ **ADM-10** Como admin quiero exportar reportes para compartirlos con la dirección o los inversores.
- ⬜ **ADM-11** Como admin quiero gestionar la cobranza de cuotas para controlar los pagos.
