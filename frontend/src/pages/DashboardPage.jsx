import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getDashboard, getCourses } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { Grid, Button } from '@mui/material';
import { PageHeader, SectionTitle, EmptyState, Loading, StatGrid } from '../components/ui';
import CourseCard from '../components/CourseCard';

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

  if (loading) return <Loading />;

  const isLecturer = user?.role === 'lecturer';
  const go = (path) => () => navigate(path);

  const statItems = isLecturer
    ? [
        { label: 'Courses', value: stats?.total_courses ?? 0, onClick: go('/courses') },
        { label: 'Students', value: stats?.total_students ?? 0, onClick: go('/attendance') },
        { label: 'Assignments', value: stats?.total_assignments ?? 0, onClick: go('/assignments') },
        { label: 'Submissions', value: stats?.total_submissions ?? 0, onClick: go('/submissions') },
        { label: 'Open polls', value: stats?.active_polls ?? 0, onClick: go('/polls') },
      ]
    : [
        { label: 'Courses', value: stats?.enrolled_courses ?? 0, onClick: go('/courses') },
        { label: 'Assignments', value: stats?.total_assignments ?? 0, onClick: go('/assignments') },
        { label: 'Submitted', value: stats?.my_submissions ?? 0, onClick: go('/submissions') },
        { label: 'Days present', value: stats?.attendance_count ?? 0, onClick: go('/attendance') },
        { label: 'Open polls', value: stats?.active_polls ?? 0, onClick: go('/polls') },
      ];

  return (
    <>
      <PageHeader
        title={`Hi, ${user?.first_name || user?.username}`}
        subtitle="Here's an overview of your classes."
      />

      <StatGrid items={statItems} />

      <SectionTitle
        action={courses.length > 0 && (
          <Button size="small" onClick={go('/courses')}>View all</Button>
        )}
      >
        {isLecturer ? 'Courses you teach' : 'Your courses'}
      </SectionTitle>

      {courses.length === 0 ? (
        <EmptyState
          title="No courses yet"
          description={isLecturer ? 'Create your first course to get started.' : 'Join a course to see it here.'}
          action={
            <Button variant="contained" onClick={go('/courses')}>
              {isLecturer ? 'Create a course' : 'Browse courses'}
            </Button>
          }
        />
      ) : (
        <Grid container spacing={2}>
          {courses.map((course) => (
            <Grid key={course.id} size={{ xs: 12, sm: 6, md: 4 }}>
              <CourseCard course={course} isLecturer={isLecturer} onClick={go(`/courses/${course.id}`)} />
            </Grid>
          ))}
        </Grid>
      )}
    </>
  );
}
