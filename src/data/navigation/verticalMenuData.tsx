// Type Imports
import type { VerticalMenuDataType } from '@/types/menuTypes'

const verticalMenuData = (): VerticalMenuDataType[] => [
  //INICIO

  {
    label: 'Inicio',
    icon: 'tabler-home',
    href: '/home'
  },

  //MENÚS ADMINISTRATIVOS

  {
    isSection: true,
    label: 'MÓDULO ADMINISTRACIÓN'
  },
  {
    label: 'Empresas',
    icon: 'tabler-building',
    href: '/companies/list'
  },
  {
    label: 'Administradores',
    icon: 'tabler-users',
    href: '/usuarios/list'
  },
  {
    label: 'Roles',
    icon: 'tabler-shield',
    href: '/roles/list'
  },
  {
    label: 'Lugares',
    icon: 'tabler-map-pin',
    href: '/lugares/list'
  },

  //REPORTES GLOBALES

  {
    isSection: true,
    label: 'REPORTES GLOBALES'
  },
  {
    label: 'Reporte de Depósitos',
    icon: 'tabler-report-money',
    href: '/reportes/depositos'
  },
  {
    label: 'Reporte de Comisiones por Salidas',
    icon: 'tabler-chart-line',
    href: '/reportes/comisiones'
  },
  {
    label: 'Reporte de Comisiones Empresa',
    icon: 'tabler-building-bank',
    href: '/reportes/comisiones-empresa'
  },

  /* {
    label: 'Reporte de Usuarios',
    icon: 'tabler-users-group',
    href: '/reportes/usuarios'
  }, */
  {
    label: 'Usuarios de Aplicación',
    icon: 'tabler-user-check',
    href: '/clientes/list',
    permission: {
      resource: 'CUSTOMER',
      action: 'READ'
    }
  },
  {
    label: 'Finanzas',
    icon: 'tabler-cash-banknote',
    href: '/reportes/finanzas',
    permission: {
      resource: 'REPORT',
      action: 'READ_ADMIN'
    }
  },

  //  GESTIÓN DE EMPRESA

  {
    isSection: true,
    label: 'GESTIÓN DE EMPRESA'
  },
  {
    label: 'Dueños',
    icon: 'tabler-user-star',
    href: '/duenos/list'
  },
  {
    label: 'Buses',
    icon: 'tabler-bus',
    href: '/buses/list'
  },
  {
    label: 'Oficinas',
    icon: 'tabler-building',
    href: '/oficinas/list',
    permission: {
      resource: 'OFFICE',
      action: 'READ'
    }
  },
  {
    label: 'Rutas',
    icon: 'tabler-route',
    href: '/rutas/list',

    permission: {
      resource: 'ROUTE',
      action: 'READ'
    }
  },
  {
    label: 'Viajes',
    icon: 'tabler-road',
    href: '/viajes/list',
    permission: {
      resource: 'TRAVEL',
      action: 'READ'
    }
  },

  {
    label: 'Cajeros',
    icon: 'tabler-cash',
    href: '/cajeros/list'
  },
  {
    label: 'Ventas',
    icon: 'tabler-receipt',
    href: '/reportes/ventas',
    permission: {
      resource: 'REPORT',
      action: 'READ_COMPANY'
    }
  },

  //OPERACIONES

  {
    isSection: true,
    label: 'OPERACIONES'
  },
  {
    label: 'Venta de Tickets',
    icon: 'tabler-ticket',
    href: '/tickets/list',
    permission: {
      resource: 'TICKET',
      action: 'READ'
    }
  },

  /*  {
    label: 'Arqueo de Caja',
    icon: 'tabler-calculator',
    href: '/arqueo/list'
  }, */

  //  CONFIGURACIÓN

  {
    isSection: true,
    label: 'CONFIGURACIÓN'
  },
  {
    label: 'Configuraciones y términos de uso',
    icon: 'tabler-file-text',
    href: '/terminos'
  },
  {
    label: 'Configuración App',
    icon: 'tabler-settings',
    href: '/configuracion-app'
  }
]

export default verticalMenuData
