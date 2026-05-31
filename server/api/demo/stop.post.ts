// POST /api/demo/stop — stop the demo traffic generator.
export default defineEventHandler(() => {
  stopDemo()
  return { running: false }
})
