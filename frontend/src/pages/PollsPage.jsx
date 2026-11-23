import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getPolls, createPoll, respondToPoll, getCourses, setPollOpen, deletePoll,
} from '../services/api';
import { Grid, Button } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { PageHeader, EmptyState, Loading, Toast, ACCENTS } from '../components/ui';
import HowToVoteOutlinedIcon from '@mui/icons-material/HowToVoteOutlined';
import usePolling from '../hooks/usePolling';
import PollCard, { CreatePollDialog } from '../components/PollCard';

export default function PollsPage() {
  const { user } = useAuth();
  const isLecturer = user?.role === 'lecturer';

  const [polls, setPolls] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ text: '', type: 'info' });

  // Create poll modal
  const [openCreateDialog, setOpenCreateDialog] = useState(false);
  const [newPoll, setNewPoll] = useState({ course: '', question: '', options: ['', ''] });

  const fetchData = async () => {
    try {
      const [pollsRes, courseRes] = await Promise.all([getPolls(), getCourses()]);
      setPolls(pollsRes.data);
      setCourses(courseRes.data);
      if (courseRes.data.length > 0 && !newPoll.course) {
        setNewPoll((prev) => ({ ...prev, course: courseRes.data[0].id }));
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

  // Live updates: new polls and vote counts appear without a reload
  usePolling(() => getPolls().then((r) => setPolls(r.data)).catch(() => {}), 3000);

  const showMsg = (text, type = 'info') => {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: '', type: 'info' }), 4000);
  };

  const handleVote = async (pollId, optionIdx) => {
    try {
      await respondToPoll(pollId, optionIdx);
      // Show the choice in green right away, before the next refresh
      setPolls((prev) => prev.map((p) => (p.id === pollId ? { ...p, my_vote: optionIdx } : p)));
      showMsg('Your vote was recorded', 'success');
      fetchData();
    } catch (err) {
      showMsg(err.response?.data?.error || 'Failed to submit vote', 'error');
    }
  };

  const handleToggleOpen = async (poll) => {
    try {
      await setPollOpen(poll.id, !poll.is_active);
      showMsg(poll.is_active ? 'Poll closed. No more answers are accepted.' : 'Poll reopened', 'success');
      fetchData();
    } catch (err) {
      showMsg(err.response?.data?.detail || 'Could not update poll', 'error');
    }
  };

  const handleDeletePoll = async (poll) => {
    try {
      await deletePoll(poll.id);
      setPolls((prev) => prev.filter((p) => p.id !== poll.id));
      showMsg('Poll deleted', 'success');
    } catch (err) {
      showMsg(err.response?.data?.detail || 'Could not delete poll', 'error');
    }
  };

  const handleCreatePoll = async () => {
    if (!newPoll.question.trim() || !newPoll.course) {
      showMsg('Please provide a course and question', 'warning');
      return;
    }
    const cleanOptions = newPoll.options.filter((o) => o.trim());
    if (cleanOptions.length < 2) {
      showMsg('Please provide at least 2 options', 'warning');
      return;
    }
    try {
      await createPoll({ course: newPoll.course, question: newPoll.question, options: cleanOptions });
      showMsg('Poll started', 'success');
      setOpenCreateDialog(false);
      setNewPoll({ course: courses[0]?.id || '', question: '', options: ['', ''] });
      fetchData();
    } catch (err) {
      showMsg('Failed to create poll', 'error');
    }
  };

  if (loading) return <Loading />;

  return (
    <>
      <PageHeader
        title="Polls"
        icon={HowToVoteOutlinedIcon}
        iconColor={ACCENTS.pink}
        subtitle={isLecturer ? 'Quick questions to check understanding in class.' : 'Vote in your class polls.'}
        action={isLecturer && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenCreateDialog(true)}>
            New poll
          </Button>
        )}
      />

      {polls.length === 0 ? (
        <EmptyState icon={HowToVoteOutlinedIcon} title="No polls yet" description="Polls from your courses will appear here." />
      ) : (
        <Grid container spacing={2}>
          {polls.map((poll) => (
            <Grid key={poll.id} size={{ xs: 12, md: 6 }}>
              <PollCard
                poll={poll}
                isLecturer={isLecturer}
                showCourse
                onVote={handleVote}
                onToggleOpen={handleToggleOpen}
                onDelete={handleDeletePoll}
              />
            </Grid>
          ))}
        </Grid>
      )}

      <CreatePollDialog
        open={openCreateDialog}
        value={newPoll}
        onChange={setNewPoll}
        onClose={() => setOpenCreateDialog(false)}
        onSubmit={handleCreatePoll}
        courses={courses}
      />

      <Toast msg={msg} onClose={() => setMsg({ text: '', type: 'info' })} />
    </>
  );
}
