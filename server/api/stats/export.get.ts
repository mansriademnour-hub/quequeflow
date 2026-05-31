// GET /api/stats/export?format=csv|pdf&period=&service=&counter=
//  csv → ticket list for the period (papaparse)
//  pdf → branded summary report (jsPDF)
import Papa from 'papaparse'
import { jsPDF } from 'jspdf'
import { TICKET_STATUS, TICKET_STATUS_LABEL_FR } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const r = parseStatsRange(event)
  const format = String(getQuery(event).format ?? 'csv')

  const tickets = await prisma.ticket.findMany({
    where: ticketWhere(r, r.from, r.to),
    orderBy: { createdAt: 'asc' },
    include: {
      service: { select: { name: true } },
      counter: { select: { label: true } },
      agent: { select: { name: true } }
    }
  })

  const fmt = (d: Date | null) => (d ? new Date(d).toLocaleString('fr-FR') : '')

  if (format === 'pdf') {
    const doc = new jsPDF()
    const completed = tickets.filter((t) => t.status === TICKET_STATUS.COMPLETED).length
    const absent = tickets.filter((t) => t.status === TICKET_STATUS.ABSENT).length

    doc.setFontSize(18)
    doc.text('QueueFlow — Rapport d’activité', 14, 20)
    doc.setFontSize(11)
    doc.text(`Période : ${r.from.toLocaleDateString('fr-FR')} → ${r.to.toLocaleDateString('fr-FR')}`, 14, 30)
    doc.text(`Ministère de l'Intérieur — Système de Gestion d'Attente`, 14, 36)

    doc.setFontSize(13)
    doc.text('Indicateurs', 14, 50)
    doc.setFontSize(11)
    doc.text(`Total tickets : ${tickets.length}`, 18, 58)
    doc.text(`Clôturés : ${completed}`, 18, 65)
    doc.text(`Absences : ${absent}`, 18, 72)

    // volume by service
    const byService = new Map<string, number>()
    for (const t of tickets) byService.set(t.service?.name ?? '—', (byService.get(t.service?.name ?? '—') ?? 0) + 1)
    doc.setFontSize(13)
    doc.text('Volume par service', 14, 86)
    doc.setFontSize(11)
    let y = 94
    for (const [name, count] of [...byService.entries()].sort((a, b) => b[1] - a[1])) {
      doc.text(`${name} : ${count}`, 18, y)
      y += 7
    }

    setResponseHeader(event, 'content-type', 'application/pdf')
    setResponseHeader(event, 'content-disposition', 'attachment; filename="rapport-queueflow.pdf"')
    return Buffer.from(doc.output('arraybuffer'))
  }

  // CSV (default)
  const rows = tickets.map((t) => ({
    Numero: t.number,
    Service: t.service?.name ?? '',
    Statut: TICKET_STATUS_LABEL_FR[t.status as keyof typeof TICKET_STATUS_LABEL_FR] ?? t.status,
    Prioritaire: t.priority ? 'Oui' : 'Non',
    Cree: fmt(t.createdAt),
    Appele: fmt(t.calledAt),
    Cloture: fmt(t.completedAt),
    Guichet: t.counter?.label ?? '',
    Agent: t.agent?.name ?? ''
  }))
  setResponseHeader(event, 'content-type', 'text/csv; charset=utf-8')
  setResponseHeader(event, 'content-disposition', 'attachment; filename="tickets-queueflow.csv"')
  return Papa.unparse(rows)
})
