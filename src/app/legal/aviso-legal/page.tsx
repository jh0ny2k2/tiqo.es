import type { Metadata } from 'next'
import { LegalPage, Section } from '@/components/legal/legal-page'
import { LEGAL } from '@/lib/legal'

export const metadata: Metadata = { title: 'Aviso legal' }

export default function AvisoLegalPage() {
  return (
    <LegalPage
      title="Aviso legal"
      intro={`En cumplimiento de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), se informa de los datos del titular de ${LEGAL.website}.`}
    >
      <Section title="1. Titular del sitio web">
        <p>
          <strong className="text-zinc-900">Titular:</strong> {LEGAL.owner}<br />
          <strong className="text-zinc-900">NIF/CIF:</strong> {LEGAL.taxId}<br />
          <strong className="text-zinc-900">Domicilio:</strong> {LEGAL.address}<br />
          <strong className="text-zinc-900">Email:</strong> {LEGAL.email}
          {LEGAL.registry && <><br /><strong className="text-zinc-900">Datos registrales:</strong> {LEGAL.registry}</>}
        </p>
      </Section>

      <Section title="2. Objeto">
        <p>
          {LEGAL.brand} es una plataforma online que permite a barberías, peluquerías y otros negocios de servicios
          gestionar su agenda y recibir reservas, y a sus clientes reservar citas en esos negocios.
          El acceso y uso del sitio atribuye la condición de usuario e implica la aceptación de este aviso legal.
        </p>
      </Section>

      <Section title="3. Condiciones de uso">
        <p>
          El usuario se compromete a hacer un uso adecuado del sitio y de sus servicios, conforme a la ley, la buena fe
          y este aviso legal, y a no emplearlos para actividades ilícitas, para dañar los sistemas del titular o de terceros,
          ni para introducir virus u otros programas dañinos. Las condiciones de contratación del servicio se recogen en los{' '}
          <a href="/legal/terminos" className="underline">Términos y condiciones</a>.
        </p>
      </Section>

      <Section title="4. Propiedad intelectual e industrial">
        <p>
          El software, diseño, textos, logotipos y demás elementos del sitio son titularidad de {LEGAL.owner} o se usan
          con licencia, y están protegidos por la normativa de propiedad intelectual e industrial. No se permite su
          reproducción, distribución o transformación sin autorización expresa. Los contenidos que publique cada negocio
          (nombre, fotos, descripciones, precios) son responsabilidad y propiedad de dicho negocio.
        </p>
      </Section>

      <Section title="5. Responsabilidad">
        <p>
          El titular trabaja para que el sitio funcione de forma continua y segura, pero no garantiza la ausencia de
          interrupciones o errores. No se responsabiliza de la información publicada por los negocios, de la prestación
          de los servicios que estos ofrecen ni de los enlaces a sitios de terceros.
        </p>
      </Section>

      <Section title="6. Protección de datos y cookies">
        <p>
          El tratamiento de datos personales se describe en la <a href="/legal/privacidad" className="underline">Política de privacidad</a>{' '}
          y el uso de cookies en la <a href="/legal/cookies" className="underline">Política de cookies</a>.
        </p>
      </Section>

      <Section title="7. Legislación aplicable y jurisdicción">
        <p>
          Este aviso legal se rige por la legislación española. Para cualquier controversia, las partes se someten a los
          juzgados y tribunales que correspondan conforme a la ley; cuando el usuario sea consumidor, serán los de su domicilio.
        </p>
      </Section>
    </LegalPage>
  )
}
