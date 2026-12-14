import type { VerticalMenuDataType } from '@/types/menuTypes'
import type { Permission } from '@/types/api/auth'

const hasPermission = (userPermissions: Permission[], resource: string, action: string): boolean => {
  return userPermissions.some(perm => perm.resourse === resource && perm.permissions.includes(action))
}

export const filterMenuByRole = (
  menuItems: VerticalMenuDataType[],
  userRole: string,
  isImpersonating: boolean = false,
  hasCompany: boolean = false,
  userPermissions: Permission[] = [],
  isStaticRole: boolean = true
): VerticalMenuDataType[] => {
  return menuItems.filter((item: any) => {
    if (item.label === 'Inicio') {
      const cashierRoles = ['CASHIER', 'CASHIER_TRIPS', 'CASHIER_SELLER', 'CASHIER_OWNER']

      if (cashierRoles.includes(userRole)) {
        return false
      }

      return true
    }

    if (isStaticRole) {
      if (userRole === 'SUPER_ADMIN' || userRole === 'SUPERADMIN') {
        const adminMenus = [
          'MÓDULO ADMINISTRACIÓN',
          'Empresas',
          'Administradores',
          'Roles',
          'REPORTES GLOBALES',
          'Reporte de Depósitos',
          'Reporte de Comisiones por Salidas',
          'Reporte de Comisiones Empresa',
          'Reporte de Usuarios',
          'Usuarios de Aplicación',
          'Finanzas',
          'CONFIGURACIÓN',
          'Configuraciones y términos de uso',
          'Configuración App',
          'Lugares'
        ]

        if (isImpersonating) {
          const excludeWhenImpersonating = ['Venta de Tickets', 'Arqueo de Caja', 'OPERACIONES']

          if (excludeWhenImpersonating.includes(item.label)) {
            return false
          }

          return true
        }

        return adminMenus.includes(item.label)
      }

      if (userRole === 'ADMIN_APLICACION') {
        const adminOnlyMenus = [
          'MÓDULO ADMINISTRACIÓN',
          'Empresas',
          'Administradores',
          'Roles',
          'REPORTES GLOBALES',
          'Reporte de Depósitos',
          'Reporte de Comisiones por Salidas',
          'Reporte de Comisiones Empresa',
          'Reporte de Usuarios',
          'Usuarios de Aplicación'
        ]

        return adminOnlyMenus.includes(item.label)
      }

      if (userRole === 'CASHIER') {
        const cashierMenus = ['OPERACIONES', 'Venta de Tickets', 'Arqueo de Caja', 'Viajes']

        return cashierMenus.includes(item.label)
      }

      if (userRole === 'CASHIER_TRIPS') {
        const cashierTripsMenus = ['OPERACIONES', 'Viajes']

        return cashierTripsMenus.includes(item.label)
      }

      if (userRole === 'CASHIER_SELLER') {
        const cashierSellerMenus = ['OPERACIONES', 'Venta de Tickets', 'Arqueo de Caja', 'Viajes']

        return cashierSellerMenus.includes(item.label)
      }

      if (userRole === 'CASHIER_OWNER') {
        const cashierOwnerMenus = ['GESTIÓN DE EMPRESA', 'Viajes']

        return cashierOwnerMenus.includes(item.label)
      }

      if (userRole === 'ADMIN_EMPRESA' || userRole === 'COMPANY_ADMIN') {
        const empresaMenus = [
          'GESTIÓN DE EMPRESA',
          'Reporte de Comisiones por Salidas',
          'Ventas',
          'Buses',
          'Rutas',
          'Dueños',
          'Cajeros',
          'Oficinas',
          'Viajes'
        ]

        return empresaMenus.includes(item.label)
      }

      return false
    }

    if (!isStaticRole) {
      const resourceMenuMap: Record<string, string> = {
        COMPANY: 'Empresas',
        USER: 'Administradores',
        ROL: 'Roles',
        CUSTOMER: 'Usuarios de Aplicación',
        BUS: 'Buses',
        ROUTE: 'Rutas',
        OWNER: 'Dueños',
        CASHIER: 'Cajeros',
        TICKET: 'Venta de Tickets',
        OFFICE: 'Oficinas'
      }

      const sectionToResourcesMap: Record<string, string[]> = {
        'MÓDULO ADMINISTRACIÓN': ['COMPANY', 'USER', 'ROL'],
        'GESTIÓN DE EMPRESA': ['BUS', 'ROUTE', 'OWNER', 'CASHIER', 'OFFICE'],
        OPERACIONES: ['TRAVEL', 'TICKET']
      }

      const companyMenus = ['GESTIÓN DE EMPRESA', 'Buses', 'Rutas', 'Dueños', 'Cajeros', 'Oficinas', 'Viajes']
      const operationsMenus = ['OPERACIONES', 'Venta de Tickets', 'Arqueo de Caja', 'Salidas']

      if (!hasCompany && !isImpersonating) {
        if (companyMenus.includes(item.label)) {
          return false
        }
      }

      if (item.label === 'OPERACIONES' || item.label === 'Salidas') {
        return isImpersonating
      }

      // Caso especial: Viajes usa TRAVEL con permiso READ
      if (item.label === 'Viajes') {
        return hasPermission(userPermissions, 'TRAVEL', 'READ')
      }

      // Finanzas usa el recurso REPORT (no COMPANY)
      if (item.label === 'Finanzas') {
        return hasPermission(userPermissions, 'REPORT', 'READ_ADMIN')
      }

      // Ventas por cajero usa REPORT + READ_COMPANY
      if (item.label === 'Ventas') {
        return hasPermission(userPermissions, 'REPORT', 'READ_COMPANY')
      }

      if (item.isSection) {
        const sectionLabel = item.label

        if (sectionLabel === 'OPERACIONES') {
          return isImpersonating
        }

        const resourcesInSection = sectionToResourcesMap[sectionLabel]

        if (resourcesInSection) {
          return resourcesInSection.some(resource => hasPermission(userPermissions, resource, 'READ'))
        }

        return false
      }

      for (const [resource, menuLabel] of Object.entries(resourceMenuMap)) {
        if (item.label === menuLabel) {
          return hasPermission(userPermissions, resource, 'READ')
        }
      }

      const reportLabels = [
        'Reporte de Depósitos',
        'Reporte de Comisiones por Salidas',
        'Reporte de Usuarios',
        'REPORTES GLOBALES'
      ]

      if (reportLabels.includes(item.label) || item.label?.startsWith('Reporte')) {
        return false
      }

      if (item.label === 'Términos de Uso' || item.label === 'CONFIGURACIÓN') {
        return false
      }

      return false
    }

    return false
  }).map(item => {
    // Transformar label para CASHIER_OWNER
    if (userRole === 'CASHIER_OWNER' && item.label === 'Viajes') {
      return { ...item, label: 'Viajes y Depósitos' }
    }

    return item
  })
}
