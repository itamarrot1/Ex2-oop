import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getCourses, getAvailableCourses, createCourse, selfEnroll } from '../services/api';
import { useNavigate } from 'react-router-dom';
import {
  Grid, Box, Button, TextField, Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { PageHeader, SectionTitle, EmptyState, Loading, Toast, ACCENTS } from '../components/ui';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import CourseCard from '../components/CourseCard';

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
      showMsg('Course created', 'success');
      fetchData();
    } catch (err) {
      // Show the server's actual reason, e.g. {"code": ["course with this code already exists."]}
      const data = err.response?.data;
      const firstError = data && typeof data === 'object' ? Object.values(data).flat()[0] : null;
      showMsg(firstError || 'Error creating course', 'error');
    }
  };

  const handleEnroll = async (courseId) => {
    try {
      await selfEnroll(courseId);
      showMsg('You joined the course', 'success');
      fetchData();
    } catch (err) {
      showMsg(err.response?.data?.message || 'Enrollment failed', 'error');
    }
  };

  if (loading) return <Loading />;

  return (
    <>
      <PageHeader
        title="Courses"
        icon={SchoolOutlinedIcon}
        iconColor={ACCENTS.indigo}
        subtitle={isLecturer ? 'Courses you teach.' : 'Your courses and courses you can join.'}
        action={isLecturer && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenDialog(true)}>
            New course
          </Button>
        )}
      />

      {!isLecturer && <SectionTitle>Enrolled</SectionTitle>}

      {courses.length === 0 ? (
        <EmptyState
          title="No courses yet"
          description={isLecturer ? 'Create your first course to get started.' : 'Pick a course below to join it.'}
        />
      ) : (
        <Grid container spacing={2}>
          {courses.map((course) => (
            <Grid key={course.id} size={{ xs: 12, sm: 6, md: 4 }}>
              <CourseCard
                course={course}
                isLecturer={isLecturer}
                onClick={() => navigate(`/courses/${course.id}`)}
              />
            </Grid>
          ))}
        </Grid>
      )}

      {!isLecturer && available.length > 0 && (
        <Box sx={{ mt: 5 }}>
          <SectionTitle>Available to join</SectionTitle>
          <Grid container spacing={2}>
            {available.map((course) => (
              <Grid key={course.id} size={{ xs: 12, sm: 6, md: 4 }}>
                <CourseCard
                  course={course}
                  action={
                    <Button variant="outlined" size="small" onClick={() => handleEnroll(course.id)}>
                      Join course
                    </Button>
                  }
                />
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="xs">
        <DialogTitle>New course</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Course code"
            margin="normal"
            value={newCourse.code}
            onChange={(e) => setNewCourse({ ...newCourse, code: e.target.value.toUpperCase() })}
            placeholder="e.g. CS102"
          />
          <TextField
            fullWidth
            label="Course name"
            margin="normal"
            value={newCourse.name}
            onChange={(e) => setNewCourse({ ...newCourse, name: e.target.value })}
            placeholder="e.g. Algorithms and Data Structures"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)} color="inherit">Cancel</Button>
          <Button variant="contained" onClick={handleCreate}>Create</Button>
        </DialogActions>
      </Dialog>

      <Toast msg={msg} onClose={() => setMsg({ text: '', type: 'info' })} />
    </>
  );
}
