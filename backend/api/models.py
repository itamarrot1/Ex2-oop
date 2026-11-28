from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models.signals import post_delete
from django.dispatch import receiver
import json


class User(AbstractUser):
    """Custom user model with role support."""
    ROLE_CHOICES = [
        ('student', 'Student'),
        ('lecturer', 'Lecturer'),
    ]
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default='student')

    class Meta:
        db_table = 'users'

    def __str__(self):
        return f"{self.username} ({self.role})"


class Course(models.Model):
    """A course taught by a lecturer."""
    name = models.CharField(max_length=200)
    code = models.CharField(max_length=20, unique=True)
    lecturer = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='taught_courses',
        limit_choices_to={'role': 'lecturer'}
    )
    students = models.ManyToManyField(
        User,
        through='StudentCourse',
        related_name='enrolled_courses',
        blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'courses'

    def __str__(self):
        return f"{self.code} - {self.name}"


class StudentCourse(models.Model):
    """Many-to-many relationship between students and courses."""
    student = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        limit_choices_to={'role': 'student'}
    )
    course = models.ForeignKey(Course, on_delete=models.CASCADE)
    enrolled_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'student_courses'
        unique_together = ('student', 'course')

    def __str__(self):
        return f"{self.student.username} -> {self.course.code}"


class Lecture(models.Model):
    """A single class meeting of a course. Attendance is taken per lecture."""
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='lectures')
    number = models.PositiveIntegerField()
    date = models.DateField()
    topic = models.CharField(max_length=200, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'lectures'
        unique_together = ('course', 'number')
        ordering = ['-number']

    def __str__(self):
        return f"{self.course.code} - Lecture {self.number}"


class Attendance(models.Model):
    """Attendance record of a student in one lecture."""
    STATUS_CHOICES = [
        ('present', 'Present'),
        ('absent', 'Absent'),
        ('late', 'Late'),
    ]
    lecture = models.ForeignKey(Lecture, on_delete=models.CASCADE, related_name='attendances')
    # course and date are copied from the lecture, so course-wide queries stay simple
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='attendances')
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='attendances')
    date = models.DateField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='present')
    signed_via = models.CharField(
        max_length=20,
        choices=[('sound', 'Sound'), ('manual', 'Manual')],
        default='manual'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'attendance'
        unique_together = ('lecture', 'student')

    def __str__(self):
        return f"{self.student.username} - {self.course.code} - {self.date}"


class Assignment(models.Model):
    """An assignment created by a lecturer for a course."""
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='assignments')
    title = models.CharField(max_length=300)
    prompt_text = models.TextField()
    due_date = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'assignments'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} ({self.course.code})"


class Submission(models.Model):
    """A student's submission for an assignment, with LLM feedback."""
    assignment = models.ForeignKey(Assignment, on_delete=models.CASCADE, related_name='submissions')
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='submissions')
    REVIEW_STATUS_CHOICES = [
        ('pending', 'Pending'),   # saved, AI review not done yet
        ('ready', 'Ready'),       # score + feedback available
        ('failed', 'Failed'),     # AI unavailable; can be retried ("Review again")
    ]
    code_content = models.TextField()
    llm_feedback = models.TextField(blank=True, default='')
    score = models.FloatField(null=True, blank=True)
    review_status = models.CharField(max_length=10, choices=REVIEW_STATUS_CHOICES, default='pending')
    review_error = models.TextField(blank=True, default='')
    # True once the lecturer changed the score/feedback; the AI won't overwrite it
    edited_by_lecturer = models.BooleanField(default=False)
    submitted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'submissions'
        unique_together = ('assignment', 'student')

    def __str__(self):
        return f"{self.student.username} - {self.assignment.title}"


class SubmissionFile(models.Model):
    """A file (PDF / Word) attached to a submission, in addition to or instead of typed text."""
    submission = models.ForeignKey(Submission, on_delete=models.CASCADE, related_name='files')
    file = models.FileField(upload_to='submissions/%Y/%m/')
    original_name = models.CharField(max_length=255)
    size = models.PositiveIntegerField()
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'submission_files'
        ordering = ['id']

    def __str__(self):
        return self.original_name


class AssignmentFile(models.Model):
    """A file (PDF / Word) the lecturer attached to an assignment: instructions, a worksheet, etc."""
    assignment = models.ForeignKey(Assignment, on_delete=models.CASCADE, related_name='files')
    file = models.FileField(upload_to='assignments/%Y/%m/')
    original_name = models.CharField(max_length=255)
    size = models.PositiveIntegerField()
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'assignment_files'
        ordering = ['id']

    def __str__(self):
        return self.original_name


@receiver(post_delete, sender=AssignmentFile)
@receiver(post_delete, sender=SubmissionFile)
def _delete_stored_file(sender, instance, **kwargs):
    """Remove the file from disk when its row is deleted (also on cascade deletes)."""
    if instance.file:
        instance.file.delete(save=False)


class Poll(models.Model):
    """A poll created by a lecturer during class."""
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='polls')
    question = models.TextField()
    options = models.JSONField(default=list)  # List of option strings
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'polls'
        ordering = ['-created_at']

    def __str__(self):
        return f"Poll: {self.question[:50]}"


class PollResponse(models.Model):
    """A student's response to a poll."""
    poll = models.ForeignKey(Poll, on_delete=models.CASCADE, related_name='responses')
    student = models.ForeignKey(User, on_delete=models.CASCADE)
    selected_option = models.IntegerField()  # Index of the selected option
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'poll_responses'
        unique_together = ('poll', 'student')


class LectureSummary(models.Model):
    """
    AI-generated summary of one lecture, created from an uploaded recording.
    A lecture may have several (e.g. after re-uploading); the newest is the current one.
    """
    STATUS_CHOICES = [
        ('processing', 'Processing'),
        ('ready', 'Ready'),
        ('failed', 'Failed'),
    ]
    lecture = models.ForeignKey('Lecture', on_delete=models.CASCADE, related_name='summaries')
    # course and date are copied from the lecture
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='summaries')
    date = models.DateField()
    ai_summary = models.TextField(blank=True, default='')
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='processing')
    error = models.TextField(blank=True, default='')
    source_name = models.CharField(max_length=255, blank=True, default='')  # uploaded file name
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lecture_summaries'
        ordering = ['-created_at']

    def __str__(self):
        return f"Summary: {self.course.code} - {self.date}"


class Comment(models.Model):
    """Comments/suggestions from students (real-time or offline)."""
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='comments')
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='comments')
    text = models.TextField()
    is_anonymous = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'comments'
        ordering = ['-created_at']

    def __str__(self):
        return f"Comment by {self.student.username}"


class DiscussionSeen(models.Model):
    """When a user last opened a course's discussion — messages after this are "new" for them."""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='discussions_seen')
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='discussion_seen_by')
    seen_at = models.DateTimeField()

    class Meta:
        db_table = 'discussion_seen'
        unique_together = ('user', 'course')


class AttendanceSession(models.Model):
    """An attendance session initiated by a lecturer with a unique sound code."""
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='attendance_sessions')
    # Null only for sessions created before lectures existed
    lecture = models.ForeignKey(
        Lecture, on_delete=models.CASCADE, related_name='sessions', null=True, blank=True
    )
    date = models.DateField(auto_now_add=True)
    sound_token = models.CharField(max_length=64, unique=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()

    class Meta:
        db_table = 'attendance_sessions'

    def __str__(self):
        return f"Session: {self.course.code} - {self.date}"
