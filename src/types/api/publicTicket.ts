/** Oficina de origen o destino tal como la muestra la consulta pública. */
export interface PublicTicketOffice {
  officeName: string | null
  address: string | null
  placeName: string | null
}

export interface PublicTicketTravel {
  companyName: string
  origin: PublicTicketOffice
  destination: PublicTicketOffice

  /** Horario actual del viaje, en UTC: si se reprogramó, viene el nuevo. */
  departureTime: string
  arrivalTime: string
  lane: number | null
  status: 'active' | 'closed' | 'cancelled'
}

export interface PublicTicketSeat {
  seatNumber: string

  /** `ci` llega enmascarado: solo los últimos 3 dígitos. */
  passenger: { name: string; ci: string } | null
}

/** GET /api/public/tickets/:token — no pide sesión. */
export interface PublicTicket {
  ticketNumber: string
  status: 'valid' | 'cancelled'
  cancelledAt: string | null

  /** Hasta cuándo responde el link, o `null` si el viaje sigue abierto. */
  availableUntil: string | null
  travel: PublicTicketTravel
  seats: PublicTicketSeat[]
}
