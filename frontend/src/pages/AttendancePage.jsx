import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getAttendance, downloadAttendanceCSV, getCourses } from '../services/api';
import { useNavigate } from 'react-router-dom';
import {
  Container, Typography, Box, Card, CardContent, Button,
  Chip, Grid, Table, TableHead, TableRow, TableCell, TableBody,
  CircularProgress, Alert, Paper
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DownloadIcon from '@mui/icons-material/Download';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

export default function AttendancePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isLecturer = user?.role === 'lecturer';

  const [attendance, setAttendance] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getAttendance(), getCourses()])
      .then(([attRes, courseRes]) => {
        setAttendance(attRes.data);
        setCourses(courseRes.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const total = attendance.length;
  const presentCount = attendance.filter((a) => a.status === 'present').length;
  const lateCount = attendance.filter((a) => a.status === 'late').length;
  const soundSignedCount = attendance.filter((a) => a.signed_via === 'sound').length;
  const attendanceRate = total > 0 ? Math.round(((presentCount + lateCount * 0.5) / total) * 100) : 100;

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, pb: 8 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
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
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#0F172A' }}>
              📋 Attendance Records
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isLecturer
                ? 'Comprehensive attendance roster across all your courses'
                : 'Your personal attendance history and verification status'}
            </Typography>
          </Box>
        </Box>

        {isLecturer && courses.length > 0 && (
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={() => downloadAttendanceCSV(courses[0].id, courses[0].code)}
          >
            Download Attendance (.csv)
          </Button>
        )}
      </Box>

      {/* Metric Cards */}
      <Grid container spacing={2.5} sx={{ mb: 4 }}>
        <Grid item xs={6} sm={3}>
          <Card sx={{ p: 2, borderRadius: 3, border: '1px solid #E2E8F0', textAlign: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              {isLecturer ? 'Total Check-ins' : 'Attendance Rate'}
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#10B981', mt: 0.5 }}>
              {isLecturer ? total : `${attendanceRate}%`}
            </Typography>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ p: 2, borderRadius: 3, border: '1px solid #E2E8F0', textAlign: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              Present Days
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#4F46E5', mt: 0.5 }}>
              {presentCount}
            </Typography>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ p: 2, borderRadius: 3, border: '1px solid #E2E8F0', textAlign: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              Late Sessions
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#F59E0B', mt: 0.5 }}>
              {lateCount}
            </Typography>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card sx={{ p: 2, borderRadius: 3, border: '1px solid #E2E8F0', textAlign: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              Acoustic Sound Signs
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#7C3AED', mt: 0.5 }}>
              {soundSignedCount}
            </Typography>
          </Card>
        </Grid>
      </Grid>

      {/* Records Table */}
      <Paper
        elevation={0}
        sx={{
          borderRadius: 3,
          border: '1px solid #E2E8F0',
          overflow: 'hidden',
        }}
      >
        <Box sx={{ p: 2.5, bgcolor: '#FAFAFA', borderBottom: '1px solid #E2E8F0' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Session History Log ({attendance.length} Total)
          </Typography>
        </Box>

        {attendance.length === 0 ? (
          <Box sx={{ p: 6, textAlign: 'center' }}>
            <CheckCircleIcon sx={{ fontSize: 48, color: '#CBD5E1', mb: 1 }} />
            <Typography color="text.secondary">No attendance recorded yet.</Typography>
          </Box>
        ) : (
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
                {isLecturer && <TableCell sx={{ fontWeight: 700 }}>Student</TableCell>}
                <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Verification Method</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Recorded Time</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {attendance.map((a) => (
                <TableRow key={a.id} hover>
                  <TableCell>
                    <Chip
                      label={a.course_code || 'Course'}
                      size="small"
                      sx={{ fontWeight: 700, bgcolor: '#EEF2FF', color: '#4F46E5' }}
                    />
                  </TableCell>
                  {isLecturer && (
                    <TableCell sx={{ fontWeight: 600, color: '#1E293B' }}>
                      {a.student_name}
                    </TableCell>
                  )}
                  <TableCell>{a.date}</TableCell>
                  <TableCell>
                    <Chip
                      label={a.status.toUpperCase()}
                      size="small"
                      color={a.status === 'present' ? 'success' : a.status === 'late' ? 'warning' : 'error'}
                      sx={{ fontWeight: 700 }}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      icon={a.signed_via === 'sound' ? <VolumeUpIcon sx={{ fontSize: '1rem !important' }} /> : undefined}
                      label={a.signed_via === 'sound' ? 'Acoustic Sound' : 'Manual'}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell color="text.secondary">
                    {new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>
    </Container>
  );
}
