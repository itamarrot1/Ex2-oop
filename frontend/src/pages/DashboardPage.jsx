import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getDashboard, getCourses } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { Grid, Button } from '@mui/material';
import { PageHeader, SectionTitle, EmptyState, Loading, StatGrid, ACCENTS } from '../components/ui';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import HowToVoteOutlinedIcon from '@mui/icons-material/HowToVoteOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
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

  // Each tile gets its own soft accent color and icon (same colors as the page headers)
  const courses_ = { icon: SchoolOutlinedIcon, color: ACCENTS.indigo, onClick: go('/courses') };
  const assignments_ = { icon: AssignmentOutlinedIcon, color: ACCENTS.amber, onClick: go('/assignments') };
  const submissions_ = { icon: TaskAltIcon, color: ACCENTS.violet, onClick: go('/submissions') };
  const attendance_ = { icon: EventAvailableOutlinedIcon, color: ACCENTS.teal, onClick: go('/attendance') };
  const polls_ = { icon: HowToVoteOutlinedIcon, color: ACCENTS.pink, onClick: go('/polls') };

  const statItems = isLecturer
    ? [
        { ...courses_, label: 'Courses', value: stats?.total_courses ?? 0 },
        { ...attendance_, label: 'Students', value: stats?.total_students ?? 0, icon: GroupsOutlinedIcon },
        { ...assignments_, label: 'Assignments', value: stats?.total_assignments ?? 0 },
        { ...submissions_, label: 'Submissions', value: stats?.total_submissions ?? 0 },
        { ...polls_, label: 'Open polls', value: stats?.active_polls ?? 0 },
      ]
    : [
        { ...courses_, label: 'Courses', value: stats?.enrolled_courses ?? 0 },
        { ...assignments_, label: 'Assignments', value: stats?.total_assignments ?? 0 },
        { ...submissions_, label: 'Submitted', value: stats?.my_submissions ?? 0 },
        { ...attendance_, label: 'Days present', value: stats?.attendance_count ?? 0 },
        { ...polls_, label: 'Open polls', value: stats?.active_polls ?? 0 },
      ];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <PageHeader
        title={`${greeting}, ${user?.first_name || user?.username} 👋`}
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
