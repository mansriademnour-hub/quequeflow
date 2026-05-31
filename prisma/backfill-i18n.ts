// Non-destructive backfill for an EXISTING dev.db — brings it in line with the
// latest seed without a destructive reseed. Fills the EN/AR columns for the 6
// canonical services (matched by code) and the 3 seeded announcements (matched by
// their FR message text), and syncs the staff display names (matched by username).
// It NEVER deletes and only updates rows it can match, so a test row like the
// operator's "bilell" service is left untouched (loc() falls back to its FR value).
// Idempotent. Passwords/usernames/roles are not touched.
//
//   npx tsx prisma/backfill-i18n.ts
import { PrismaClient } from '@prisma/client'
import { SERVICES } from '../shared/constants'

const prisma = new PrismaClient()

// Staff display names (Algerian) — keyed by the fixed usernames.
const STAFF_NAMES: Record<string, string> = {
  admin: 'Sofiane Mansouri',
  superviseur: 'Amine Belkacem',
  agent1: 'Lamia Bouzid',
  agent2: 'Yacine Haddad',
  agent3: 'Nadia Cherif',
  agent4: 'Karim Khelifi'
}

const ANNOUNCEMENTS: { message: string; messageEn: string; messageAr: string }[] = [
  {
    message: 'Le service État Civil ferme exceptionnellement à 16h30 ce vendredi.',
    messageEn: 'The Civil Registry service will close exceptionally at 4:30 PM this Friday.',
    messageAr: 'ستُغلق خدمة الحالة المدنية استثنائيًا في الساعة 4:30 مساءً هذا الجمعة.'
  },
  {
    message: 'Privilégiez les démarches en ligne sur le portail officiel pour gagner du temps.',
    messageEn: 'Prefer online procedures on the official portal to save time.',
    messageAr: 'يُفضَّل إنجاز المعاملات عبر البوابة الرسمية على الإنترنت لتوفير الوقت.'
  },
  {
    message: 'Pensez à préparer vos pièces justificatives avant votre passage au guichet.',
    messageEn: 'Remember to prepare your supporting documents before coming to the counter.',
    messageAr: 'يُرجى تحضير وثائقكم الثبوتية قبل التوجه إلى الشباك.'
  }
]

async function main() {
  let svcUpdated = 0
  for (const s of SERVICES) {
    const res = await prisma.service.updateMany({
      where: { code: s.code },
      data: {
        nameEn: s.nameEn,
        nameAr: s.nameAr,
        descriptionEn: s.descriptionEn,
        descriptionAr: s.descriptionAr
      }
    })
    svcUpdated += res.count
  }

  let annUpdated = 0
  for (const a of ANNOUNCEMENTS) {
    const res = await prisma.announcement.updateMany({
      where: { message: a.message },
      data: { messageEn: a.messageEn, messageAr: a.messageAr }
    })
    annUpdated += res.count
  }

  // Sync staff display names (by username; passwords/roles untouched).
  let staffUpdated = 0
  for (const [username, name] of Object.entries(STAFF_NAMES)) {
    const res = await prisma.user.updateMany({ where: { username }, data: { name } })
    staffUpdated += res.count
  }

  console.log('backfill complete:', {
    servicesMatched: svcUpdated,
    announcementsMatched: annUpdated,
    staffRenamed: staffUpdated
  })
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
