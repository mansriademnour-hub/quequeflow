// Canonical domain constants — mirrors the student's React `types.ts` enums,
// extended for the persisted/real-time system. Pure TS (no Nuxt imports) so it
// can be imported by the server, the client, and the Prisma seed (via tsx).

export const TICKET_STATUS = {
  WAITING: 'waiting',
  CALLED: 'called',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  ABSENT: 'absent',
  ABANDONED: 'abandoned'
} as const
export type TicketStatus = (typeof TICKET_STATUS)[keyof typeof TICKET_STATUS]

export const TICKET_STATUS_LABEL_FR: Record<TicketStatus, string> = {
  waiting: 'En attente',
  called: 'Appelé',
  in_progress: 'En cours',
  completed: 'Clôturé',
  absent: 'Absent',
  abandoned: 'Abandonné'
}

export const COUNTER_STATUS = {
  CLOSED: 'closed',
  OPEN: 'open',
  BUSY: 'busy',
  PAUSE: 'pause'
} as const
export type CounterStatus = (typeof COUNTER_STATUS)[keyof typeof COUNTER_STATUS]

export const COUNTER_STATUS_LABEL_FR: Record<CounterStatus, string> = {
  closed: 'Fermé',
  open: 'Ouvert',
  busy: 'Occupé',
  pause: 'Pause'
}

export const SESSION_STATUS = {
  EN_SERVICE: 'en_service',
  EN_PAUSE: 'en_pause',
  DECONNECTE: 'deconnecte'
} as const
export type SessionStatus = (typeof SESSION_STATUS)[keyof typeof SESSION_STATUS]

export const ROLE = {
  ADMIN: 'admin',
  SUPERVISOR: 'supervisor',
  AGENT: 'agent'
} as const
export type Role = (typeof ROLE)[keyof typeof ROLE]

// 6 services from the student's prototype. `code` = ticket prefix letter.
// `icon` = Material Symbols Outlined name (the Stitch mockups' icon set).
export interface ServiceSeed {
  code: string
  name: string // FR canonical
  nameEn: string
  nameAr: string
  description: string // FR canonical
  descriptionEn: string
  descriptionAr: string
  icon: string
  estDurationMin: number
}

export const SERVICES: ServiceSeed[] = [
  { code: 'E', name: 'État Civil', nameEn: 'Civil Registry', nameAr: 'الحالة المدنية', description: 'Naissances, mariages, décès', descriptionEn: 'Births, marriages, deaths', descriptionAr: 'الولادات والزواج والوفيات', icon: 'how_to_reg', estDurationMin: 10 },
  { code: 'P', name: 'Passeports', nameEn: 'Passports', nameAr: 'جوازات السفر', description: 'Biométrie et titres de voyage', descriptionEn: 'Biometrics and travel documents', descriptionAr: 'البيومترية ووثائق السفر', icon: 'travel_explore', estDurationMin: 15 },
  { code: 'I', name: "Cartes d'Identité", nameEn: 'National ID Cards', nameAr: 'بطاقات التعريف الوطنية', description: 'Première demande ou renouvellement', descriptionEn: 'First application or renewal', descriptionAr: 'طلب أول أو تجديد', icon: 'badge', estDurationMin: 12 },
  { code: 'S', name: 'Social', nameEn: 'Social Services', nameAr: 'الشؤون الاجتماعية', description: 'Aides et accompagnement', descriptionEn: 'Assistance and support', descriptionAr: 'المساعدات والمواكبة', icon: 'volunteer_activism', estDurationMin: 20 },
  { code: 'R', name: 'Étrangers', nameEn: 'Foreign Nationals', nameAr: 'شؤون الأجانب', description: 'Titres de séjour', descriptionEn: 'Residence permits', descriptionAr: 'بطاقات الإقامة', icon: 'public', estDurationMin: 18 },
  { code: 'L', name: 'Logement', nameEn: 'Housing', nameAr: 'السكن', description: 'Demande de logement social', descriptionEn: 'Social housing application', descriptionAr: 'طلب السكن الاجتماعي', icon: 'home', estDurationMin: 15 }
]

// Socket.io room for the single demo establishment.
export const ESTABLISHMENT_ROOM = 'establishment:1'

// Wait-time threshold (minutes) above which a service raises a supervisor alert.
export const WAIT_ALERT_THRESHOLD_MIN = 20
