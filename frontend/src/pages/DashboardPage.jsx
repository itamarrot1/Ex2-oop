import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getDashboard, getCourses } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { Grid, Button, Box } from '@mui/material';
import { PageHeader, SectionTitle, EmptyState, Loading, StatGrid, ACCENTS } from '../components/ui';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import HowToVoteOutlinedIcon from '@mui/icons-material/HowToVoteOutlined';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import AttendanceByCourse from '../components/AttendanceByCourse';
import NewMessages from '../components/NewMessages';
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
  const assignments_ = { icon: AssignmentOutlinedIcon, color: ACCENTS.amber, onClick: go('/assignments') };
  const submissions_ = { icon: TaskAltIcon, color: ACCENTS.violet, onClick: go('/submissions') };
  const polls_ = { icon: HowToVoteOutlinedIcon, color: ACCENTS.pink, onClick: go('/polls') };

  const newMessages = stats?.new_messages || [];
  const statItems = isLecturer
    ? [
        // Courses are listed below, and students matter per course, so those tiles were dropped
        {
          icon: ForumOutlinedIcon,
          color: ACCENTS.sky,
          label: 'New messages',
          value: stats?.new_messages_total ?? 0,
          // Opens the course with the most recent new message
          onClick: newMessages.length ? go(`/courses/${newMessages[0].course_id}?tab=discussion`) : undefined,
        },
        { ...assignments_, label: 'Assignments', value: stats?.total_assignments ?? 0 },
        { ...submissions_, label: 'Submissions', value: stats?.total_submissions ?? 0 },
        { ...polls_, label: 'Open polls', value: stats?.active_polls ?? 0 },
      ]
    : [
        // Courses are listed below and attendance has its own chart, so students get just these three
        { ...assignments_, label: 'Assignments', value: stats?.total_assignments ?? 0 },
        { ...submissions_, label: 'Submitted', value: stats?.my_submissions ?? 0 },
        { ...polls_, label: 'Open polls', value: stats?.active_polls ?? 0 },
      ];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const showAttendance = !isLecturer && stats?.attendance_by_course?.length > 0;
  const coursesSection = <CoursesSection courses={courses} isLecturer={isLecturer} go={go} />;

  return (
    <>
      <PageHeader
        title={`${greeting}, ${user?.first_name || user?.username} 👋`}
        subtitle="Here's an overview of your classes."
      />

      {showAttendance ? (
        // Student: tiles + courses on the left, a compact attendance card on the right.
        // On phones it stacks: tiles → attendance → courses.
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 320px' },
            columnGap: 3,
            alignItems: 'start',
          }}
        >
          <Box sx={{ gridColumn: { md: 1 }, gridRow: { md: 1 } }}>
            <StatGrid items={statItems} />
          </Box>
          <AttendanceByCourse
            rows={stats.attendance_by_course}
            onOpen={(courseId) => navigate(`/courses/${courseId}?tab=attendance`)}
            sx={{ gridColumn: { md: 2 }, gridRow: { md: '1 / span 2' }, mb: { xs: 5, md: 0 }, position: { md: 'sticky' }, top: { md: 88 } }}
          />
          <Box sx={{ gridColumn: { md: 1 }, gridRow: { md: 2 }, minWidth: 0 }}>{coursesSection}</Box>
        </Box>
      ) : (
        <>
          <StatGrid items={statItems} />
          {isLecturer && newMessages.length > 0 && (
            <NewMessages
              items={newMessages}
              onOpen={(courseId) => navigate(`/courses/${courseId}?tab=discussion`)}
            />
          )}
          {coursesSection}
        </>
      )}
    </>
  );
}

function CoursesSection({ courses, isLecturer, go }) {
  return (
    <>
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
