// GET /api/demo/status — is the demo generator running?
export default defineEventHandler(() => ({ running: isDemoRunning() }))
