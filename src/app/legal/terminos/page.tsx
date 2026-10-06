import type { Metadata } from 'next'
import { LegalPage, Section, List } from '@/components/legal/legal-page'
import { LEGAL } from '@/lib/legal'
import { PLANS, formatPlanPrice } from '@/lib/plans'

export const metadata: Metadata = { title: 'Términos y condiciones' }

export default function TerminosPage() {
  return (
    <LegalPage
      title="Términos y condiciones"
      intro={`Estas condiciones regulan el uso de ${LEGAL.brand} y la contratación de sus planes de pago. Al crear una cuenta las aceptas.`}
    >
      <Section title="1. Quiénes somos">
        <p>{LEGAL.brand} es un servicio de {LEGAL.owner} (NIF/CIF {LEGAL.taxId}, {LEGAL.address}). Contacto: {LEGAL.email}.</p>
      </Section>

      <Section title="2. El servicio">
        <p>
          {LEGAL.brand} ofrece a los negocios una herramienta para gestionar su agenda, su equipo, sus servicios y sus reservas
          online, y a sus clientes un medio para reservar citas. {LEGAL.brand} no presta los servicios de peluquería, barbería
          o similares: el contrato de esos servicios se establece directamente entre el cliente y cada negocio.
        </p>
      </Section>

      <Section title="3. Cuentas">
        <List items={[
          'Debes dar datos reales y mantener tu contraseña en secreto. Eres responsable de la actividad de tu cuenta.',
          'Los negocios garantizan que tienen derecho a publicar los contenidos (nombre, fotos, precios) que suben.',
          'Podemos suspender cuentas que incumplan estas condiciones o que se usen de forma fraudulenta.',
        ]} />
      </Section>

      <Section title="4. Planes y precios para negocios">
        <List items={[
          <><strong className="text-zinc-900">Prueba gratuita</strong>: 30 días sin tarjeta, con las funciones del plan de prueba. Al terminar, el panel queda bloqueado y la página pública deja de aceptar reservas hasta que se contrate un plan. Los datos se conservan.</>,
          <><strong className="text-zinc-900">{PLANS.pro.name}</strong>: {formatPlanPrice(PLANS.pro.priceCents)} € al mes.</>,
          <><strong className="text-zinc-900">{PLANS.business.name}</strong>: {formatPlanPrice(PLANS.business.priceCents)} € al mes.</>,
          'Los precios mostrados incluyen el IVA. El desglose del impuesto aparece en la página de pago y en la factura, que se emite a nombre del negocio (con su NIF/CIF si lo indica) y se envía por email cada mes.',
          'Las suscripciones se renuevan automáticamente cada mes y se cobran con la tarjeta indicada, a través de Stripe.',
          'Puedes cambiar de plan o cancelar en cualquier momento desde "Plan y facturación". La cancelación tiene efecto al final del periodo ya pagado. Salvo que la ley disponga otra cosa, no se reembolsan los periodos ya facturados.',
          'Podemos cambiar los precios avisando con al menos 30 días de antelación. Si no estás de acuerdo, puedes cancelar antes de que se apliquen.',
          'Programa “Invita y gana”: el negocio invitado obtiene 30 días más de prueba al registrarse con un enlace de invitación; quien invita obtiene el importe de un mes de su plan (como saldo en su próxima factura, o 30 días más de prueba si aún no paga) cuando el invitado paga su primera suscripción. Solo cuentan negocios nuevos y reales; podemos anular premios obtenidos con cuentas falsas o duplicadas.',
        ]} />
      </Section>

      <Section title="5. Reservas, cancelaciones y señales">
        <List items={[
          'Cada negocio fija su política de cancelación (horas de antelación). El cliente puede cancelar online sin coste dentro de ese plazo.',
          'Si el negocio exige una señal, se paga con tarjeta al reservar y el importe se ingresa en la cuenta del negocio a través de Stripe. Si la reserva no se paga en 30 minutos, el hueco se libera.',
          'Si el cliente cancela online dentro del plazo permitido, la señal se devuelve automáticamente. Fuera de ese plazo, la devolución depende del negocio.',
          'Las reclamaciones sobre el servicio prestado en el local deben dirigirse al negocio.',
        ]} />
      </Section>

      <Section title="6. Uso aceptable">
        <p>
          No está permitido usar {LEGAL.brand} para actividades ilícitas, enviar comunicaciones no solicitadas, intentar acceder
          a datos de otros negocios, sobrecargar el sistema o usar la API de forma abusiva.
        </p>
      </Section>

      <Section title="7. Protección de datos de los clientes del negocio">
        <p>
          Respecto a los datos de sus clientes, cada negocio es <em>responsable del tratamiento</em> y {LEGAL.brand} actúa como{' '}
          <em>encargado del tratamiento</em> (art. 28 RGPD). En esa calidad, {LEGAL.brand} se compromete a:
        </p>
        <List items={[
          'Tratar los datos solo para prestar el servicio y siguiendo las instrucciones del negocio.',
          'Garantizar la confidencialidad de las personas autorizadas para tratarlos.',
          'Aplicar medidas de seguridad adecuadas.',
          'Recurrir solo a los subencargados indicados en la Política de privacidad, con las mismas obligaciones.',
          'Ayudar al negocio a atender los derechos de los interesados y a notificar posibles brechas de seguridad.',
          'Al terminar el servicio, eliminar o devolver los datos, salvo que la ley exija conservarlos.',
        ]} />
      </Section>

      <Section title="8. Disponibilidad y responsabilidad">
        <p>
          Trabajamos para que {LEGAL.brand} esté disponible de forma continua, pero puede haber interrupciones por mantenimiento
          o causas ajenas. En la medida permitida por la ley, nuestra responsabilidad frente a un negocio se limita al importe
          pagado por este en los 12 meses anteriores al hecho que la origine, y no incluye el lucro cesante.
        </p>
      </Section>

      <Section title="9. Cambios en estas condiciones">
        <p>Si modificamos estas condiciones de forma relevante, lo comunicaremos con antelación por email o en la aplicación.</p>
      </Section>

      <Section title="10. Ley aplicable">
        <p>
          Estas condiciones se rigen por la legislación española. Cuando el usuario sea consumidor, serán competentes los
          juzgados de su domicilio.
        </p>
      </Section>
    </LegalPage>
  )
}
