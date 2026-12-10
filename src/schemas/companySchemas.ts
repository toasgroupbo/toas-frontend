import * as z from 'zod'

import {
  BANCOS_OPTIONS,
  BRANCH_OFFICE_OPTIONS,
  DOCUMENT_TYPE_OPTIONS,
  DOCUMENT_EXTENSION_OPTIONS
} from '@/types/api/company'

const BANCOS_VALUES = BANCOS_OPTIONS.map(b => b.value) as [string, ...string[]]
const BRANCH_OFFICE_VALUES = BRANCH_OFFICE_OPTIONS.map(b => b.value.toString()) as [string, ...string[]]
const DOCUMENT_TYPE_VALUES = DOCUMENT_TYPE_OPTIONS.map(d => d.value) as [string, ...string[]]
const DOCUMENT_EXTENSION_VALUES = DOCUMENT_EXTENSION_OPTIONS.map(d => d.value) as [string, ...string[]]

/**
 * Los inputs numericos guardan el valor como texto mientras se escribe ("1.00"), y la API devuelve
 * los decimales como string. Se acepta number o string no vacio y se convierte a number al validar.
 */
const numericInput = <T extends z.ZodType<number, any>>(schema: T, message: string) =>
  z.union([z.number(), z.string().trim().min(1, message)]).pipe(schema)

export const createCompanySchema = z
  .object({
    name: z.string().min(3, 'El nombre debe tener al menos 3 caracteres'),
    logo: z.string().min(1, 'Debe subir una imagen de logo'),
    commission_app: numericInput(
      z.coerce
        .number({ message: 'La comisión de la app debe ser un número' })
        .min(0, 'La comisión de la app debe ser mayor o igual a 0')
        .max(100, 'La comisión no puede exceder el 100%'),
      'La comisión de la app es requerida'
    ),
    commission_company: numericInput(
      z.coerce
        .number({ message: 'La comisión de la empresa debe ser un número' })
        .min(0, 'La comisión de la empresa debe ser mayor o igual a 0'),
      'La comisión de la empresa es requerida'
    ),
    hours_before_closing: numericInput(
      z.coerce.number({ message: 'Las horas deben ser un número' }).min(0, 'Las horas deben ser mayor o igual a 0'),
      'Las horas son requeridas'
    ),
    bankAccount: z.object({
      bankCode: z.enum(BANCOS_VALUES, {
        message: 'Seleccione un banco'
      }),
      account: z.string().min(8, 'El número de cuenta debe tener al menos 8 dígitos'),
      titularName: z.string().min(3, 'El nombre del titular es requerido'),
      branchOfficeId: z.number(),
      documentNumber: z.string().min(5, 'El número de documento es requerido'),
      documentType: z.enum(DOCUMENT_TYPE_VALUES, {
        message: 'Seleccione un tipo de documento'
      }),
      documentExtension: z.enum(DOCUMENT_EXTENSION_VALUES, {
        message: 'Seleccione una extensión de documento'
      })
    }),
    manager: z.object({
      email: z.string().email('Email inválido'),
      password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
      confirmPassword: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
      fullName: z.string().min(3, 'El nombre completo es requerido'),
      ci: z.string().min(5, 'El CI debe tener al menos 5 dígitos'),
      phone: z.string().min(8, 'El teléfono debe tener al menos 8 dígitos')
    })
  })
  .refine(data => data.manager.password === data.manager.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['manager', 'confirmPassword']
  })

export const updateCompanySchema = z
  .object({
    name: z.string().min(3, 'El nombre debe tener al menos 3 caracteres'),
    logo: z.string().min(1, 'Debe subir una imagen de logo'),
    commission_app: numericInput(
      z.coerce
        .number({ message: 'La comisión de la app debe ser un número' })
        .min(0, 'La comisión de la app debe ser mayor o igual a 0')
        .max(100, 'La comisión no puede exceder el 100%'),
      'La comisión de la app es requerida'
    ),
    commission_company: numericInput(
      z.coerce
        .number({ message: 'La comisión de la empresa debe ser un número' })
        .min(0, 'La comisión de la empresa debe ser mayor o igual a 0'),
      'La comisión de la empresa es requerida'
    ),
    hours_before_closing: numericInput(
      z.coerce.number({ message: 'Las horas deben ser un número' }).min(0, 'Las horas deben ser mayor o igual a 0'),
      'Las horas son requeridas'
    ),
    bankAccount: z.object({
      bankCode: z.enum(BANCOS_VALUES, {
        message: 'Seleccione un banco'
      }),
      account: z.string().min(8, 'El número de cuenta debe tener al menos 8 dígitos'),
      titularName: z.string().min(3, 'El nombre del titular es requerido'),
      branchOfficeId: z.number(),
      documentNumber: z.string().min(5, 'El número de documento es requerido'),
      documentType: z.enum(DOCUMENT_TYPE_VALUES, {
        message: 'Seleccione un tipo de documento'
      }),
      documentExtension: z.enum(DOCUMENT_EXTENSION_VALUES, {
        message: 'Seleccione una extensión de documento'
      })
    }),
    admin: z.object({
      email: z.string().email('Email inválido'),
      fullName: z.string().min(3, 'El nombre completo es requerido'),
      ci: z.string().min(5, 'El CI debe tener al menos 5 dígitos'),
      phone: z.string().min(8, 'El teléfono debe tener al menos 8 dígitos')
    }),
    newPassword: z.string().optional(),
    confirmPassword: z.string().optional()
  })
  .refine(
    data => {
      if (data.newPassword || data.confirmPassword) {
        return data.newPassword === data.confirmPassword
      }

      return true
    },
    {
      message: 'Las contraseñas no coinciden',
      path: ['confirmPassword']
    }
  )
  .refine(
    data => {
      if (data.newPassword && data.newPassword.length < 6) {
        return false
      }

      return true
    },
    {
      message: 'La contraseña debe tener al menos 6 caracteres',
      path: ['newPassword']
    }
  )

/** Lo que vive en el formulario mientras se escribe (los numericos pueden ser string). */
export type CreateCompanyFormInput = z.input<typeof createCompanySchema>
export type UpdateCompanyFormInput = z.input<typeof updateCompanySchema>

/** Lo que llega al submit, ya validado y con los numericos convertidos a number. */
export type CreateCompanyFormData = z.output<typeof createCompanySchema>
export type UpdateCompanyFormData = z.output<typeof updateCompanySchema>
