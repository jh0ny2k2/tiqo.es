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
    related: ['anadir-servicios', 'calendario-y-citas'],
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
      'Marca las citas como “Completada”: así las estadísticas reflejan tus ingresos reales.',
      'No puedes poner dos citas a la misma hora al mismo profesional: el sistema lo impide.',
    ],
    related: ['cancelaciones', 'recordatorios'],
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
