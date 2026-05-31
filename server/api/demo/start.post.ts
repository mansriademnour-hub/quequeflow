// POST /api/demo/start — begin the hands-free demo traffic generator.
export default defineEventHandler(() => {
  startDemo()
  return { running: true }
})
