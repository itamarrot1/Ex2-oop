import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getCourses, getAvailableCourses, createCourse, selfEnroll
} from '../services/api';
import { useNavigate } from 'react-router-dom';
import {
  Container, Grid, Typography, Box, Card, CardContent,
  Button, Chip, TextField, Dialog, DialogTitle,
  DialogContent, DialogActions, Alert, CircularProgress
} from '@mui/material';
import SchoolIcon from '@mui/icons-material/School';
import AddIcon from '@mui/icons-material/Add';
import HowToRegIcon from '@mui/icons-material/HowToReg';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

export default function CoursesPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [available, setAvailable] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [newCourse, setNewCourse] = useState({ name: '', code: '' });
  const [msg, setMsg] = useState({ text: '', type: 'info' });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const isLecturer = user?.role === 'lecturer';

  const fetchData = async () => {
    try {
      const courseRes = await getCourses();
      setCourses(courseRes.data);
      if (!isLecturer) {
        const availRes = await getAvailableCourses();
        setAvailable(availRes.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showMsg = (text, type = 'info') => {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: '', type: 'info' }), 4000);
  };

  const handleCreate = async () => {
    if (!newCourse.code.trim() || !newCourse.name.trim()) {
      showMsg('Please fill in both course code and name', 'warning');
      return;
    }
    try {
      await createCourse(newCourse);
      setOpenDialog(false);
      setNewCourse({ name: '', code: '' });
      showMsg('Course created successfully!', 'success');
      fetchData();
    } catch (err) {
      showMsg(err.response?.data?.code?.[0] || 'Error creating course', 'error');
    }
  };

  const handleEnroll = async (courseId) => {
    try {
      await selfEnroll(courseId);
      showMsg('Enrolled successfully in course!', 'success');
      fetchData();
    } catch (err) {
      showMsg(err.response?.data?.message || 'Enrollment failed', 'error');
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, pb: 8 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3.5, flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Button
            variant="text"
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate('/dashboard')}
            sx={{ color: 'text.secondary' }}
          >
            Dashboard
          </Button>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#0F172A' }}>
              📚 Course Directory
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isLecturer
                ? 'Manage active courses, classroom rosters, and learning modules'
                : 'Access your enrolled classrooms or register for new semester courses'}
            </Typography>
          </Box>
        </Box>

        {isLecturer && (
          <Button
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            onClick={() => setOpenDialog(true)}
            sx={{ borderRadius: 2.5, px: 3, py: 1 }}
          >
            + Create New Course
          </Button>
        )}
      </Box>

      {msg.text && (
        <Alert severity={msg.type} sx={{ mb: 3, borderRadius: 2 }}>
          {msg.text}
        </Alert>
      )}

      {/* Active / Enrolled Courses */}
      <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', mb: 2 }}>
        {isLecturer ? '🏫 Courses You Teach' : '🎓 My Enrolled Courses'}
      </Typography>

      <Grid container spacing={3} sx={{ mb: 5 }}>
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
                  Interactive classroom with acoustic sound attendance, homework AI review, and live polls.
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
                  ? 'No courses created yet. Click "+ Create New Course" to get started.'
                  : 'You are not enrolled in any courses yet. Browse available courses below to enroll.'}
              </Typography>
            </Card>
          </Grid>
        )}
      </Grid>

      {/* Available courses for students */}
      {!isLecturer && available.length > 0 && (
        <Box sx={{ mt: 4 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', mb: 2 }}>
            ➕ Available Courses to Enroll
          </Typography>
          <Grid container spacing={3}>
            {available.map((course) => (
              <Grid item xs={12} sm={6} md={4} key={course.id}>
                <Card
                  elevation={0}
                  sx={{
                    borderRadius: 3,
                    border: '1px dashed #CBD5E1',
                    bgcolor: '#F8FAFC',
                    p: 3,
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <Box>
                    <Chip label={course.code} size="small" sx={{ fontWeight: 700, mb: 1 }} />
                    <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5, color: '#1E293B' }}>
                      {course.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      Instructor: {course.lecturer_name}
                    </Typography>
                  </Box>

                  <Button
                    variant="contained"
                    color="success"
                    startIcon={<HowToRegIcon />}
                    onClick={() => handleEnroll(course.id)}
                    sx={{ borderRadius: 2 }}
                  >
                    Enroll Now
                  </Button>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      {/* Create Course Dialog (Lecturer) */}
      <Dialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Create New Course</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Course Code"
            margin="normal"
            size="small"
            value={newCourse.code}
            onChange={(e) => setNewCourse({ ...newCourse, code: e.target.value.toUpperCase() })}
            placeholder="e.g. CS102"
          />
          <TextField
            fullWidth
            label="Course Name"
            margin="normal"
            size="small"
            value={newCourse.name}
            onChange={(e) => setNewCourse({ ...newCourse, name: e.target.value })}
            placeholder="e.g. Algorithms and Data Structures"
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate}>
            Create Course
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
