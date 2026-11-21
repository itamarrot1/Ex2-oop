import { Box, Typography } from '@mui/material';

/**
 * Renders the simple Markdown produced by the backend (AI feedback & lecture
 * summaries) as readable text instead of raw "###" and "**" characters.
 * Supports headings (#..####), bullet/numbered lists, **bold** and *italic*.
 */
function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

// Drop leading emoji so headings read cleanly.
const stripEmoji = (s) => s.replace(/^[\p{Extended_Pictographic}️\s]+/u, '');

export default function FeedbackText({ text }) {
  if (!text) return null;
  const lines = text.split('\n');

  return (
    <Box sx={{ '& > *:first-of-type': { mt: 0 } }}>
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return null;

        const heading = line.match(/^(#{1,4})\s+(.*)$/);
        if (heading) {
          return (
            <Typography key={i} variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>
              {renderInline(stripEmoji(heading[2]))}
            </Typography>
          );
        }

        const bullet = line.match(/^(?:[-*]|\d+\.)\s+(.*)$/);
        if (bullet) {
          return (
            <Typography key={i} variant="body2" component="div" sx={{ display: 'flex', gap: 1, mb: 0.5, lineHeight: 1.6 }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>•</Box>
              <span>{renderInline(bullet[1])}</span>
            </Typography>
          );
        }

        return (
          <Typography key={i} variant="body2" sx={{ mb: 0.75, lineHeight: 1.6 }}>
            {renderInline(line)}
          </Typography>
        );
      })}
    </Box>
  );
}
