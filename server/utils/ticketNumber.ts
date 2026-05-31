// Generates a ticket number: <service code><daily 3-digit sequence>, e.g. "P042".
// The sequence resets each day and is independent per service.
// Auto-imported by Nitro (server/utils).
export async function generateTicketNumber(serviceCode: string): Promise<string> {
  const startOfDay = new Date()
  startOfDay.setHours(0, 0, 0, 0)

  const todayCount = await prisma.ticket.count({
    where: {
      createdAt: { gte: startOfDay },
      service: { code: serviceCode }
    }
  })

  return `${serviceCode}${String(todayCount + 1).padStart(3, '0')}`
}
