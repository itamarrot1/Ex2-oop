import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getDashboard, getCourses } from '../services/api';
import { useNavigate } from 'react-router-dom';
import {
  Container, Grid, Card, CardContent, Typography, Box,
  Button, Chip, CircularProgress, CardActionArea
} from '@mui/material';
import SchoolIcon from '@mui/icons-material/School';
import PeopleIcon from '@mui/icons-material/People';
import AssignmentIcon from '@mui/icons-material/Assignment';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PollIcon from '@mui/icons-material/Poll';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([getDashboard(), getCourses()])
      .then(([statsRes, coursesRes]) => {
        setStats(statsRes.data);
        setCourses(coursesRes.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  const isLecturer = user?.role === 'lecturer';

  // Interactive Stat Cards mapped to their respective destination routes
  const statCards = isLecturer
    ? [
        {
          icon: <SchoolIcon sx={{ fontSize: 28 }} />,
          label: 'My Courses',
          value: stats?.total_courses ?? 0,
          color: '#4F46E5',
          bg: '#EEF2FF',
          path: '/courses',
          desc: 'Manage courses & student rosters',
        },
        {
          icon: <PeopleIcon sx={{ fontSize: 28 }} />,
          label: 'Attendance Roster',
          value: stats?.total_students ?? 0,
          color: '#059669',
          bg: '#ECFDF5',
          path: '/attendance',
          desc: 'Attendance logs & spreadsheet export',
        },
        {
          icon: <AssignmentIcon sx={{ fontSize: 28 }} />,
          label: 'Assignments',
          value: stats?.total_assignments ?? 0,
          color: '#D97706',
          bg: '#FFFBEB',
          path: '/assignments',
          desc: 'Published homework & prompts',
        },
        {
          icon: <CheckCircleIcon sx={{ fontSize: 28 }} />,
          label: 'Submissions',
          value: stats?.total_submissions ?? 0,
          color: '#7C3AED',
          bg: '#F5F3FF',
          path: '/submissions',
          desc: 'Student code & AI grading',
        },
        {
          icon: <PollIcon sx={{ fontSize: 28 }} />,
          label: 'Live Polls',
          value: stats?.active_polls ?? 0,
          color: '#DC2626',
          bg: '#FEF2F2',
          path: '/polls',
          desc: 'Quick comprehension checks',
        },
      ]
    : [
        {
          icon: <SchoolIcon sx={{ fontSize: 28 }} />,
          label: 'Enrolled Courses',
          value: stats?.enrolled_courses ?? 0,
          color: '#4F46E5',
          bg: '#EEF2FF',
          path: '/courses',
          desc: 'View my active enrolled classes',
        },
        {
          icon: <AssignmentIcon sx={{ fontSize: 28 }} />,
          label: 'Open Assignments',
          value: stats?.total_assignments ?? 0,
          color: '#D97706',
          bg: '#FFFBEB',
          path: '/assignments',
          desc: 'Submit code & get AI deep review',
        },
        {
          icon: <CheckCircleIcon sx={{ fontSize: 28 }} />,
          label: 'My Submissions',
          value: stats?.my_submissions ?? 0,
          color: '#7C3AED',
          bg: '#F5F3FF',
          path: '/submissions',
          desc: 'Grades, feedback & rubric scores',
        },
        {
          icon: <CheckCircleIcon sx={{ fontSize: 28 }} />,
          label: 'Days Present',
          value: stats?.attendance_count ?? 0,
          color: '#059669',
          bg: '#ECFDF5',
          path: '/attendance',
          desc: 'Acoustic sound check-in history',
        },
        {
          icon: <PollIcon sx={{ fontSize: 28 }} />,
          label: 'Active Polls',
          value: stats?.active_polls ?? 0,
          color: '#DC2626',
          bg: '#FEF2F2',
          path: '/polls',
          desc: 'Participate & vote in class polls',
        },
      ];

  return (
    <Container maxWidth="lg" sx={{ mt: 4, pb: 8 }}>
      {/* Modern Hero Greeting */}
      <Box
        sx={{
          mb: 4,
          p: 3.5,
          borderRadius: 4,
          background: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 50%, #4338CA 100%)',
          color: '#FFFFFF',
          boxShadow: '0 10px 25px -5px rgba(49, 46, 129, 0.3)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 2,
        }}
      >
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
            <Typography variant="h4" sx={{ fontWeight: 800 }}>
              Welcome back, {user?.first_name || user?.username}!
            </Typography>
            <Chip
              label={isLecturer ? 'Teacher Portal' : 'Student Portal'}
              sx={{
                bgcolor: 'rgba(255,255,255,0.2)',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '0.75rem',
                backdropFilter: 'blur(8px)',
              }}
            />
          </Box>
          <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.85)', maxWidth: 600 }}>
            {isLecturer
              ? 'Manage interactive lectures, broadcast acoustic attendance, launch live polls, and review AI homework assessments.'
              : 'Sign in to class via sound, submit code for instant AI critique, and benchmark anonymously against peer work.'}
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Button
            variant="contained"
            onClick={() => navigate('/courses')}
            sx={{
              bgcolor: '#FFFFFF',
              color: '#312E81',
              fontWeight: 700,
              borderRadius: 2.5,
              px: 3,
              '&:hover': { bgcolor: '#F1F5F9' },
            }}
          >
            Open Courses
          </Button>
        </Box>
      </Box>

      {/* Interactive Stat Cards Grid (Clicking navigates to relevant page!) */}
      <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', mb: 2 }}>
        📌 Quick Metrics & Navigation (Click any subject to open)
      </Typography>

      <Grid container spacing={2.5} sx={{ mb: 5 }}>
        {statCards.map((card, i) => (
          <Grid item xs={12} sm={6} md={4} lg={2.4} key={i}>
            <Card
              elevation={0}
              sx={{
                borderRadius: 3,
                border: '1px solid #E2E8F0',
                transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: '0 12px 20px -5px rgba(0,0,0,0.08)',
                  borderColor: card.color,
                },
                overflow: 'hidden',
                height: '100%',
              }}
            >
              <CardActionArea
                onClick={() => navigate(card.path)}
                sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between' }}
              >
                <Box sx={{ width: '100%' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Box
                      sx={{
                        p: 1.2,
                        borderRadius: 2,
                        bgcolor: card.bg,
                        color: card.color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {card.icon}
                    </Box>
                    <ArrowForwardIcon sx={{ fontSize: 16, color: '#94A3B8' }} />
                  </Box>

                  <Typography variant="h3" sx={{ fontWeight: 800, color: '#0F172A', mb: 0.5, textAlign: 'center' }}>
                        {card.value}
                  </Typography>

                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#334155' }}>
                    {card.label}
                  </Typography>

                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    {card.desc}
                  </Typography>
                </Box>

                <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: card.color }}>
                    View Details
                  </Typography>
                  <ArrowForwardIcon sx={{ fontSize: 13, color: card.color }} />
                </Box>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Courses Section */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, color: '#0F172A' }}>
            {isLecturer ? '🏫 Courses You Teach' : '📚 My Enrolled Courses'}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Select a course to view sound attendance, assignments, and interactive discussions
          </Typography>
        </Box>

        <Button
          variant="outlined"
          onClick={() => navigate('/courses')}
          sx={{ borderRadius: 2, fontWeight: 600 }}
        >
          {isLecturer ? 'Manage Courses' : 'Browse All Courses'}
        </Button>
      </Box>

      <Grid container spacing={3}>
        {courses.map((course) => (
          <Grid item xs={12} sm={6} md={4} key={course.id}>
            <Card
              elevation={0}
              sx={{
                borderRadius: 3,
                border: '1px solid #E2E8F0',
                transition: 'all 0.2s ease',
                '&:hover': {
                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.06)',
                  borderColor: '#4F46E5',
                },
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                height: '100%',
              }}
            >
              <CardContent sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                  <Chip
                    label={course.code}
                    sx={{
                      fontWeight: 800,
                      bgcolor: '#EEF2FF',
                      color: '#4F46E5',
                      borderRadius: 1.5,
                    }}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    {isLecturer ? `${course.student_count || 0} students` : `Instructor: ${course.lecturer_name}`}
                  </Typography>
                </Box>

                <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', mb: 1 }}>
                  {course.name}
                </Typography>

                <Typography variant="body2" color="text.secondary">
                  Active semester course with acoustic attendance & AI-assisted homework grading.
                </Typography>
              </CardContent>

              <Box sx={{ p: 2, pt: 0, px: 3, pb: 2.5 }}>
                <Button
                  fullWidth
                  variant="contained"
                  onClick={() => navigate(`/courses/${course.id}`)}
                  sx={{
                    borderRadius: 2,
                    fontWeight: 600,
                    bgcolor: '#4F46E5',
                    '&:hover': { bgcolor: '#4338CA' },
                  }}
                >
                  Enter Course Room
                </Button>
              </Box>
            </Card>
          </Grid>
        ))}

        {courses.length === 0 && (
          <Grid item xs={12}>
            <Card sx={{ p: 6, textAlign: 'center', borderRadius: 3, bgcolor: '#F8FAFC' }}>
              <SchoolIcon sx={{ fontSize: 50, color: '#94A3B8', mb: 1 }} />
              <Typography color="text.secondary">
                {isLecturer
                  ? 'No courses created yet. Click "Manage Courses" to set up your first class.'
                  : 'You are not enrolled in any courses yet. Click "Browse All Courses" to join.'}
              </Typography>
            </Card>
          </Grid>
        )}
      </Grid>
    </Container>
  );
}
