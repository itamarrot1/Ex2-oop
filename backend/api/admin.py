from django.contrib import admin
from .models import (
    User, Course, StudentCourse, Attendance,
    Assignment, Submission, Poll, PollResponse,
    LectureSummary, Comment, AttendanceSession, Lecture
)

@admin.register(Lecture)
class LectureAdmin(admin.ModelAdmin):
    list_display = ['course', 'number', 'date', 'topic']
    list_filter = ['course']

@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ['username', 'email', 'role', 'first_name', 'last_name']
    list_filter = ['role']
    search_fields = ['username', 'email']

@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ['code', 'name', 'lecturer']
    search_fields = ['code', 'name']

@admin.register(StudentCourse)
class StudentCourseAdmin(admin.ModelAdmin):
    list_display = ['student', 'course', 'enrolled_at']

@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ['student', 'course', 'lecture', 'date', 'status', 'signed_via']
    list_filter = ['status', 'signed_via', 'date']

@admin.register(Assignment)
class AssignmentAdmin(admin.ModelAdmin):
    list_display = ['title', 'course', 'due_date', 'created_at']

@admin.register(Submission)
class SubmissionAdmin(admin.ModelAdmin):
    list_display = ['student', 'assignment', 'score', 'submitted_at']

@admin.register(Poll)
class PollAdmin(admin.ModelAdmin):
    list_display = ['question', 'course', 'is_active', 'created_at']

@admin.register(PollResponse)
class PollResponseAdmin(admin.ModelAdmin):
    list_display = ['poll', 'student', 'selected_option']

@admin.register(LectureSummary)
class LectureSummaryAdmin(admin.ModelAdmin):
    list_display = ['course', 'date']

@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ['student', 'course', 'is_anonymous', 'created_at']

@admin.register(AttendanceSession)
class AttendanceSessionAdmin(admin.ModelAdmin):
    list_display = ['course', 'sound_token', 'is_active', 'created_at', 'expires_at']
