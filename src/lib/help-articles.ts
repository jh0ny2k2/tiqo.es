export type HelpCategory = 'primeros-pasos' | 'servicios-equipo' | 'agenda' | 'negocio' | 'empleados' | 'clientes'

export interface HelpStep {
  title: string
  text: string
  /** Breadcrumb of what to tap, e.g. ['Menú', 'Servicios', 'Nuevo servicio'] */
  where?: string[]
}

export interface HelpArticle {
  slug: string
  title: string
  summary: string
  category: HelpCategory
  minutes: number
  plan?: 'Pro' | 'Business'
  /** Where the "Ir a esta pantalla" button takes the user. */
  goTo?: { href: string; label: string }
  steps: HelpStep[]
  tips?: string[]
  keywords?: string
  related?: string[]
}

export const HELP_CATEGORIES: { id: HelpCategory; title: string; description: string }[] = [
  { id: 'primeros-pasos', title: 'Primeros pasos', description: 'Crea tu cuenta y deja tu negocio listo para recibir reservas.' },
  { id: 'servicios-equipo', title: 'Servicios y equipo', description: 'Lo que ofreces, quién lo hace y quién entra al panel.' },
  { id: 'agenda', title: 'Agenda y citas', description: 'Calendario, citas, cancelaciones, recordatorios y señal.' },
  { id: 'negocio', title: 'Plan y negocio', description: 'Facturación, estadísticas, varios locales y API.' },
  { id: 'empleados', title: 'Si eres empleado', description: 'Cómo entrar y gestionar tu propia agenda.' },
  { id: 'clientes', title: 'Si eres cliente', description: 'Cómo reservar y cancelar una cita.' },
]

export const HELP_ARTICLES: HelpArticle[] = [
  // ── Primeros pasos ──────────────────────────────────────────
  {
    slug: 'crear-cuenta',
    title: 'Crear tu cuenta y tu negocio',
    summary: 'Regístrate, confirma tu email y da de alta tu barbería en un par de minutos.',
    category: 'primeros-pasos',
    minutes: 3,
    goTo: { href: '/auth/register', label: 'Crear cuenta' },
    keywords: 'registro alta empezar prueba gratis onboarding',
    steps: [
      { title: 'Abre el registro', text: 'Entra en la web y pulsa “Prueba gratis” o “Empieza gratis”.', where: ['Inicio', 'Prueba gratis'] },
      { title: 'Elige “Negocio”', text: 'Arriba del formulario selecciona Negocio. Escribe tu nombre, tu email y una contraseña de al menos 8 caracteres y pulsa “Crear cuenta de negocio”.' },
      { title: 'Confirma tu email', text: 'Te llegará un email con un enlace. Púlsalo para activar la cuenta. Si no lo ves, mira en la carpeta de spam.' },
      { title: 'Configura tu negocio', text: 'Rellena “Nombre del negocio” (obligatorio), teléfono, dirección, ciudad y una descripción. Con el nombre se crea la dirección de tu página de reservas.' },
      { title: 'Listo: empieza tu prueba', text: 'Entras directamente a tu panel con 30 días de prueba gratis, sin tarjeta. Se crea un horario por defecto (L-V 9:00-19:00, sábado 9:00-14:00) que puedes cambiar después.' },
    ],
    tips: [
      'Usa un email al que tengas acceso siempre: ahí te llegarán los avisos de cancelaciones.',
      'Lo siguiente que conviene hacer es revisar el horario, crear tus servicios y añadir a tu equipo.',
    ],
    related: ['horarios', 'anadir-servicios', 'anadir-empleados'],
  },
  {
    slug: 'configurar-negocio',
    title: 'Logo, portada y datos de tu negocio',
    summary: 'Personaliza cómo se ve tu página de reservas: imágenes, datos de contacto y color.',
    category: 'primeros-pasos',
    minutes: 3,
    goTo: { href: '/dashboard/settings', label: 'Ir a Configuración' },
    keywords: 'logo portada foto imagen color marca descripcion telefono direccion',
    steps: [
      { title: 'Abre Configuración', text: 'En el menú de la izquierda (en el móvil, en “Más”) entra en Configuración.', where: ['Menú', 'Configuración'] },
      { title: 'Sube tu logo y tu portada', text: 'En “Imágenes del negocio” pulsa “Cambiar logo” o “Cambiar portada” (o directamente sobre la imagen). Se guardan solas al subirlas. Admite JPG, PNG o WebP.' },
      { title: 'Revisa tus datos', text: 'En “Datos del negocio” puedes cambiar el nombre, la descripción, el teléfono, el email, la dirección y la ciudad. Pulsa “Guardar cambios”.' },
      { title: 'Elige tu color de marca (Pro)', text: 'En el mismo apartado, en “Color de marca”, elige uno de los colores o pulsa “Otro”. Se aplica a los botones y a la portada de tu página pública.' },
    ],
    tips: [
      'La portada se ve mejor con una foto horizontal de tu local o de un trabajo tuyo.',
      'Los cambios pueden tardar hasta 1 minuto en verse en tu página pública.',
    ],
    related: ['compartir-enlace', 'horarios'],
  },
  {
    slug: 'horarios',
    title: 'Configurar el horario de apertura',
    summary: 'Marca qué días abres y a qué horas. Las horas disponibles para reservar salen de aquí.',
    category: 'primeros-pasos',
    minutes: 2,
    goTo: { href: '/dashboard/settings', label: 'Ir a Configuración' },
    keywords: 'horario apertura cierre dias cerrado festivo horas',
    steps: [
      { title: 'Abre Configuración', text: 'Entra en Configuración y baja hasta “Horario del negocio”.', where: ['Menú', 'Configuración', 'Horario del negocio'] },
      { title: 'Activa o desactiva cada día', text: 'Cada día tiene un interruptor. Si lo apagas, ese día aparece como “Cerrado” y nadie podrá reservar.' },
      { title: 'Pon las horas', text: 'En los días abiertos indica la hora de apertura y la de cierre.' },
      { title: 'Guarda', text: 'Pulsa “Guardar horario”. Verás “Guardado” cuando esté listo.' },
    ],
    tips: [
      'Los huecos se ofrecen cada 30 minutos dentro del horario, y solo si el servicio completo cabe antes del cierre.',
      'Una cita que ya existe no se mueve si cambias el horario.',
    ],
    related: ['horario-profesional', 'anadir-servicios', 'calendario-y-citas'],
  },
  {
    slug: 'compartir-enlace',
    title: 'Compartir tu página de reservas',
    summary: 'Dónde está tu enlace y dónde ponerlo para que te lleguen reservas.',
    category: 'primeros-pasos',
    minutes: 2,
    keywords: 'enlace link pagina publica instagram google whatsapp compartir url',
    steps: [
      { title: 'Abre tu página', text: 'En el menú pulsa “Ver mi página” (en el móvil, dentro de “Más” → “Ver mi página pública”). Se abre tu página tal y como la ven tus clientes.', where: ['Menú', 'Ver mi página'] },
      { title: 'Copia la dirección', text: 'Copia la dirección de la barra del navegador. Termina en /negocio/ seguido del nombre de tu negocio.' },
      { title: 'Ponla donde te buscan', text: 'Pégala en la biografía de Instagram, en tu ficha de Google, en tu estado de WhatsApp o en un código QR en el espejo del local.' },
    ],
    tips: [
      'Tus clientes también pueden encontrarte en el buscador de Tiqo (sección Explorar).',
      'Antes de compartirla, comprueba que tienes servicios y al menos un profesional que los haga.',
    ],
    related: ['configurar-negocio', 'anadir-servicios'],
  },

  // ── Servicios y equipo ─────────────────────────────────────
  {
    slug: 'anadir-servicios',
    title: 'Añadir y editar servicios',
    summary: 'Crea tus cortes, arreglos de barba o tratamientos con su precio y duración.',
    category: 'servicios-equipo',
    minutes: 3,
    goTo: { href: '/dashboard/services', label: 'Ir a Servicios' },
    keywords: 'servicio corte precio duracion barba tratamiento crear editar desactivar',
    steps: [
      { title: 'Abre Servicios', text: 'En el menú, dentro de “Gestión”, entra en Servicios.', where: ['Menú', 'Servicios'] },
      { title: 'Pulsa “Nuevo servicio”', text: 'Si aún no tienes ninguno, verás el botón “Crear primer servicio”.', where: ['Servicios', 'Nuevo servicio'] },
      { title: 'Rellena los datos', text: 'Escribe el “Nombre del servicio” (por ejemplo, Corte de pelo), una descripción opcional, el “Precio (€)” y la “Duración (min)”. La duración decide cuánto hueco ocupa en la agenda.' },
      { title: 'Guarda', text: 'Pulsa “Crear servicio”. Aparecerá en la lista.' },
      { title: 'Asígnalo a un profesional', text: 'Muy importante: ve a Empleados, edita al profesional y marca este servicio en “Servicios que realiza”. Si ningún profesional lo hace, tus clientes no podrán reservarlo.' },
    ],
    tips: [
      'Para cambiar precio o duración pulsa “Editar” en la tarjeta del servicio.',
      '“Desactivar” lo oculta de tu página sin borrarlo; puedes volver a “Activar” cuando quieras. Las citas ya hechas no cambian.',
    ],
    related: ['anadir-empleados', 'horarios'],
  },
  {
    slug: 'anadir-empleados',
    title: 'Añadir empleados',
    summary: 'Da de alta a cada profesional y elige qué servicios hace, para que los clientes puedan reservar con él.',
    category: 'servicios-equipo',
    minutes: 3,
    goTo: { href: '/dashboard/employees', label: 'Ir a Empleados' },
    keywords: 'empleado profesional barbero equipo trabajador añadir alta servicios',
    steps: [
      { title: 'Abre Empleados', text: 'En el menú, dentro de “Gestión”, entra en Empleados.', where: ['Menú', 'Empleados'] },
      { title: 'Pulsa “Añadir empleado”', text: 'Se abre un formulario.', where: ['Empleados', 'Añadir empleado'] },
      { title: 'Rellena su ficha', text: 'Pon su nombre (obligatorio) y, si quieres, una bio corta, su email y su teléfono. La bio aparece en tu página cuando el cliente elige profesional.' },
      { title: 'Marca sus servicios', text: 'En “Servicios que realiza” pulsa sobre cada servicio que hace (se marcan en negro). Solo podrán reservarle esos servicios.' },
      { title: 'Guarda', text: 'Pulsa “Añadir”. Para cambiar algo después, usa “Editar” en su tarjeta.' },
    ],
    tips: [
      'Si un profesional tarda más o menos que lo normal en un servicio, pon su tiempo en “¿Cuánto tarda?” al editarle. Sus huecos y sus citas usarán esa duración.',
      'Durante la prueba gratis puedes tener 1 profesional activo. Con Pro, todos los que necesites.',
      'Si un empleado deja de trabajar contigo, pulsa “Desactivar” en su tarjeta: deja de aparecer para reservar y se conserva su historial de citas.',
    ],
    related: ['acceso-empleados', 'anadir-servicios'],
  },
  {
    slug: 'acceso-empleados',
    title: 'Dar acceso al panel a un empleado',
    summary: 'Invita a un profesional para que vea su agenda y gestione sus propias citas.',
    category: 'servicios-equipo',
    minutes: 3,
    plan: 'Pro',
    goTo: { href: '/dashboard/employees', label: 'Ir a Empleados' },
    keywords: 'invitar invitacion acceso empleado cuenta panel agenda propia permisos',
    steps: [
      { title: 'Abre Empleados', text: 'Busca la tarjeta del profesional al que quieres invitar.', where: ['Menú', 'Empleados'] },
      { title: 'Pulsa “Dar acceso al panel”', text: 'Está dentro del bloque “Acceso al panel” de su tarjeta.' },
      { title: 'Escribe su email y envía', text: 'Pulsa “Enviar invitación”. Le llegará un email y además verás el enlace con un botón “Copiar”, por si prefieres mandárselo por WhatsApp.' },
      { title: 'El empleado acepta', text: 'Al abrir el enlace crea su cuenta (o entra con la suya) usando ese mismo email y pulsa “Aceptar y ver mi agenda”.' },
      { title: 'Comprueba el estado', text: 'En su tarjeta pondrá “Puede entrar y ver su agenda”. Si algún día quieres retirarle el acceso, pulsa “Quitar acceso”: sus citas se conservan.' },
    ],
    tips: [
      'Cada empleado solo ve sus propias citas. No ve facturación, configuración, estadísticas ni a los demás compañeros.',
      'El enlace de invitación caduca a los 7 días. Si caduca, pulsa “Reenviar invitación”.',
    ],
    related: ['empleado-agenda', 'anadir-empleados'],
  },

  // ── Agenda y citas ─────────────────────────────────────────
  {
    slug: 'calendario-y-citas',
    title: 'Usar el calendario y crear citas',
    summary: 'Ver tu agenda por día o por semana, apuntar citas a mano y cambiar su estado.',
    category: 'agenda',
    minutes: 4,
    goTo: { href: '/dashboard/calendar', label: 'Ir al Calendario' },
    keywords: 'calendario agenda cita nueva crear dia semana estado confirmar completar no presentado telefono',
    steps: [
      { title: 'Abre el Calendario', text: 'En el menú, entra en Calendario. Arriba puedes elegir “Día” o “Semana”; las flechas pasan de día en día (o de semana en semana) y “Hoy” te devuelve al día actual. En el móvil siempre se ve un día cada vez.', where: ['Menú', 'Calendario'] },
      { title: 'Crea una cita', text: 'Pulsa “Nueva cita” o directamente sobre una hora libre del calendario.' },
      { title: 'Rellena la cita', text: 'Elige “Profesional” y “Servicio” (solo salen los que hace ese profesional), la “Fecha” y la “Hora”. En “Cliente” busca por nombre o pulsa “Nuevo cliente” para darlo de alta en el momento.' },
      { title: 'Guarda', text: 'Pulsa “Crear cita”. Si el cliente tiene email, le llegará la confirmación automáticamente.' },
      { title: 'Cambia el estado de una cita', text: 'Pulsa sobre la cita en el calendario, o en Citas pulsa los tres puntos (⋮), y elige Confirmar, Completar, No presentado o Cancelar.', where: ['Citas', '⋮'] },
    ],
    tips: [
      'Con varios profesionales, elige la vista “Equipo”: un día con una columna por persona, para ver de un vistazo quién está libre. La línea roja marca la hora actual.',
      'Para la comida o un recado, pulsa un hueco del calendario y elige la pestaña “Bloquear”: 30 min, 1 h, 2 h o el resto del día. Para quitarlo, pulsa el bloqueo (la franja gris rayada).',
      'Puedes ir a cualquier fecha, aunque sea dentro de meses: usa las flechas o el icono del calendario con lupa junto a “Hoy”.',
      'Marca las citas como “Completada”: así las estadísticas reflejan tus ingresos reales.',
      'No puedes poner dos citas a la misma hora al mismo profesional: el sistema lo impide.',
    ],
    related: ['cancelaciones', 'recordatorios'],
  },
  {
    slug: 'ausencias',
    title: 'Vacaciones, festivos y descansos',
    summary: 'Cierra días u horas para todo el local o para un profesional, y nadie podrá reservar en ese hueco.',
    category: 'agenda',
    minutes: 2,
    goTo: { href: '/dashboard/ausencias', label: 'Ir a Ausencias' },
    keywords: 'ausencia vacaciones festivo descanso comida cerrar dia bloquear hueco medico baja',
    steps: [
      { title: 'Abre Ausencias', text: 'En el menú, dentro de “Gestión”, entra en Ausencias.', where: ['Menú', 'Ausencias'] },
      { title: 'Elige quién no está', text: 'En “¿Quién no está?” deja “Todo el negocio (cerrado)” para un festivo o unas vacaciones del local, o elige un profesional si solo falta él.' },
      { title: 'Elige cuándo', text: 'Con “Días completos” marcas un día o varios (por ejemplo, unas vacaciones). Con “Unas horas” cierras un rato de un día concreto, como una cita médica.' },
      { title: 'Guarda', text: 'Escribe un motivo si quieres (solo lo ves tú) y pulsa “Guardar ausencia”. Esos huecos dejan de ofrecerse en tu página de reservas al momento.' },
      { title: 'Revisa el calendario', text: 'Las ausencias aparecen como franjas grises rayadas. Para quitar una, pulsa la papelera en la lista de “Próximas ausencias”.' },
    ],
    tips: [
      'Para bloquear un rato suelto es más rápido hacerlo desde el calendario: pulsa el hueco → “Bloquear”. Cada profesional con acceso a la app puede bloquear su propia agenda.',
      'Las citas que ya estaban reservadas en ese periodo no se cancelan solas: te avisamos al guardar para que las revises en Citas.',
      'Tú sí puedes crear una cita a mano dentro de una ausencia si quieres hacer una excepción.',
    ],
    related: ['horarios', 'cancelaciones'],
  },
  {
    slug: 'horario-profesional',
    title: 'Horario distinto para cada profesional',
    summary: 'Si alguien solo viene por las tardes o libra otro día, ponle su propio horario y su descanso.',
    category: 'agenda',
    minutes: 2,
    goTo: { href: '/dashboard/employees', label: 'Ir a Empleados' },
    keywords: 'horario empleado barbero profesional turno tarde mañana descanso comida libra libre dia',
    steps: [
      { title: 'Abre Empleados', text: 'En el menú, entra en Empleados. En la tarjeta de cada profesional verás su “Horario”.', where: ['Menú', 'Empleados'] },
      { title: 'Pulsa “Cambiar”', text: 'Por defecto cada profesional trabaja “Igual que el local”. Elige “Horario propio” para darle el suyo; empieza copiando el horario del negocio para que solo cambies lo distinto.' },
      { title: 'Marca sus días y horas', text: 'Desmarca los días que libra y ajusta la hora de entrada y salida de los que trabaja. Por ejemplo, solo tardes de 16:00 a 21:00.' },
      { title: 'Añade un descanso si lo tiene', text: 'Con “Descanso” fijas un rato cada día, como la comida de 14:00 a 15:00. En ese rato no se podrá reservar con él.' },
      { title: 'Guarda', text: 'Pulsa “Guardar horario”. Desde ese momento su página de reservas solo ofrece huecos dentro de su horario.' },
    ],
    tips: [
      'Si vuelve a “Igual que el local”, su agenda sigue los cambios que hagas en el horario del negocio.',
      'Para unas vacaciones o un día suelto no cambies su horario: usa Ausencias.',
      'Tú sí puedes darle una cita a mano fuera de su horario si quieres hacer una excepción.',
    ],
    related: ['horarios', 'ausencias'],
  },
  {
    slug: 'avisos-nuevas-reservas',
    title: 'Enterarte al momento de cada reserva',
    summary: 'Recibe un email cada vez que un cliente reserva online, tú y el profesional con el que ha reservado.',
    category: 'agenda',
    minutes: 1,
    goTo: { href: '/dashboard/settings', label: 'Ir a Configuración' },
    keywords: 'aviso notificacion email correo nueva reserva enterarme alerta movil',
    steps: [
      { title: 'Ya viene activado', text: 'Cuando un cliente reserva online te llega un email “Nueva reserva” con el día, la hora, el servicio y su teléfono.' },
      { title: 'Elige a quién avisar', text: 'En Configuración → “Avisos” puedes activar o quitar el aviso para ti y para el profesional.', where: ['Configuración', 'Avisos'] },
      { title: 'Revisa a qué email llega', text: 'Los avisos van al email del negocio (Configuración → Datos del negocio). Si no has puesto uno, van al email con el que entras en Tiqo.' },
    ],
    tips: [
      'Si cobras señal, el aviso llega cuando el cliente la ha pagado.',
      'Al profesional solo le avisamos si tiene acceso a la app, y solo de sus citas.',
      'Si no ves los emails, mira en la carpeta de spam y marca el remitente como seguro.',
      'Cada lunes por la mañana te llega además un informe de tu semana: citas, ingresos, quién no vino y un consejo. Lo puedes desactivar en el mismo apartado “Avisos”.',
    ],
    related: ['cancelaciones', 'calendario-y-citas'],
  },
  {
    slug: 'resenas',
    title: 'Conseguir reseñas de tus clientes',
    summary: 'Después de cada cita pedimos opinión al cliente por email. Las estrellas salen en tu página.',
    category: 'agenda',
    minutes: 2,
    goTo: { href: '/dashboard/resenas', label: 'Ir a Reseñas' },
    keywords: 'reseña resena opinion valoracion estrellas comentario review ocultar',
    steps: [
      { title: 'Se piden solas', text: 'Unas 2 horas después de cada cita, el cliente recibe un email “¿Qué tal fue?”. Toca una estrella y escribe un comentario si quiere, sin tener que entrar en su cuenta.' },
      { title: 'También desde “Mis citas”', text: 'Los clientes con cuenta pueden valorar sus citas pasadas con el botón “Valorar”.' },
      { title: 'Salen en tu página', text: 'La media y las últimas opiniones aparecen en tu página de reservas, con el nombre y la inicial del apellido del cliente.' },
      { title: 'Revísalas', text: 'En Reseñas ves todas, con el servicio y el profesional. Puedes ocultar una si es ofensiva o no tiene que ver con tu negocio.', where: ['Menú', 'Reseñas'] },
    ],
    tips: [
      'Solo se puede valorar una vez cada cita, y solo si no se canceló ni se marcó como “No vino”.',
      'Si no quieres que se pida opinión, desactívalo en Configuración → “Avisos”.',
      'Ocultar todas las críticas resta credibilidad: responder bien en persona funciona mejor.',
    ],
    related: ['avisos-nuevas-reservas', 'calendario-y-citas'],
  },
  {
    slug: 'app-movil',
    title: 'Instalar Tiqo en el móvil y recibir avisos',
    summary: 'Ten Tiqo como una app en tu pantalla de inicio y recibe una notificación con cada reserva.',
    category: 'agenda',
    minutes: 2,
    goTo: { href: '/dashboard', label: 'Ir al inicio' },
    keywords: 'app movil instalar pantalla inicio notificacion push aviso iphone android',
    steps: [
      { title: 'En Android', text: 'Abre tiqo.es en Chrome, entra en tu panel y pulsa “Instalar la app” (o en el menú ⋮, “Instalar aplicación”). Luego pulsa “Activar avisos”.' },
      { title: 'En iPhone', text: 'Abre tiqo.es en Safari, toca Compartir y elige “Añadir a pantalla de inicio”. Abre Tiqo desde el nuevo icono, entra y pulsa “Activar avisos”. En iPhone solo funciona desde el icono, no desde Safari.' },
      { title: 'Acepta el permiso', text: 'El móvil te preguntará si permites notificaciones: pulsa “Permitir”. Te llegará un aviso de prueba al momento.' },
      { title: 'Cada dispositivo por separado', text: 'Actívalo en cada móvil u ordenador donde quieras recibir avisos. Lo puedes apagar en Configuración → “Avisos” → “Notificaciones en este dispositivo”.', where: ['Configuración', 'Avisos'] },
    ],
    tips: [
      'Cada profesional con acceso a la app puede activarlo en su móvil y recibirá solo sus citas.',
      'Si los bloqueaste por error, permítelos en los ajustes del navegador para tiqo.es y vuelve a activarlos.',
      'En iPhone hace falta iOS 16.4 o posterior.',
    ],
    related: ['avisos-nuevas-reservas', 'calendario-y-citas'],
  },
  {
    slug: 'invita-y-gana',
    title: 'Invita a otro negocio y gana un mes gratis',
    summary: 'Comparte tu enlace: el otro negocio tiene 2 meses de prueba y tú un mes gratis cuando empiece a pagar.',
    category: 'agenda',
    minutes: 1,
    goTo: { href: '/dashboard/invitar', label: 'Ir a Invita y gana' },
    keywords: 'invitar recomendar referido amigo mes gratis descuento enlace compartir',
    steps: [
      { title: 'Copia tu enlace', text: 'En el menú, entra en “Invita y gana”. Ahí tienes tu enlace personal y botones para mandarlo por WhatsApp o email.', where: ['Menú', 'Invita y gana'] },
      { title: 'Ellos ganan', text: 'El negocio que se registre con tu enlace tendrá 2 meses de prueba gratis en lugar de 1.' },
      { title: 'Tú ganas', text: 'Cuando ese negocio elige un plan y paga, te regalamos un mes: se descuenta de tu próxima factura (o alarga tu prueba si aún no pagas). Te avisamos por email.' },
    ],
    tips: [
      'No hay límite: ganas un mes por cada negocio que se una y pague.',
      'En la misma página ves quién se ha unido y qué meses has ganado.',
    ],
    related: ['avisos-nuevas-reservas'],
  },
  {
    slug: 'confirmacion-whatsapp',
    title: 'Que el cliente confirme la cita desde el recordatorio',
    summary: 'El recordatorio por WhatsApp o SMS trae “Confirmo” y “Cancelo”: la agenda se actualiza sola.',
    category: 'agenda',
    minutes: 1,
    goTo: { href: '/dashboard/calendar', label: 'Ir al calendario' },
    keywords: 'whatsapp sms recordatorio confirmar confirmo cancelo responder cliente',
    steps: [
      { title: 'Le llega el recordatorio', text: 'El día antes, el cliente recibe el recordatorio por WhatsApp o SMS (plan Business) con dos botones: “Confirmo” y “Cancelo”. Por SMS puede responder 1 o 2.' },
      { title: 'Si confirma', text: 'La cita sale con un ✓ en tu calendario y la etiqueta “Confirmada por el cliente”. Sabes que viene.' },
      { title: 'Si cancela', text: 'Si está dentro de tu plazo de cancelación, la cita se cancela sola, el hueco vuelve a estar libre y te llega el aviso. Si ya es tarde, le contestamos con tu teléfono para que te llame.' },
    ],
    tips: ['Las citas sin ✓ el día antes son las que conviene confirmar con una llamada rápida.'],
    related: ['avisos-nuevas-reservas', 'cancelaciones'],
  },
  {
    slug: 'pantalla-del-local',
    title: 'Pantalla del local en una tablet',
    summary: 'Una pantalla en el mostrador con quién está ahora con cada profesional y quién va después.',
    category: 'agenda',
    minutes: 2,
    goTo: { href: '/dashboard/pantalla', label: 'Ir a Pantalla del local' },
    keywords: 'pantalla tablet television tv mostrador recepcion sala espera turno siguiente kiosko',
    steps: [
      { title: 'Actívala', text: 'En el menú, entra en “Pantalla del local” y pulsa “Activar pantalla”.', where: ['Menú', 'Pantalla del local'] },
      { title: 'Ábrela en la tablet', text: 'Copia el enlace y ábrelo en el navegador de la tablet o de un televisor con navegador. Pulsa el botón de pantalla completa (arriba a la derecha).' },
      { title: 'Listo', text: 'Se actualiza sola cada 30 segundos y la tablet no se apaga mientras está abierta. Abajo sale un QR para que los clientes que esperan reserven su próxima cita.' },
    ],
    tips: [
      'Solo muestra nombre e inicial del apellido y el servicio: nada de teléfonos ni precios.',
      'La tablet no entra en tu panel. Si la pierdes o la cambias, pulsa “Cambiar enlace” y el antiguo deja de funcionar.',
      'En iPad, para que no se bloquee, desactiva el bloqueo automático en Ajustes → Pantalla y brillo.',
    ],
    related: ['calendario-y-citas'],
  },
  {
    slug: 'programa-de-puntos',
    title: 'Programa de puntos: premia a tus clientes fieles',
    summary: 'Cada X visitas, un regalo (por ejemplo, el décimo corte gratis). Se cuenta solo.',
    category: 'agenda',
    minutes: 2,
    goTo: { href: '/dashboard/settings', label: 'Ir a Configuración' },
    keywords: 'puntos fidelidad fidelizacion tarjeta sellos premio regalo corte gratis decimo visitas',
    steps: [
      { title: 'Actívalo', text: 'En Configuración → “Programa de puntos”, enciéndelo, elige cuántas visitas hacen falta y qué gana el cliente. Pulsa “Guardar”.', where: ['Configuración', 'Programa de puntos'] },
      { title: 'Se cuenta solo', text: 'Cada cita a la que el cliente viene suma una visita. Las canceladas y las de “no vino” no cuentan. Tu página pública anuncia el programa.' },
      { title: 'El cliente lo ve', text: 'En “Mis citas” tiene su tarjeta de sellos con las visitas que lleva y lo que le falta.' },
      { title: 'Canjea el premio', text: 'Cuando lo consiga, al abrir su cita en el calendario verás “Tiene premio” con el botón “Canjear”. Al canjearlo empieza una tarjeta nueva.' },
    ],
    tips: ['Solo cuentan las citas de clientes con cuenta o creadas a su nombre: cuantas más citas pasen por Tiqo, más fiable es la tarjeta.'],
    related: ['calendario-y-citas', 'resenas'],
  },
  {
    slug: 'cancelaciones',
    title: 'Cancelaciones y política de cancelación',
    summary: 'Decide con cuánta antelación pueden cancelar tus clientes y cómo cancelar tú una cita.',
    category: 'agenda',
    minutes: 3,
    goTo: { href: '/dashboard/settings', label: 'Ir a Configuración' },
    keywords: 'cancelar cancelacion politica horas antelacion anular devolver',
    steps: [
      { title: 'Fija tu plazo', text: 'En Configuración → “Datos del negocio”, cambia “Política de cancelación (horas)” y pulsa “Guardar cambios”. Por ejemplo, 24 significa que pueden cancelar online hasta 24 horas antes.', where: ['Configuración', 'Datos del negocio'] },
      { title: 'Si cancela el cliente', text: 'Dentro del plazo, el cliente cancela él mismo desde “Mis citas”. El hueco se libera solo y te llega un email avisándote. Fuera de plazo, la web le muestra tu teléfono para que te llame.' },
      { title: 'Si cancelas tú', text: 'En Citas o en el Calendario, pulsa ⋮ → Cancelar y confirma con “Sí, cancelar”. El cliente recibe un email y, si pagó señal, se le devuelve entera.' },
    ],
    tips: [
      'Tus clientes también pueden cambiar la hora desde “Mis citas” (mismo servicio y profesional), con el mismo plazo y hasta 2 veces por cita. Te llega un email con la hora de antes y la nueva.',
      'Si un cliente no viene, usa “No presentado” en lugar de cancelar: queda registrado y, si pagó señal, no se le devuelve.',
    ],
    related: ['senal', 'calendario-y-citas'],
  },
  {
    slug: 'recordatorios',
    title: 'Confirmaciones y recordatorios automáticos',
    summary: 'Qué emails y mensajes reciben tus clientes y cuándo.',
    category: 'agenda',
    minutes: 2,
    plan: 'Pro',
    keywords: 'recordatorio email whatsapp sms aviso confirmacion mensaje automatico',
    steps: [
      { title: 'Confirmación al reservar (todos los planes)', text: 'Cada vez que se crea una cita, el cliente recibe un email con el día, la hora, el servicio, un botón para añadirla a Google Calendar y la opción de cancelar.' },
      { title: 'Recordatorio por email (Pro)', text: 'Entre 1 y 24 horas antes de la cita se envía un recordatorio automático. No tienes que hacer nada.' },
      { title: 'Recordatorio por WhatsApp o SMS (Business)', text: 'Además del email, se envía un mensaje al teléfono del cliente.' },
    ],
    tips: [
      'Para que lleguen, el cliente debe tener email o teléfono en su ficha. Cuando reserva online siempre tiene email.',
      'Si creas citas a mano, añade el teléfono del cliente para que también le lleguen los mensajes.',
    ],
    related: ['calendario-y-citas', 'planes-facturacion'],
  },
  {
    slug: 'senal',
    title: 'Cobrar una señal al reservar',
    summary: 'Pide un pago por adelantado con tarjeta para reducir las citas a las que no viene nadie.',
    category: 'agenda',
    minutes: 5,
    plan: 'Business',
    goTo: { href: '/dashboard/settings', label: 'Ir a Configuración' },
    keywords: 'señal deposito pago adelantado tarjeta stripe cobrar dinero',
    steps: [
      { title: 'Abre “Pagos y señal”', text: 'En Configuración baja hasta “Pagos y señal”.', where: ['Configuración', 'Pagos y señal'] },
      { title: 'Conecta tu cuenta de cobros', text: 'Pulsa “Conectar con Stripe” y completa los datos de tu negocio y tu cuenta bancaria. Tardas unos 5 minutos. Al terminar vuelves solo a Tiqo y verás “Cuenta de cobros activa”.' },
      { title: 'Elige el importe', text: 'En “Importe de la señal” escribe la cantidad (por ejemplo, 5) y pulsa “Guardar”. Déjalo vacío o en 0 para no pedir señal.' },
      { title: 'Así lo vive el cliente', text: 'Al confirmar la reserva paga la señal con tarjeta. Tiene 30 minutos para pagar; si no, el hueco se libera. El resto lo paga en tu local.' },
    ],
    tips: [
      'El dinero llega a tu cuenta bancaria a través de Stripe. Puedes ver los pagos con “Ver pagos en Stripe”.',
      'Si el cliente cancela dentro de tu plazo, o cancelas tú, la señal se devuelve automáticamente.',
    ],
    related: ['cancelaciones', 'planes-facturacion'],
  },

  // ── Plan y negocio ─────────────────────────────────────────
  {
    slug: 'planes-facturacion',
    title: 'Elegir plan, pagar y cancelar',
    summary: 'Cómo pasar a Pro o Business, cambiar de plan, descargar facturas o darte de baja.',
    category: 'negocio',
    minutes: 3,
    goTo: { href: '/dashboard/billing', label: 'Ir a Plan y facturación' },
    keywords: 'plan pro business precio pagar suscripcion factura cancelar baja tarjeta prueba',
    steps: [
      { title: 'Abre Plan y facturación', text: 'En el menú, dentro de “Cuenta”, o pulsando el recuadro de tu plan abajo a la izquierda.', where: ['Menú', 'Plan y facturación'] },
      { title: 'Elige un plan', text: 'Pulsa “Elegir Pro” o “Elegir Business”. Se abre la página de pago segura de Stripe; al pagar vuelves al panel con el plan activo.' },
      { title: 'Gestiona tu suscripción', text: 'Con “Gestionar suscripción y facturas” puedes cambiar de plan, actualizar la tarjeta, descargar facturas o cancelar.' },
      { title: 'Si cancelas', text: 'La cancelación tiene efecto al final del mes ya pagado. No hay permanencia.' },
    ],
    tips: [
      'Cuando termina la prueba gratis sin elegir plan, el panel se bloquea y tu página deja de aceptar reservas, pero no se borra nada.',
    ],
    related: ['estadisticas', 'varios-locales'],
  },
  {
    slug: 'estadisticas',
    title: 'Ver las estadísticas del negocio',
    summary: 'Ingresos, citas, clientes nuevos, horas punta y quién factura más.',
    category: 'negocio',
    minutes: 2,
    plan: 'Pro',
    goTo: { href: '/dashboard/stats', label: 'Ir a Estadísticas' },
    keywords: 'estadisticas ingresos ganancias informe ticket medio horas punta no presentados',
    steps: [
      { title: 'Abre Estadísticas', text: 'En el menú, entra en Estadísticas.', where: ['Menú', 'Estadísticas'] },
      { title: 'Lee los indicadores', text: 'Arriba tienes Ingresos, Citas, No presentados, Clientes nuevos y Ticket medio de los últimos 30 días, comparados con los 30 anteriores.' },
      { title: 'Analiza los detalles', text: 'Debajo verás los ingresos día a día, los servicios y profesionales que más facturan y las horas con más citas.' },
    ],
    tips: [
      'Los ingresos cuentan las citas confirmadas y completadas que ya han pasado. Marca las citas como completadas para que los números sean exactos.',
    ],
    related: ['calendario-y-citas', 'planes-facturacion'],
  },
  {
    slug: 'varios-locales',
    title: 'Gestionar varios locales',
    summary: 'Abre hasta 3 locales con una sola cuenta y cambia entre ellos.',
    category: 'negocio',
    minutes: 2,
    plan: 'Business',
    goTo: { href: '/dashboard/locations/new', label: 'Añadir un local' },
    keywords: 'local locales sucursal tienda varios cambiar',
    steps: [
      { title: 'Añade un local', text: 'Debajo del nombre de tu negocio, arriba a la izquierda, pulsa “+ Añadir otro local”. En el móvil, en “Más” → “Añadir local”.' },
      { title: 'Rellena sus datos', text: 'Escribe el nombre del local, la ciudad, el teléfono y la dirección y pulsa “Crear local”. Se crea con un horario por defecto.' },
      { title: 'Configúralo', text: 'Entrarás directamente en el local nuevo. Añade sus servicios, su equipo y revisa su horario: cada local tiene los suyos.' },
      { title: 'Cambia de local', text: 'En “Tus locales” (menú de la izquierda) pulsa el que quieras gestionar. En el móvil, dentro de “Más”.' },
    ],
    tips: ['Cada local tiene su propia página de reservas, agenda, equipo y clientes. El plan Business cubre todos.'],
    related: ['anadir-servicios', 'anadir-empleados'],
  },
  {
    slug: 'api',
    title: 'Conectar Tiqo con otras herramientas (API)',
    summary: 'Crea una clave para leer y crear citas desde tu web, tu CRM o Zapier.',
    category: 'negocio',
    minutes: 3,
    plan: 'Business',
    goTo: { href: '/dashboard/api', label: 'Ir a API' },
    keywords: 'api clave integracion zapier make crm web desarrollador',
    steps: [
      { title: 'Abre API', text: 'En el menú, dentro de “Cuenta”, entra en API.', where: ['Menú', 'API'] },
      { title: 'Crea una clave', text: 'Escribe un nombre que te ayude a recordarla (por ejemplo, Web) y pulsa “Crear clave”.' },
      { title: 'Cópiala ya', text: 'Pulsa “Copiar” y guárdala en un sitio seguro: solo se muestra una vez.' },
      { title: 'Úsala', text: 'En la misma página tienes la lista de direcciones disponibles y un ejemplo. Si una clave se filtra, revócala con el icono de la papelera.' },
    ],
    tips: ['Cada clave da acceso a las citas de ese local. No la publiques en código que vean tus clientes.'],
    related: ['varios-locales'],
  },

  // ── Empleados ──────────────────────────────────────────────
  {
    slug: 'empleado-agenda',
    title: 'Entrar como empleado y ver tu agenda',
    summary: 'Acepta la invitación de tu negocio y gestiona tus citas desde el móvil.',
    category: 'empleados',
    minutes: 2,
    keywords: 'empleado invitacion entrar agenda mis citas barbero trabajador',
    steps: [
      { title: 'Abre la invitación', text: 'Pulsa el botón “Aceptar invitación” del email (o el enlace que te haya pasado tu negocio).' },
      { title: 'Crea tu cuenta o entra', text: 'Pulsa “Crear mi cuenta” o “Ya tengo cuenta”. Usa el mismo email al que te llegó la invitación.' },
      { title: 'Acepta', text: 'Pulsa “Aceptar y ver mi agenda”. Desde ahora, cada vez que inicies sesión entrarás a tu panel.' },
      { title: 'Gestiona tus citas', text: 'En “Mi agenda” ves tu día; en “Mis citas”, la lista. Puedes crear citas en tu agenda y marcarlas como confirmadas, completadas, no presentado o canceladas.' },
    ],
    tips: ['Solo ves tus propias citas. Para cambios del negocio (precios, horarios…), habla con el propietario.'],
    related: ['calendario-y-citas'],
  },

  // ── Clientes ───────────────────────────────────────────────
  {
    slug: 'reservar-cita',
    title: 'Cómo reservar una cita',
    summary: 'Elige servicio, profesional, día y hora en menos de un minuto.',
    category: 'clientes',
    minutes: 2,
    goTo: { href: '/explorar', label: 'Buscar un negocio' },
    keywords: 'reservar cita cliente pedir hora reserva',
    steps: [
      { title: 'Entra en la página del negocio', text: 'Usa el enlace que te haya pasado el negocio o búscalo en Explorar. Pulsa “Reservar cita”.' },
      { title: 'Inicia sesión', text: 'La primera vez crea tu cuenta de cliente con tu email. Así podrás ver y cancelar tus citas.' },
      { title: 'Elige servicio y profesional', text: 'Selecciona qué quieres hacerte y con quién.' },
      { title: 'Elige día y hora', text: 'Solo verás las horas que de verdad están libres.' },
      { title: 'Confirma', text: 'Revisa el resumen y pulsa “Confirmar reserva” (o “Pagar señal” si el negocio la pide). Te llegará un email de confirmación.' },
    ],
    related: ['cancelar-cita-cliente'],
  },
  {
    slug: 'cancelar-cita-cliente',
    title: 'Cómo cancelar tu cita',
    summary: 'Cancela tú mismo desde “Mis citas” si no vas a poder ir.',
    category: 'clientes',
    minutes: 1,
    goTo: { href: '/mi-cuenta/citas', label: 'Ir a Mis citas' },
    keywords: 'cancelar cita cliente anular no puedo ir devolver señal',
    steps: [
      { title: 'Abre Mis citas', text: 'Inicia sesión y entra en “Mis citas”.', where: ['Mis citas'] },
      { title: 'Pulsa “Cancelar cita”', text: 'Aparece debajo de cada cita próxima, con el plazo que tienes para cancelar gratis.' },
      { title: 'Confirma', text: 'Pulsa “Sí, cancelar”. Si pagaste señal y estás dentro del plazo, se te devuelve automáticamente.' },
    ],
    tips: ['Si ya no estás a tiempo de cancelar online, verás el teléfono del negocio para avisarles directamente.'],
    related: ['reservar-cita'],
  },
]

export function getArticle(slug: string): HelpArticle | undefined {
  return HELP_ARTICLES.find((a) => a.slug === slug)
}
