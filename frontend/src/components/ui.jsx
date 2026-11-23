/**
 * Small shared building blocks so every page has the same structure:
 * header → (optional stats) → content, with consistent empty/loading states.
 *
 * A few soft accent colors give the app some life. They're used for icons and
 * small tinted badges only — text and surfaces stay neutral.
 */
import { Link as RouterLink } from 'react-router-dom';
import {
  Box, Typography, Card, CardActionArea, CircularProgress, Snackbar, Alert, Link,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';

export const ACCENTS = {
  indigo: '#6366F1',
  teal: '#14B8A6',
  amber: '#F59E0B',
  violet: '#8B5CF6',
  pink: '#EC4899',
  sky: '#0EA5E9',
  green: '#22C55E',
};

/** A stable accent color per course, so each course always looks the same. */
export function courseColor(code = '') {
  const palette = Object.values(ACCENTS);
  const hash = [...code].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return palette[hash % palette.length];
}

/** An icon in a softly tinted rounded square. Works in light and dark mode. */
export function IconBadge({ icon: Icon, color = ACCENTS.indigo, size = 40, iconSize, sx }) {
  return (
    <Box
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: size >= 40 ? 2.5 : 2,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: alpha(color, 0.14),
        color,
        ...sx,
      }}
    >
      <Icon sx={{ fontSize: iconSize || Math.round(size * 0.55) }} />
    </Box>
  );
}

export function PageHeader({ title, subtitle, action, backTo, backLabel, icon, iconColor }) {
  return (
    <Box sx={{ mb: 4 }}>
      {backTo && (
        <Link
          component={RouterLink}
          to={backTo}
          underline="hover"
          color="text.secondary"
          variant="body2"
          sx={{ display: 'inline-flex', alignItems: 'center', mb: 1 }}
        >
          <ChevronLeftIcon fontSize="small" sx={{ ml: -0.5 }} />
          {backLabel}
        </Link>
      )}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 2,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {icon && <IconBadge icon={icon} color={iconColor} size={48} />}
          <Box>
            <Typography variant="h4" component="h1">{title}</Typography>
            {subtitle && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {subtitle}
              </Typography>
            )}
          </Box>
        </Box>
        {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
      </Box>
    </Box>
  );
}

export function SectionTitle({ children, action }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
      <Typography variant="h6" component="h2">{children}</Typography>
      {action}
    </Box>
  );
}

export function EmptyState({ title, description, action, icon = InboxOutlinedIcon }) {
  return (
    <Box
      sx={{
        py: 6,
        px: 3,
        textAlign: 'center',
        border: '1px dashed',
        borderColor: 'divider',
        borderRadius: 3,
      }}
    >
      <IconBadge icon={icon} color={ACCENTS.indigo} size={52} sx={{ mx: 'auto', mb: 2, borderRadius: '50%' }} />
      <Typography variant="subtitle1">{title}</Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {description}
        </Typography>
      )}
      {action && <Box sx={{ mt: 2 }}>{action}</Box>}
    </Box>
  );
}

export function Loading() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
      <CircularProgress size={28} />
    </Box>
  );
}

/** Temporary confirmation/error message shown at the bottom of the screen. */
export function Toast({ msg, onClose }) {
  return (
    <Snackbar
      open={Boolean(msg.text)}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      <Alert severity={msg.type} variant="filled" onClose={onClose} sx={{ width: '100%' }}>
        {msg.text}
      </Alert>
    </Snackbar>
  );
}

/**
 * Row of number + label tiles. Tiles with onClick become links.
 * Optional per item: icon (MUI icon component) and color (accent).
 */
export function StatGrid({ items }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'repeat(2, 1fr)',
          sm: `repeat(${Math.min(items.length, 3)}, 1fr)`,
          md: `repeat(${items.length}, 1fr)`,
        },
        gap: 2,
        mb: 5,
      }}
    >
      {items.map((item) => {
        const content = (
          <Box sx={{ p: 2.5 }}>
            {item.icon && <IconBadge icon={item.icon} color={item.color} size={36} sx={{ mb: 1.5 }} />}
            <Typography variant="h4" component="div">{item.value}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {item.label}
            </Typography>
          </Box>
        );
        return (
          <Card
            key={item.label}
            sx={{
              transition: 'border-color .15s, transform .15s',
              ...(item.onClick && { '&:hover': { borderColor: item.color || 'primary.main', transform: 'translateY(-2px)' } }),
            }}
          >
            {item.onClick ? (
              <CardActionArea onClick={item.onClick} sx={{ height: '100%' }}>{content}</CardActionArea>
            ) : content}
          </Card>
        );
      })}
    </Box>
  );
}
