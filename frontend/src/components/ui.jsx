/**
 * Small shared building blocks so every page has the same structure:
 * header → (optional stats) → content, with consistent empty/loading states.
 */
import { Link as RouterLink } from 'react-router-dom';
import {
  Box, Typography, Card, CardActionArea, CircularProgress, Snackbar, Alert, Link,
} from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';

export function PageHeader({ title, subtitle, action, backTo, backLabel }) {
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
        <Box>
          <Typography variant="h4" component="h1">{title}</Typography>
          {subtitle && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {subtitle}
            </Typography>
          )}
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

export function EmptyState({ title, description, action }) {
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

/** Row of plain number + label tiles. Tiles with onClick become links. */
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
            <Typography variant="h4" component="div">{item.value}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {item.label}
            </Typography>
          </Box>
        );
        return (
          <Card key={item.label}>
            {item.onClick ? (
              <CardActionArea onClick={item.onClick} sx={{ height: '100%' }}>{content}</CardActionArea>
            ) : content}
          </Card>
        );
      })}
    </Box>
  );
}
