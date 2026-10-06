/**
 * Marketing pages for owners searching on Google ("software para barberías"…).
 * Real, useful content: thin or duplicated pages get ignored by Google.
 * Competitor pages only state facts about Tiqo, never claims about others.
 */
export interface SeoSection {
  heading: string
  paragraphs?: string[]
  bullets?: string[]
}

export interface SeoPage {
  slug: string
  /** <title> */
  title: string
  description: string
  h1: string
  intro: string
  sections: SeoSection[]
  faqs: { q: string; a: string }[]
}

const PRICING: SeoSection = {
  heading: 'Cuánto cuesta',
  paragraphs: [
    'Empiezas con 30 días gratis, sin tarjeta. Después: plan Pro por 15 €/mes y plan Business por 29,99 €/mes, IVA incluido, o anual con 2 meses gratis. Sin permanencia y sin comisiones por reserva: pagas lo mismo tengas 20 citas o 2.000.',
  ],
}

export const SEO_PAGES: Record<string, SeoPage> = {
  'software-para-barberias': {
    slug: 'software-para-barberias',
    title: 'Software para barberías: reservas online y agenda',
    description: 'Programa de citas para barberías: reservas online 24 h, recordatorios automáticos, agenda por barbero, cobro de señal y estadísticas. 30 días gratis, sin tarjeta.',
    h1: 'Software para barberías que te llena la agenda',
    intro: 'Tiqo es un programa de reservas y agenda pensado para barberías: tus clientes reservan solos a cualquier hora, les llega el recordatorio y tú ves todo el día de un vistazo, en el móvil o en el ordenador.',
    sections: [
      {
        heading: 'Reservas online las 24 horas',
        paragraphs: ['Tu barbería tiene su propia página con servicios, precios, equipo y horario. El cliente elige servicio, barbero y hora en menos de un minuto, sin llamar ni escribir por WhatsApp. Solo ve los huecos libres de verdad: el horario de cada barbero, sus descansos y vacaciones.'],
      },
      {
        heading: 'Menos clientes que no vienen',
        bullets: [
          'Recordatorio automático por email el día antes (y por WhatsApp o SMS en el plan Business).',
          'El cliente puede cambiar la hora o cancelar desde su enlace, y el hueco vuelve a quedar libre (en Business, también confirmar respondiendo al WhatsApp).',
          'Cobro de una señal al reservar para los servicios largos o los clientes que fallan.',
        ],
      },
      {
        heading: 'La agenda de todo el equipo',
        paragraphs: ['Calendario por día, semana o con una columna por barbero. Cada barbero puede tener su propio horario, su duración para cada servicio y su acceso a la app para ver solo sus citas. Bloqueas la hora de comer con un toque.'],
      },
      {
        heading: 'Hecho para el día a día de una barbería',
        bullets: [
          'Avisos al móvil cuando entra, cambia o se cancela una reserva.',
          'Pantalla para el mostrador con quién está ahora y quién va después.',
          'Reseñas de tus clientes después de cada cita y programa de puntos (el décimo corte gratis).',
          'Estadísticas: ingresos, ocupación por franja, clientes que repiten y servicios que más facturan.',
        ],
      },
      PRICING,
    ],
    faqs: [
      { q: '¿Necesito instalar algo?', a: 'No. Funciona en el navegador del móvil, la tablet o el ordenador, y si quieres la puedes instalar como app en la pantalla de inicio.' },
      { q: '¿Mis clientes tienen que descargarse una app?', a: 'No. Reservan desde tu enlace o tu QR en el navegador. Lo puedes poner en Instagram, Google y WhatsApp.' },
      { q: '¿Puedo usarlo si trabajo solo?', a: 'Sí. Te añades como profesional y listo. El plan de prueba ya incluye un profesional.' },
      { q: '¿Cobráis comisión por reserva?', a: 'No. Pagas una cuota fija al mes, sin comisiones ni por reserva ni por cliente nuevo.' },
    ],
  },

  'app-reservas-peluqueria': {
    slug: 'app-reservas-peluqueria',
    title: 'App de reservas para peluquerías y salones',
    description: 'App de citas para peluquerías: tus clientes reservan online, reciben recordatorios y tú organizas la agenda de todo el equipo. Prueba Tiqo 30 días gratis.',
    h1: 'La app de reservas para tu peluquería',
    intro: 'Deja de apuntar citas en una libreta o de contestar mensajes a todas horas. Con Tiqo tus clientes reservan online y tú tienes la agenda del salón ordenada en el móvil.',
    sections: [
      {
        heading: 'Cada servicio con su tiempo',
        paragraphs: ['Corte, tinte, mechas o tratamiento: cada servicio tiene su duración y su precio, y si una profesional tarda más en un servicio se lo configuras solo a ella. La app ofrece únicamente los huecos en los que el servicio cabe de verdad.'],
      },
      {
        heading: 'Tu equipo, organizado',
        bullets: [
          'Horario propio por profesional, con su descanso y sus días libres.',
          'Vista de equipo: una columna por persona para ver quién está libre.',
          'Cada profesional puede entrar a la app y ver solo sus citas.',
          'Vacaciones y ausencias que bloquean las reservas automáticamente.',
        ],
      },
      {
        heading: 'Clientes que vuelven',
        paragraphs: ['Después de cada cita se pide una reseña al cliente, que aparece en tu página. Con el programa de puntos premias a las clientas fieles, y en estadísticas ves cuántas repiten cada mes.'],
      },
      PRICING,
    ],
    faqs: [
      { q: '¿Sirve para peluquerías de mujer o unisex?', a: 'Sí. Tiqo sirve para cualquier negocio con cita: barberías, peluquerías, centros de estética o de uñas.' },
      { q: '¿Puedo cobrar una señal en los servicios largos?', a: 'Sí, en el plan Business. El cliente paga la señal con tarjeta al reservar y el dinero llega a tu cuenta.' },
      { q: '¿Qué pasa si un cliente cancela?', a: 'Si cancela dentro de tu plazo, el hueco se libera solo y te llega un aviso. Fuera de plazo, la web le muestra tu teléfono para que te llame.' },
    ],
  },

  'alternativa-a-booksy': {
    slug: 'alternativa-a-booksy',
    title: 'Alternativa a Booksy para barberías',
    description: '¿Buscas una alternativa a Booksy para tu barbería? Tiqo: reservas online, recordatorios y agenda del equipo con cuota fija y sin comisiones por reserva. 30 días gratis.',
    h1: 'Una alternativa a Booksy, sencilla y sin comisiones',
    intro: 'Si estás pensando en cambiar de app de reservas, esto es lo que te ofrece Tiqo y lo que conviene comparar antes de decidir. No necesitas tarjeta para probarlo.',
    sections: [
      {
        heading: 'Qué comparar antes de cambiar de app',
        bullets: [
          'El precio total al mes con todo tu equipo, no solo el precio de entrada.',
          'Si hay comisiones por reserva o por cliente nuevo.',
          'Si los clientes son tuyos: que puedan reservar desde tu enlace, sin pasar por un buscador donde aparece tu competencia.',
          'Si puedes irte cuando quieras, sin permanencia.',
          'Si te ayudan a pasar tus datos.',
        ],
      },
      {
        heading: 'Lo que tiene Tiqo',
        bullets: [
          'Cuota fija: 15 €/mes (Pro) o 29,99 €/mes (Business), IVA incluido. Sin comisiones por reserva.',
          'Tu propia página de reservas y un QR para el local, Instagram y Google.',
          'Recordatorios automáticos por email (y por WhatsApp con botón de confirmar en el plan Business).',
          'Agenda por barbero, con horarios, descansos, duraciones propias y vista de equipo.',
          'Reseñas, programa de puntos, estadísticas y pantalla para el mostrador.',
          'Sin permanencia: cancelas cuando quieras desde el panel.',
        ],
      },
      {
        heading: 'Cambiar es fácil',
        paragraphs: ['Creas tu cuenta en unos minutos, añades tus servicios y tu equipo y compartes tu nuevo enlace con tus clientes. Si te atascas, escríbenos y te ayudamos a dejarlo todo configurado.'],
      },
    ],
    faqs: [
      { q: '¿Tiqo es gratis?', a: 'Tienes 30 días gratis con todo, sin tarjeta. Después eliges plan: 15 €/mes o 29,99 €/mes, IVA incluido.' },
      { q: '¿Mis clientes tienen que registrarse?', a: 'Para reservar crean una cuenta en un momento, y así pueden ver, cambiar o cancelar sus citas y acumular puntos.' },
      { q: '¿Puedo usar Tiqo y otra app a la vez?', a: 'Sí, mientras pruebas. Puedes crear en Tiqo las citas que ya tienes y bloquear los huecos para que no se solapen.' },
    ],
  },

  'guia-reservas-online-barberia': {
    slug: 'guia-reservas-online-barberia',
    title: 'Cómo poner reservas online en tu barbería (guía 2026)',
    description: 'Guía paso a paso para empezar a recibir reservas online en tu barbería: qué necesitas, cómo conseguir que tus clientes reserven solos y cómo reducir las faltas.',
    h1: 'Cómo poner reservas online en tu barbería, paso a paso',
    intro: 'Las reservas online ahorran llamadas y mensajes, llenan huecos fuera de tu horario y reducen los clientes que no aparecen. Esta guía te explica cómo empezar en una tarde.',
    sections: [
      {
        heading: '1. Prepara tus servicios y horarios',
        paragraphs: ['Haz una lista de tus servicios con su precio y lo que tardas en cada uno. Decide tu horario de apertura y, si trabajas con más gente, el horario y los días libres de cada barbero. Cuanto más real sea, menos sorpresas habrá.'],
      },
      {
        heading: '2. Elige una herramienta de reservas',
        bullets: [
          'Que tus clientes puedan reservar sin descargar nada.',
          'Que envíe recordatorios automáticos.',
          'Que respete el horario de cada barbero y sus descansos.',
          'Que tenga un precio fijo y claro, sin comisiones por reserva.',
        ],
      },
      {
        heading: '3. Comparte tu enlace en todas partes',
        bullets: [
          'En la bio de Instagram y en tu ficha de Google.',
          'Como respuesta automática en WhatsApp Business.',
          'En un QR en el espejo, el mostrador o la puerta.',
        ],
      },
      {
        heading: '4. Reduce las faltas',
        paragraphs: ['Activa los recordatorios, define un plazo de cancelación (por ejemplo, 24 horas) y, si te fallan mucho, pide una pequeña señal al reservar. Revisa cada semana qué clientes no han confirmado y llámales.'],
      },
      {
        heading: '5. Mide y ajusta',
        paragraphs: ['Mira qué franjas se quedan vacías y lanza una promoción para esas horas. Pide reseñas a los clientes contentos y premia a los que repiten: son los que sostienen el negocio.'],
      },
      PRICING,
    ],
    faqs: [
      { q: '¿Cuánto se tarda en empezar?', a: 'Con Tiqo, unos 10 minutos: creas la cuenta, añades servicios y equipo y compartes tu enlace.' },
      { q: '¿Y si mis clientes prefieren llamar?', a: 'Puedes seguir apuntando las citas por teléfono en el mismo calendario. Las reservas online se suman, no sustituyen.' },
      { q: '¿Las reservas online quitan clientes de toda la vida?', a: 'Al contrario: los habituales reservan más rápido y no se pierden citas fuera de tu horario, cuando no puedes coger el teléfono.' },
    ],
  },
}

export const SEO_PAGE_LIST = Object.values(SEO_PAGES)
