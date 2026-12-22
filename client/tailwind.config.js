/** @type {import('tailwindcss').Config} */
// Tokens extraídos del diseño "DASHBOARD NOMINA NETTPLUS" (Figma · Alta Fidelidad)
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Hanken Grotesk"', 'Inter', '"Segoe UI"', 'sans-serif'],
      },
      colors: {
        nettplus: {
          // Marca
          navy: '#0A2A8F', // sidebar, header, tarjetas destacadas
          deep: '#001763', // títulos, texto fuerte, superficies sobre navy
          primary: '#0033D3', // botón principal, enlaces, acentos
          blue: '#1F4BFF', // azul brillante (iconos, checkboxes)
          indigo: '#3F56B9',
          lime: '#B9F612', // acento "The Power of Fiber"
          'on-lime': '#141F00',
          white: '#FFFFFF',
          // Superficies
          surface: '#FAF8FF', // fondo de página / inputs login
          'surface-low': '#F2F3FF', // inputs, cabecera de tabla, filas alternas
          'surface-container': '#EAEDFF', // botones secundarios, chips
          'surface-high': '#E2E7FF', // fondos de icono
          ice: '#EAEDFF',
          border: '#DAE2FD',
          // Texto
          ink: '#131B2E', // texto principal
          muted: '#444652', // texto secundario
          outline: '#757684', // placeholders / iconos
          // Sobre navy
          'on-navy': '#DBDEFF',
          'on-navy-muted': '#BAC3FF',
          'on-navy-label': '#8399FF',
          // Estados
          red: '#BA1A1A',
          'red-container': '#FFDAD6',
          'on-red-container': '#93000A',
          amber: '#F59E0B',
        },
      },
      fontSize: {
        label: ['11px', { lineHeight: '16px', letterSpacing: '0.55px' }],
        caption: ['12px', { lineHeight: '16px' }],
        'body-sm': ['13px', { lineHeight: '18px', letterSpacing: '0.13px' }],
        body: ['14px', { lineHeight: '20px' }],
        title: ['16px', { lineHeight: '24px', letterSpacing: '-0.08px' }],
        h3: ['20px', { lineHeight: '28px', letterSpacing: '-0.2px' }],
        h2: ['24px', { lineHeight: '32px', letterSpacing: '-0.36px' }],
        display: ['36px', { lineHeight: '44px', letterSpacing: '-0.9px' }],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(19, 27, 46, 0.04), 0 4px 16px rgba(0, 23, 99, 0.06)',
        card: '0 1px 2px rgba(19, 27, 46, 0.04), 0 4px 16px rgba(0, 23, 99, 0.06)',
        button: '0 4px 12px rgba(0, 51, 211, 0.25)',
        lime: '0 4px 14px rgba(185, 246, 18, 0.35)',
        modal: '0 24px 64px rgba(0, 23, 99, 0.28)',
      },
      borderRadius: {
        xl: '12px',
      },
    },
  },
  plugins: [],
};
