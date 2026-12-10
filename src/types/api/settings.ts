/** Fecha (ISO) de la última actualización de cada parámetro. Un campo nunca actualizado no aparece. */
export type SettingsUpdatedFields = Partial<
  Record<
    | 'contact_phone'
    | 'purchase_attempts'
    | 'purchase_lock_minutes'
    | 'wallet_validity_days'
    | 'terminos_y_condiciones'
    | 'politicas_de_privacidad',
    string
  >
>

export interface Settings {
  id: number
  terminos_y_condiciones: string | null
  politicas_de_privacidad: string | null

  /** Nro. de celular que la app muestra en "Contáctanos". `null` hasta que se cargue. */
  contact_phone: string | null

  /** Intentos de compra (reserva) permitidos antes de bloquear al cliente. */
  purchase_attempts: number

  /** Minutos de bloqueo al agotar los intentos. */
  purchase_lock_minutes: number

  /** Días de vigencia de cada carga de saldo en la billetera. */
  wallet_validity_days: number
  updatedFields: SettingsUpdatedFields
  createdAt: string
}

export interface UpdateSettingsDto {
  terminos_y_condiciones?: string
  politicas_de_privacidad?: string
  contact_phone?: string
  purchase_attempts?: number
  purchase_lock_minutes?: number
  wallet_validity_days?: number
}
