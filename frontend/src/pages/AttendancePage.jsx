import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getAttendance, downloadAttendanceCSV, getCourses } from '../services/api';
import { Button, Menu, MenuItem } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import { PageHeader, Loading, StatGrid, ACCENTS } from '../components/ui';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import ScheduleIcon from '@mui/icons-material/Schedule';
import GraphicEqIcon from '@mui/icons-material/GraphicEq';
import InsightsIcon from '@mui/icons-material/Insights';
import AttendanceTable from '../components/AttendanceTable';

export default function AttendancePage() {
  const { user } = useAuth();
  const isLecturer = user?.role === 'lecturer';

  const [attendance, setAttendance] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportAnchor, setExportAnchor] = useState(null);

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

  // One course → download directly. Several → let the lecturer pick.
  const handleExportClick = (e) => {
    if (courses.length === 1) downloadAttendanceCSV(courses[0].id, courses[0].code);
    else setExportAnchor(e.currentTarget);
  };

  if (loading) return <Loading />;

  return (
    <>
      <PageHeader
        title="Attendance"
        icon={EventAvailableOutlinedIcon}
        iconColor={ACCENTS.teal}
        subtitle={isLecturer ? 'Check-ins across all your courses.' : 'Your attendance history.'}
        action={isLecturer && courses.length > 0 && (
          <>
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={handleExportClick}>
              Export CSV
            </Button>
            <Menu anchorEl={exportAnchor} open={Boolean(exportAnchor)} onClose={() => setExportAnchor(null)}>
              {courses.map((c) => (
                <MenuItem
                  key={c.id}
                  onClick={() => {
                    setExportAnchor(null);
                    downloadAttendanceCSV(c.id, c.code);
                  }}
                >
                  {c.code} — {c.name}
                </MenuItem>
              ))}
            </Menu>
          </>
        )}
      />

      <StatGrid
        items={[
          isLecturer
            ? { label: 'Check-ins', value: total, icon: InsightsIcon, color: ACCENTS.indigo }
            : { label: 'Attendance rate', value: `${attendanceRate}%`, icon: InsightsIcon, color: ACCENTS.indigo },
          { label: 'Present', value: presentCount, icon: CheckCircleOutlineIcon, color: ACCENTS.green },
          { label: 'Late', value: lateCount, icon: ScheduleIcon, color: ACCENTS.amber },
          { label: 'Signed by sound', value: soundSignedCount, icon: GraphicEqIcon, color: ACCENTS.violet },
        ]}
      />

      <AttendanceTable records={attendance} showCourse showStudent={isLecturer} />
    </>
  );
}
