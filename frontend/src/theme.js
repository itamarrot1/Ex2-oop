import { createTheme } from '@mui/material';

/**
 * App-wide design system, in a light and a dark version.
 *
 * Principles:
 *  - One accent color (indigo). Other colors are used only to signal status
 *    (success / warning / error), never for decoration.
 *  - Flat surfaces: cards have a thin border, no shadows or gradients.
 *  - Components get their look from here, so pages never hard-code colors —
 *    that's what lets the whole app switch to dark mode in one place.
 */
const palettes = {
  light: {
    primary: { main: '#4F46E5', light: '#EEF2FF', dark: '#4338CA', contrastText: '#FFFFFF' },
    success: { main: '#059669' },
    warning: { main: '#D97706' },
    error: { main: '#DC2626' },
    background: { default: '#F8FAFC', paper: '#FFFFFF' },
    text: { primary: '#0F172A', secondary: '#64748B' },
    divider: '#E2E8F0',
  },
  dark: {
    // Lighter indigo so it stays readable on dark backgrounds
    primary: { main: '#818CF8', light: 'rgba(129, 140, 248, 0.16)', dark: '#6366F1', contrastText: '#0B1120' },
    success: { main: '#34D399' },
    warning: { main: '#FBBF24' },
    error: { main: '#F87171' },
    background: { default: '#0B1120', paper: '#111827' },
    text: { primary: '#E5E7EB', secondary: '#94A3B8' },
    divider: '#1F2937',
  },
};

export function getTheme(mode) {
  return createTheme({
    palette: { mode, ...palettes[mode] },
    typography: {
      fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      h4: { fontSize: '1.625rem', fontWeight: 700, letterSpacing: -0.3 },
      h5: { fontSize: '1.25rem', fontWeight: 600 },
      h6: { fontSize: '1.0625rem', fontWeight: 600 },
      subtitle1: { fontWeight: 600 },
      subtitle2: { fontWeight: 600 },
      overline: { fontWeight: 600, letterSpacing: 0.8, lineHeight: 1.6 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    shape: { borderRadius: 10 },
    components: {
      MuiCssBaseline: {
        // Native controls (scrollbars, date pickers) follow the mode too
        styleOverrides: { html: { colorScheme: mode } },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { borderRadius: 8 } },
      },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: ({ theme }) => ({ border: `1px solid ${theme.palette.divider}`, borderRadius: 12 }),
        },
      },
      MuiPaper: {
        styleOverrides: { root: { backgroundImage: 'none' } },
      },
      MuiDialog: {
        defaultProps: { fullWidth: true },
        styleOverrides: { paper: { borderRadius: 12 } },
      },
      MuiDialogTitle: {
        styleOverrides: { root: { fontSize: '1.125rem', fontWeight: 600 } },
      },
      MuiDialogActions: {
        styleOverrides: { root: { padding: '12px 24px 20px' } },
      },
      MuiChip: {
        defaultProps: { size: 'small' },
        styleOverrides: { root: { borderRadius: 6, fontWeight: 500 } },
      },
      MuiTextField: { defaultProps: { size: 'small' } },
      MuiFormControl: { defaultProps: { size: 'small' } },
      MuiTab: {
        styleOverrides: { root: { textTransform: 'none', fontWeight: 500, minHeight: 44 } },
      },
      MuiTableCell: {
        styleOverrides: {
          head: ({ theme }) => ({ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.8125rem' }),
          root: ({ theme }) => ({ borderColor: theme.palette.divider }),
        },
      },
      MuiAlert: {
        styleOverrides: { root: { borderRadius: 8 } },
      },
    },
  });
}
