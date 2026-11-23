import { Card, Table, TableHead, TableRow, TableCell, TableBody, TableContainer } from '@mui/material';
import { AttendanceStatusChip } from './StatusChips';
import { EmptyState } from './ui';

export default function AttendanceTable({ records, showStudent, showCourse }) {
  if (records.length === 0) {
    return <EmptyState title="No attendance yet" description="Records will appear here after the first check-in." />;
  }

  return (
    <Card>
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              {showCourse && <TableCell>Course</TableCell>}
              {showStudent && <TableCell>Student</TableCell>}
              <TableCell>Lecture</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Method</TableCell>
              <TableCell align="right">Time</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {records.map((a) => (
              <TableRow key={a.id} hover>
                {showCourse && <TableCell>{a.course_code}</TableCell>}
                {showStudent && <TableCell sx={{ fontWeight: 500 }}>{a.student_name}</TableCell>}
                <TableCell>{a.lecture_number}</TableCell>
                <TableCell>{a.date}</TableCell>
                <TableCell><AttendanceStatusChip status={a.status} /></TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>
                  {a.signed_via === 'sound' ? 'Sound' : 'Manual'}
                </TableCell>
                <TableCell align="right" sx={{ color: 'text.secondary' }}>
                  {new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Card>
  );
}
