// Broadcast a real-time event to all connected screens (kiosk/display/agent/supervisor).
// Auto-imported by Nitro (server/utils). No-op if the socket server isn't up yet.
import type { Server } from 'socket.io'
import { ESTABLISHMENT_ROOM } from '~/shared/constants'

export function broadcast(event: string, payload: unknown) {
  const io = (globalThis as unknown as { __qfio?: Server }).__qfio
  io?.to(ESTABLISHMENT_ROOM).emit(event, payload)
}
