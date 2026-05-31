import { io, type Socket } from 'socket.io-client'

// Client-side singleton connection to the real-time server.
// Call inside onMounted (browser only).
let socket: Socket | null = null

export function useSocket(): Socket {
  if (!socket) {
    const port = useRuntimeConfig().public.socketPort
    const url = `${window.location.protocol}//${window.location.hostname}:${port}`
    socket = io(url, { transports: ['websocket', 'polling'] })
  }
  return socket
}
