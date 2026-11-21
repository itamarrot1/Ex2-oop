import { Card, CardActionArea, Box, Typography } from '@mui/material';

/**
 * A course tile. If `onClick` is given the whole card is clickable;
 * otherwise an optional `action` (e.g. an Enroll button) is shown at the bottom.
 */
export default function CourseCard({ course, isLecturer, onClick, action }) {
  const meta = isLecturer
    ? `${course.student_count || 0} students`
    : course.lecturer_name;

  const body = (
    <Box sx={{ p: 2.5 }}>
      <Typography variant="overline" color="primary">{course.code}</Typography>
      <Typography variant="subtitle1" sx={{ lineHeight: 1.35 }}>{course.name}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{meta}</Typography>
    </Box>
  );

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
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
