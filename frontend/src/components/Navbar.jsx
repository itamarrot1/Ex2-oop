import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar, Toolbar, Typography, Button, Box, IconButton, Avatar, Menu, MenuItem,
  ListItemIcon, Divider, Drawer, List, ListItemButton, ListItemText,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import LogoutIcon from '@mui/icons-material/Logout';
import SpaceDashboardOutlinedIcon from '@mui/icons-material/SpaceDashboardOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import HowToVoteOutlinedIcon from '@mui/icons-material/HowToVoteOutlined';
import AutoStoriesIcon from '@mui/icons-material/AutoStories';
import ColorModeToggle from './ColorModeToggle';
import { IconBadge } from './ui';

export const NAV_ITEMS = [
  { label: 'Dashboard', path: '/dashboard', icon: SpaceDashboardOutlinedIcon },
  { label: 'Courses', path: '/courses', icon: SchoolOutlinedIcon },
  { label: 'Assignments', path: '/assignments', icon: AssignmentOutlinedIcon },
  { label: 'Submissions', path: '/submissions', icon: TaskAltIcon },
  { label: 'Attendance', path: '/attendance', icon: EventAvailableOutlinedIcon },
  { label: 'Polls', path: '/polls', icon: HowToVoteOutlinedIcon },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (!user) return null;

  // "/courses/5" should still highlight "Courses"
  const isActive = (path) => location.pathname === path || location.pathname.startsWith(`${path}/`);
  const displayName = user.first_name || user.username;
  const roleLabel = user.role === 'lecturer' ? 'Lecturer' : 'Student';

  const go = (path) => {
    setDrawerOpen(false);
    navigate(path);
  };

  const handleLogout = () => {
    setMenuAnchor(null);
    logout();
    navigate('/login');
  };

  return (
    <AppBar
      position="sticky"
      elevation={0}
      color="inherit"
      sx={{ bgcolor: 'background.paper', borderBottom: '1px solid', borderColor: 'divider' }}
    >
      <Toolbar sx={{ gap: 2, px: { xs: 2, md: 4 } }}>
        {/* Mobile: hamburger opens the page list */}
        <IconButton
          edge="start"
          onClick={() => setDrawerOpen(true)}
          sx={{ display: { md: 'none' } }}
          aria-label="Open menu"
        >
          <MenuIcon />
        </IconButton>

        <Box
          onClick={() => navigate('/dashboard')}
          sx={{ display: 'flex', alignItems: 'center', gap: 1.25, cursor: 'pointer', mr: 2 }}
        >
          <IconBadge icon={AutoStoriesIcon} size={32} />
          <Typography variant="subtitle1" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
            Smart Classroom
          </Typography>
        </Box>

        {/* Desktop navigation */}
        <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 0.5, flexGrow: 1 }}>
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.path);
            return (
              <Button
                key={item.path}
                onClick={() => navigate(item.path)}
                color={active ? 'primary' : 'inherit'}
                startIcon={<item.icon sx={{ fontSize: '18px !important' }} />}
                sx={{
                  fontWeight: active ? 600 : 500,
                  color: active ? 'primary.main' : 'text.secondary',
                  bgcolor: active ? 'primary.light' : 'transparent',
                  px: 1.5,
                }}
              >
                {item.label}
              </Button>
            );
          })}
        </Box>

        <Box sx={{ flexGrow: { xs: 1, md: 0 } }} />

        <ColorModeToggle />

        {/* Account menu */}
        <IconButton onClick={(e) => setMenuAnchor(e.currentTarget)} aria-label="Account" sx={{ p: 0.5 }}>
          <Avatar sx={{ width: 32, height: 32, fontSize: '0.875rem', bgcolor: 'primary.main' }}>
            {displayName.charAt(0).toUpperCase()}
          </Avatar>
        </IconButton>
        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={() => setMenuAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        >
          <Box sx={{ px: 2, py: 1 }}>
            <Typography variant="subtitle2">{displayName}</Typography>
            <Typography variant="caption" color="text.secondary">{roleLabel}</Typography>
          </Box>
          <Divider />
          <MenuItem onClick={handleLogout}>
            <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>
            Log out
          </MenuItem>
        </Menu>
      </Toolbar>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <Box sx={{ width: 240, pt: 2 }}>
          <Typography variant="subtitle1" sx={{ px: 2, mb: 1, fontWeight: 700 }}>Smart Classroom</Typography>
          <List>
            {NAV_ITEMS.map((item) => (
              <ListItemButton key={item.path} selected={isActive(item.path)} onClick={() => go(item.path)}>
                <ListItemIcon sx={{ minWidth: 36 }}><item.icon fontSize="small" /></ListItemIcon>
                <ListItemText primary={item.label} />
              </ListItemButton>
            ))}
          </List>
        </Box>
      </Drawer>
    </AppBar>
  );
}
