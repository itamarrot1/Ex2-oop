/**
 * Lecturer dashboard: courses with discussion messages the lecturer hasn't read yet.
 * One row per course, in the course's own color, with the latest message as a preview.
 * Opening a course's Discussion tab marks it as read, so the row disappears.
 */
import { Box, Card, Typography, ButtonBase } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import { SectionTitle, IconBadge, courseColor } from './ui';

function timeAgo(iso) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export default function NewMessages({ items, onOpen }) {
  return (
    <Box sx={{ mb: 5 }}>
      <SectionTitle>New in discussions</SectionTitle>
      <Card>
        {items.map((m, idx) => {
          const color = courseColor(m.code);
          return (
            <ButtonBase
              key={m.course_id}
              onClick={() => onOpen(m.course_id)}
              sx={{
                display: 'flex', alignItems: 'center', gap: 2, width: '100%',
                px: { xs: 2, sm: 2.5 }, py: 2, textAlign: 'left',
                borderTop: idx > 0 ? '1px solid' : 'none', borderColor: 'divider',
                transition: 'background-color .15s',
                '&:hover': { bgcolor: alpha(color, 0.06) },
              }}
            >
              <IconBadge icon={ForumOutlinedIcon} color={color} size={40} />

              <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color }}>{m.code}</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>{m.name}</Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" noWrap sx={{ mt: 0.25 }}>
                  <Box component="span" sx={{ color: 'text.primary', fontWeight: 500 }}>{m.latest_author}:</Box>{' '}
                  {m.latest_text}
                </Typography>
              </Box>

              <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                <Box
                  sx={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    minWidth: 24, height: 24, px: 0.75, borderRadius: 12,
                    bgcolor: color, color: '#fff', fontSize: '0.75rem', fontWeight: 700,
                  }}
                  aria-label={`${m.count} new message${m.count === 1 ? '' : 's'}`}
                >
                  {m.count}
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  {timeAgo(m.latest_at)}
                </Typography>
              </Box>

              <ChevronRightIcon sx={{ color: 'text.secondary', display: { xs: 'none', sm: 'block' } }} />
            </ButtonBase>
          );
        })}
      </Card>
    </Box>
  );
}
