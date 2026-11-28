import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getAssignments, createAssignment, updateAssignment, deleteAssignment, deleteAssignmentFile,
  createSubmission, compareSubmissions,
  getCourses,
} from '../services/api';
import { useNavigate } from 'react-router-dom';
import { Box, Button, ToggleButtonGroup, ToggleButton } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { PageHeader, EmptyState, Loading, Toast, ACCENTS } from '../components/ui';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import AssignmentCard from '../components/AssignmentCard';
import {
  SubmitSolutionDialog, ComparisonDialog, CreateAssignmentDialog, toDateTimeInput,
} from '../components/AssignmentDialogs';

export default function AssignmentsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isLecturer = user?.role === 'lecturer';

  const [assignments, setAssignments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [msg, setMsg] = useState({ text: '', type: 'info' });

  // Submit modal
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissionText, setSubmissionText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [openSubmitDialog, setOpenSubmitDialog] = useState(false);

  // Compare modal
  const [comparison, setComparison] = useState(null);

  // Create assignment modal (lecturer)
  const [openCreateDialog, setOpenCreateDialog] = useState(false);
  const [newAssignment, setNewAssignment] = useState({
    course: '', title: '', prompt_text: '', due_date: '',
  });

  // Edit assignment modal (lecturer): { id, title, prompt_text, due_date } or null
  const [editingAssignment, setEditingAssignment] = useState(null);

  const fetchData = async () => {
    try {
      const [assignRes, courseRes] = await Promise.all([getAssignments(), getCourses()]);
      setAssignments(assignRes.data);
      setCourses(courseRes.data);
      if (courseRes.data.length > 0 && !newAssignment.course) {
        setNewAssignment((prev) => ({ ...prev, course: courseRes.data[0].id }));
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

  const handleSubmitCode = async (files = []) => {
    if ((!submissionText.trim() && !files.length) || !selectedAssignment) return;
    setIsSubmitting(true);
    try {
      const res = await createSubmission({
        assignment: selectedAssignment.id,
        code_content: submissionText,
      }, files);
      if (res.data.review_status === 'ready') {
        showMsg(`Submitted. Score: ${res.data.score}/100. See the feedback in Submissions.`, 'success');
      } else {
        showMsg('Submitted. The AI review isn\'t available right now; use "Review again" in Submissions.', 'warning');
      }
      setOpenSubmitDialog(false);
      setSubmissionText('');
      fetchData();
    } catch (err) {
      showMsg(err.response?.data?.detail || err.response?.data?.error || 'Submission failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenCompare = async (assignmentId) => {
    try {
      const res = await compareSubmissions(assignmentId);
      setComparison(res.data);
    } catch (err) {
      showMsg(err.response?.data?.error || 'Submit your solution first to see the class comparison', 'warning');
    }
  };

  const handleCreateAssignment = async (files = []) => {
    if (!newAssignment.title.trim() || !newAssignment.course) {
      showMsg('Please fill in course and title', 'warning');
      return;
    }
    try {
      await createAssignment({ ...newAssignment, due_date: newAssignment.due_date || null }, files);
      showMsg('Assignment published', 'success');
      setOpenCreateDialog(false);
      setNewAssignment({ course: courses[0]?.id || '', title: '', prompt_text: '', due_date: '' });
      fetchData();
    } catch (err) {
      showMsg(err.response?.data?.detail || 'Failed to create assignment', 'error');
    }
  };

  const handleSaveEdit = async (files = []) => {
    const { id, title, prompt_text, due_date } = editingAssignment;
    try {
      await updateAssignment(id, { title, prompt_text, due_date: due_date || null }, files);
      showMsg('Assignment updated', 'success');
      setEditingAssignment(null);
      fetchData();
    } catch (err) {
      showMsg(err.response?.data?.detail || 'Could not update the assignment', 'error');
    }
  };

  // Removing an already-saved instructions file happens right away (not on Save)
  const handleRemoveAssignmentFile = async (file) => {
    try {
      await deleteAssignmentFile(editingAssignment.id, file.id);
      setEditingAssignment((prev) => ({ ...prev, files: prev.files.filter((f) => f.id !== file.id) }));
      fetchData();
    } catch (err) {
      showMsg('Could not remove the file', 'error');
    }
  };

  const handleDeleteAssignment = async (assignment) => {
    try {
      await deleteAssignment(assignment.id);
      setAssignments((prev) => prev.filter((a) => a.id !== assignment.id));
      showMsg('Assignment deleted', 'success');
    } catch (err) {
      showMsg(err.response?.data?.detail || 'Could not delete the assignment', 'error');
    }
  };

  const filteredAssignments = assignments.filter((a) => {
    if (filter === 'upcoming') return !a.due_date || new Date(a.due_date) > new Date();
    return true;
  });

  if (loading) return <Loading />;

  return (
    <>
      <PageHeader
        title="Assignments"
        icon={AssignmentOutlinedIcon}
        iconColor={ACCENTS.amber}
        subtitle={isLecturer ? 'Assignments across all your courses.' : 'Homework from all your courses.'}
        action={isLecturer && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenCreateDialog(true)}>
            New assignment
          </Button>
        )}
      />

      <ToggleButtonGroup
        value={filter}
        exclusive
        size="small"
        onChange={(e, v) => v && setFilter(v)}
        sx={{ mb: 3 }}
      >
        <ToggleButton value="all" sx={{ px: 2, textTransform: 'none' }}>All</ToggleButton>
        <ToggleButton value="upcoming" sx={{ px: 2, textTransform: 'none' }}>Upcoming</ToggleButton>
      </ToggleButtonGroup>

      {filteredAssignments.length === 0 ? (
        <EmptyState icon={AssignmentOutlinedIcon} title="No assignments" description="New assignments will show up here." />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {filteredAssignments.map((a) => (
            <AssignmentCard
              key={a.id}
              assignment={a}
              isLecturer={isLecturer}
              showCourse
              onSubmit={(assignment) => {
                setSelectedAssignment(assignment);
                setOpenSubmitDialog(true);
              }}
              onInspect={(assignment) => navigate(`/courses/${assignment.course}?tab=assignments`)}
              onCompare={handleOpenCompare}
              onEdit={(assignment) => setEditingAssignment({
                id: assignment.id,
                title: assignment.title,
                prompt_text: assignment.prompt_text,
                due_date: toDateTimeInput(assignment.due_date),
                files: assignment.files || [],
              })}
              onDelete={handleDeleteAssignment}
            />
          ))}
        </Box>
      )}

      <SubmitSolutionDialog
        open={openSubmitDialog}
        assignment={selectedAssignment}
        value={submissionText}
        onChange={setSubmissionText}
        onClose={() => setOpenSubmitDialog(false)}
        onSubmit={handleSubmitCode}
        submitting={isSubmitting}
      />

      <ComparisonDialog comparison={comparison} onClose={() => setComparison(null)} />

      <CreateAssignmentDialog
        open={openCreateDialog}
        value={newAssignment}
        onChange={setNewAssignment}
        onClose={() => setOpenCreateDialog(false)}
        onSubmit={handleCreateAssignment}
        courses={courses}
      />

      {editingAssignment && (
        <CreateAssignmentDialog
          open
          editing
          value={editingAssignment}
          onChange={setEditingAssignment}
          onClose={() => setEditingAssignment(null)}
          onSubmit={handleSaveEdit}
          existingFiles={editingAssignment.files}
          onRemoveExistingFile={handleRemoveAssignmentFile}
        />
      )}

      <Toast msg={msg} onClose={() => setMsg({ text: '', type: 'info' })} />
    </>
  );
}
