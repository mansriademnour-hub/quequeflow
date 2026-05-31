// Real-time server: a standard Socket.io server on its own port, running inside
// the Nitro process. The `io` instance is stored on globalThis so API routes can
// broadcast after a DB write (see server/utils/realtime.ts). All clients join one
// room (single demo establishment).
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { ESTABLISHMENT_ROOM } from '~/shared/constants'

export default defineNitroPlugin((nitroApp) => {
  const g = globalThis as unknown as { __qfio?: Server }
  if (g.__qfio) return // guard against double-init on HMR reloads

  const port = Number(process.env.SOCKET_PORT || 4501)
  const httpServer = createServer()
  const io = new Server(httpServer, { cors: { origin: '*', methods: ['GET', 'POST'] } })

  io.on('connection', (socket) => {
    socket.join(ESTABLISHMENT_ROOM)
  })

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[socket.io] port ${port} already in use — restart the dev server if real-time stalls`)
    } else {
      console.error('[socket.io] server error', err)
    }
  })

  httpServer.listen(port, () => console.log(`[socket.io] real-time server listening on :${port}`))
  g.__qfio = io

  // Release the port cleanly on shutdown/reload.
  nitroApp.hooks.hookOnce('close', () => {
    io.close()
    httpServer.close()
    g.__qfio = undefined
  })
})
