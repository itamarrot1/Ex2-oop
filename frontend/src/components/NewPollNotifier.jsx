/**
 * Students only: watches for newly opened polls in any of their courses and
 * shows a banner ("New poll in I2SE") that takes them straight to it.
 * No banner if they're already looking at that course's polls.
 */
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Snackbar, Alert, Button, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useAuth } from '../context/AuthContext';
import { getPolls } from '../services/api';
import usePolling from '../hooks/usePolling';

function isViewingPolls(location, courseId) {
  if (location.pathname === '/polls') return true;
  const params = new URLSearchParams(location.search);
  return location.pathname === `/courses/${courseId}` && params.get('tab') === 'polls';
}

export default function NewPollNotifier() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isStudent = user?.role === 'student';

  // Poll IDs this browser has already seen. null = not loaded yet, so polls that
  // existed before the student opened the app don't trigger a banner.
  const knownIds = useRef(null);
  const [newPoll, setNewPoll] = useState(null);

  const check = () => getPolls()
    .then(({ data }) => {
      if (knownIds.current === null) {
        knownIds.current = new Set(data.map((p) => p.id));
        return;
      }
      const fresh = data.filter((p) => p.is_active && !knownIds.current.has(p.id));
      data.forEach((p) => knownIds.current.add(p.id));
      if (fresh.length === 0) return;

      const latest = fresh.reduce((a, b) => (b.id > a.id ? b : a));
      if (!isViewingPolls(location, latest.course)) setNewPoll(latest);
    })
    .catch(() => {});

  // Start fresh whenever a different user signs in
  useEffect(() => {
    knownIds.current = null;
    setNewPoll(null);
    if (isStudent) check();
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  usePolling(check, 4000, isStudent);

  // Hide the banner once the student opens the polls themselves
  useEffect(() => {
    if (newPoll && isViewingPolls(location, newPoll.course)) setNewPoll(null);
  }, [location, newPoll]);

  const openPoll = () => {
    navigate(`/courses/${newPoll.course}?tab=polls`);
    setNewPoll(null);
  };

  return (
    <Snackbar
      open={Boolean(newPoll)}
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      sx={{ top: { xs: 64, sm: 76 } }}
    >
      <Alert
        severity="info"
        variant="filled"
        onClick={openPoll}
        sx={{ cursor: 'pointer', alignItems: 'center' }}
        action={
          <>
            <Button color="inherit" size="small" onClick={(e) => { e.stopPropagation(); openPoll(); }}>
              Open
            </Button>
            <IconButton
              color="inherit"
              size="small"
              aria-label="Dismiss"
              onClick={(e) => { e.stopPropagation(); setNewPoll(null); }}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </>
        }
      >
        New poll in {newPoll?.course_code}: {newPoll?.question}
      </Alert>
    </Snackbar>
  );
}
