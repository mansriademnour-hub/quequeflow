import type { Config } from 'tailwindcss'

// Color + type tokens ported from the project's design system
// (adem/adem (2)/stitch_queueflow_admin_manager/public_service_excellence/DESIGN.md).
// Named to match the Stitch mockups' Tailwind classes so the HTML ports directly.
export default <Partial<Config>>{
  content: [
    './components/**/*.{vue,js,ts}',
    './layouts/**/*.vue',
    './pages/**/*.vue',
    './app.vue',
    './plugins/**/*.{js,ts}'
  ],
  theme: {
    extend: {
      colors: {
        surface: '#f9f9ff',
        'surface-dim': '#cfdaf1',
        'surface-bright': '#f9f9ff',
        'surface-container-lowest': '#ffffff',
        'surface-container-low': '#f0f3ff',
        'surface-container': '#e7eeff',
        'surface-container-high': '#dee8ff',
        'surface-container-highest': '#d8e3fa',
        'on-surface': '#111c2c',
        'on-surface-variant': '#43474f',
        'inverse-surface': '#263142',
        'inverse-on-surface': '#ebf1ff',
        outline: '#737780',
        'outline-variant': '#c3c6d1',
        'surface-tint': '#3a5f94',
        primary: '#001e40',
        'on-primary': '#ffffff',
        'primary-container': '#003366',
        'on-primary-container': '#799dd6',
        'inverse-primary': '#a7c8ff',
        secondary: '#105ac0',
        'on-secondary': '#ffffff',
        'secondary-container': '#6096ff',
        'on-secondary-container': '#002e6c',
        tertiary: '#181f25',
        'on-tertiary': '#ffffff',
        'tertiary-container': '#2d343a',
        'on-tertiary-container': '#959ca4',
        error: '#ba1a1a',
        'on-error': '#ffffff',
        'error-container': '#ffdad6',
        'on-error-container': '#93000a',
        // semantic success (desaturated institutional green)
        success: '#1e6b46',
        'on-success': '#ffffff',
        'success-container': '#a6f2c4',
        'on-success-container': '#00210f',
        background: '#f9f9ff',
        'on-background': '#111c2c',
        'surface-variant': '#d8e3fa',
        // fixed accent tokens (used by the Stitch mockups)
        'primary-fixed': '#d5e3ff',
        'primary-fixed-dim': '#a7c8ff',
        'on-primary-fixed': '#001b3c',
        'on-primary-fixed-variant': '#1f477b',
        'secondary-fixed': '#d8e2ff',
        'secondary-fixed-dim': '#aec6ff',
        'on-secondary-fixed': '#001a42',
        'on-secondary-fixed-variant': '#004396',
        'tertiary-fixed': '#dce3eb',
        'tertiary-fixed-dim': '#c0c7cf',
        'on-tertiary-fixed': '#151c22',
        'on-tertiary-fixed-variant': '#40484e'
      },
      fontFamily: {
        sans: ['Public Sans', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Public Sans', 'ui-sans-serif', 'sans-serif']
      },
      fontSize: {
        'display-xl': ['96px', { lineHeight: '112px', fontWeight: '700' }],
        'display-lg': ['64px', { lineHeight: '76px', fontWeight: '700' }],
        'headline-lg': ['32px', { lineHeight: '40px', fontWeight: '600' }],
        'headline-md': ['24px', { lineHeight: '32px', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '28px' }],
        'body-md': ['16px', { lineHeight: '24px' }],
        'label-lg': ['14px', { lineHeight: '20px', fontWeight: '600', letterSpacing: '0.02em' }],
        'label-sm': ['12px', { lineHeight: '16px', fontWeight: '500' }]
      },
      borderRadius: {
        sm: '0.125rem',
        DEFAULT: '0.25rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.75rem',
        full: '9999px'
      },
      spacing: {
        touch: '56px' // minimum touch target for kiosk
      }
    }
  },
  plugins: []
}
