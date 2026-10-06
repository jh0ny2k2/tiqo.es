import type { Metadata } from 'next'
import { LegalPage, Section, List } from '@/components/legal/legal-page'
import { LEGAL } from '@/lib/legal'

export const metadata: Metadata = { title: 'Política de privacidad' }

const PROVIDERS = [
  { name: 'Supabase', role: 'Base de datos y autenticación de usuarios' },
  { name: 'Netlify', role: 'Alojamiento de la aplicación web' },
  { name: 'Stripe', role: 'Pago de suscripciones y de señales de reserva' },
  { name: 'Resend', role: 'Envío de emails (confirmaciones y recordatorios)' },
  { name: 'Twilio', role: 'Envío de recordatorios por SMS y WhatsApp (plan Business)' },
  { name: 'Sentry', role: 'Registro de errores técnicos de la aplicación para poder corregirlos (sin grabar tu pantalla)' },
  ...(process.env.NEXT_PUBLIC_GA_ID
    ? [{ name: 'Google Analytics', role: 'Estadísticas de visitas a la web, solo si aceptas las cookies de analítica' }]
    : []),
]

export default function PrivacidadPage() {
  return (
    <LegalPage
      title="Política de privacidad"
      intro={`En ${LEGAL.brand} tratamos tus datos personales conforme al Reglamento (UE) 2016/679 (RGPD) y a la Ley Orgánica 3/2018 (LOPDGDD). Aquí te explicamos qué datos tratamos, para qué y qué derechos tienes.`}
    >
      <Section title="1. Responsable del tratamiento">
        <p>
          <strong className="text-zinc-900">{LEGAL.owner}</strong> · NIF/CIF {LEGAL.taxId}<br />
          {LEGAL.address}<br />
          Email de contacto para privacidad: <strong className="text-zinc-900">{LEGAL.email}</strong>
        </p>
      </Section>

      <Section title="2. Dos situaciones distintas">
        <List items={[
          <><strong className="text-zinc-900">Usuarios de {LEGAL.brand}</strong> (negocios que contratan el servicio y clientes que se crean una cuenta): somos <em>responsables</em> de sus datos de cuenta, facturación y uso.</>,
          <><strong className="text-zinc-900">Datos de las reservas en cada negocio</strong> (citas, historial, notas del negocio sobre el cliente): el <em>responsable</em> es el negocio en el que reservas, y {LEGAL.brand} actúa como <em>encargado del tratamiento</em> por cuenta de ese negocio. Para ejercer tus derechos sobre esos datos puedes dirigirte al negocio o a nosotros, y se lo trasladaremos.</>,
        ]} />
      </Section>

      <Section title="3. Qué datos tratamos">
        <List items={[
          'Datos de cuenta: nombre, email, teléfono y contraseña (guardada cifrada).',
          'Datos de reservas: negocio, servicio, profesional, fecha, hora, precio y estado de la cita.',
          'Datos del negocio: nombre, dirección, horarios, servicios, equipo e imágenes que publique.',
          'Datos de pago: los gestiona Stripe. Nosotros no vemos ni guardamos el número completo de tu tarjeta.',
          'Datos técnicos: registros de acceso y de envío de notificaciones, necesarios para la seguridad del servicio.',
        ]} />
      </Section>

      <Section title="4. Para qué los usamos y con qué base legal">
        <List items={[
          <><strong className="text-zinc-900">Prestar el servicio</strong>: crear tu cuenta, gestionar reservas, agendas y pagos. Base legal: ejecución del contrato (art. 6.1.b RGPD).</>,
          <><strong className="text-zinc-900">Avisos sobre tus citas</strong>: confirmaciones, recordatorios y cancelaciones por email, SMS o WhatsApp. Base legal: ejecución del contrato.</>,
          <><strong className="text-zinc-900">Facturación y obligaciones legales</strong> (fiscales y mercantiles). Base legal: obligación legal (art. 6.1.c RGPD).</>,
          <><strong className="text-zinc-900">Seguridad y prevención del fraude</strong>. Base legal: interés legítimo (art. 6.1.f RGPD).</>,
        ]} />
        <p>No usamos tus datos para enviarte publicidad sin tu consentimiento ni los vendemos a terceros. No tomamos decisiones automatizadas con efectos jurídicos sobre ti.</p>
      </Section>

      <Section title="5. Con quién los compartimos">
        <p>
          Cuando reservas, el negocio en el que reservas recibe los datos necesarios para atenderte. Además, usamos estos
          proveedores, que tratan datos por nuestra cuenta bajo contrato:
        </p>
        <List items={PROVIDERS.map((p) => <><strong className="text-zinc-900">{p.name}</strong>: {p.role}.</>)} />
        <p>
          Algunos de estos proveedores pueden tratar datos fuera del Espacio Económico Europeo (por ejemplo, en Estados Unidos).
          En ese caso, la transferencia se ampara en garantías adecuadas previstas en el RGPD, como el Marco de Privacidad de
          Datos UE-EE. UU. o las cláusulas contractuales tipo aprobadas por la Comisión Europea.
        </p>
        <p>También podremos comunicar datos a autoridades públicas cuando exista una obligación legal.</p>
      </Section>

      <Section title="6. Cuánto tiempo los conservamos">
        <p>
          Mientras mantengas tu cuenta activa o el negocio mantenga su relación con {LEGAL.brand}. Cuando se cancela la cuenta,
          los datos se bloquean y se conservan solo durante los plazos de prescripción de las obligaciones legales
          (por ejemplo, fiscales y mercantiles), y después se eliminan.
        </p>
      </Section>

      <Section title="7. Tus derechos">
        <p>
          Puedes ejercer los derechos de acceso, rectificación, supresión, oposición, limitación del tratamiento y portabilidad
          escribiendo a <strong className="text-zinc-900">{LEGAL.email}</strong> e indicando qué derecho quieres ejercer.
          Si consideras que no hemos atendido correctamente tu solicitud, puedes reclamar ante la Agencia Española de
          Protección de Datos (www.aepd.es).
        </p>
      </Section>

      <Section title="8. Menores">
        <p>El servicio no está dirigido a menores de 14 años. Si eres menor de 14, no debes registrarte sin el consentimiento de tus padres o tutores.</p>
      </Section>

      <Section title="9. Seguridad">
        <p>
          Aplicamos medidas técnicas y organizativas para proteger tus datos: conexiones cifradas (HTTPS), contraseñas cifradas,
          control de acceso para que cada negocio solo vea sus propios datos y registro de los envíos de notificaciones.
        </p>
      </Section>

      <Section title="10. Cambios en esta política">
        <p>Si cambiamos esta política de forma relevante, te lo comunicaremos por email o mediante un aviso en la aplicación.</p>
      </Section>
    </LegalPage>
  )
}
