import { Card, CardActionArea, Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import { IconBadge, courseColor } from './ui';

/**
 * A course tile with its own soft color (stable per course code).
 * If `onClick` is given the whole card is clickable;
 * otherwise an optional `action` (e.g. an Enroll button) is shown at the bottom.
 */
export default function CourseCard({ course, isLecturer, onClick, action }) {
  const color = courseColor(course.code);
  const MetaIcon = isLecturer ? PeopleOutlineIcon : PersonOutlineIcon;
  const meta = isLecturer ? `${course.student_count || 0} students` : course.lecturer_name;

  const body = (
    <Box sx={{ p: 2.5, width: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
        <IconBadge icon={MenuBookOutlinedIcon} color={color} size={40} />
        <Typography variant="overline" sx={{ color }}>{course.code}</Typography>
      </Box>
      <Typography variant="subtitle1" sx={{ lineHeight: 1.35 }}>{course.name}</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 1, color: 'text.secondary' }}>
        <MetaIcon sx={{ fontSize: 16 }} />
        <Typography variant="body2" sx={{ color: 'inherit' }}>{meta}</Typography>
      </Box>
    </Box>
  );

  return (
    <Card
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        // A thin strip of the course color along the top
        borderTop: '3px solid',
        borderTopColor: alpha(color, 0.7),
        transition: 'transform .15s, border-color .15s',
        ...(onClick && { '&:hover': { transform: 'translateY(-2px)', borderColor: alpha(color, 0.5), borderTopColor: color } }),
      }}
    >
      {onClick ? (
        <CardActionArea onClick={onClick} sx={{ height: '100%', alignItems: 'flex-start' }}>
          {body}
        </CardActionArea>
      ) : (
        <>
          <Box sx={{ flexGrow: 1 }}>{body}</Box>
          {action && <Box sx={{ px: 2.5, pb: 2.5 }}>{action}</Box>}
        </>
      )}
    </Card>
  );
}
