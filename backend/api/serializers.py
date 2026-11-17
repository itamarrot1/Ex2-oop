from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import (
    Course, StudentCourse, Attendance, Assignment,
    Submission, Poll, PollResponse, LectureSummary,
    Comment, AttendanceSession
)

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'role']
        read_only_fields = ['id']


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'first_name', 'last_name', 'role']

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            role=validated_data.get('role', 'student'),
        )
        return user


class CourseSerializer(serializers.ModelSerializer):
    lecturer_name = serializers.SerializerMethodField()
    student_count = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = ['id', 'name', 'code', 'lecturer', 'lecturer_name', 'student_count', 'created_at']
        read_only_fields = ['id', 'created_at']

    def get_lecturer_name(self, obj):
        return f"{obj.lecturer.first_name} {obj.lecturer.last_name}".strip() or obj.lecturer.username

    def get_student_count(self, obj):
        return obj.studentcourse_set.count()


class StudentCourseSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    course_name = serializers.SerializerMethodField()

    class Meta:
        model = StudentCourse
        fields = ['id', 'student', 'course', 'student_name', 'course_name', 'enrolled_at']

    def get_student_name(self, obj):
        return f"{obj.student.first_name} {obj.student.last_name}".strip() or obj.student.username

    def get_course_name(self, obj):
        return obj.course.name


class AttendanceSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    course_code = serializers.CharField(source='course.code', read_only=True)
    course_name = serializers.CharField(source='course.name', read_only=True)

    class Meta:
        model = Attendance
        fields = ['id', 'course', 'course_code', 'course_name', 'student', 'student_name', 'date', 'status', 'signed_via', 'created_at']
        read_only_fields = ['id', 'created_at']

    def get_student_name(self, obj):
        return f"{obj.student.first_name} {obj.student.last_name}".strip() or obj.student.username


class AssignmentSerializer(serializers.ModelSerializer):
    submission_count = serializers.SerializerMethodField()
    course_code = serializers.CharField(source='course.code', read_only=True)
    course_name = serializers.CharField(source='course.name', read_only=True)

    class Meta:
        model = Assignment
        fields = ['id', 'course', 'course_code', 'course_name', 'title', 'prompt_text', 'due_date', 'created_at', 'submission_count']
        read_only_fields = ['id', 'created_at']

    def get_submission_count(self, obj):
        return obj.submissions.count()


class SubmissionSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    assignment_title = serializers.CharField(source='assignment.title', read_only=True)
    course_code = serializers.CharField(source='assignment.course.code', read_only=True)
    course_name = serializers.CharField(source='assignment.course.name', read_only=True)

    class Meta:
        model = Submission
        fields = ['id', 'assignment', 'assignment_title', 'course_code', 'course_name',
                  'student', 'student_name', 'code_content',
                  'llm_feedback', 'score', 'submitted_at']
        read_only_fields = ['id', 'student', 'submitted_at', 'llm_feedback', 'score']

    def get_student_name(self, obj):
        return f"{obj.student.first_name} {obj.student.last_name}".strip() or obj.student.username


class AnonymousSubmissionSerializer(serializers.ModelSerializer):
    """Serializer that hides student identity for anonymous comparison."""
    class Meta:
        model = Submission
        fields = ['id', 'code_content', 'llm_feedback', 'score', 'submitted_at']
        read_only_fields = ['id', 'submitted_at']


class PollSerializer(serializers.ModelSerializer):
    response_count = serializers.SerializerMethodField()
    results = serializers.SerializerMethodField()
    course_code = serializers.CharField(source='course.code', read_only=True)
    course_name = serializers.CharField(source='course.name', read_only=True)

    class Meta:
        model = Poll
        fields = ['id', 'course', 'course_code', 'course_name', 'question', 'options', 'is_active', 'created_at',
                  'response_count', 'results']
        read_only_fields = ['id', 'created_at']

    def get_response_count(self, obj):
        return obj.responses.count()

    def get_results(self, obj):
        if not obj.options:
            return []
        results = []
        for i, option in enumerate(obj.options):
            count = obj.responses.filter(selected_option=i).count()
            results.append({'option': option, 'count': count})
        return results


class PollResponseSerializer(serializers.ModelSerializer):
    class Meta:
        model = PollResponse
        fields = ['id', 'poll', 'student', 'selected_option', 'created_at']
        read_only_fields = ['id', 'created_at', 'student']


class LectureSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = LectureSummary
        fields = ['id', 'course', 'date', 'ai_summary', 'created_at']
        read_only_fields = ['id', 'created_at']


class CommentSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = ['id', 'course', 'student', 'student_name', 'text', 'is_anonymous', 'created_at']
        read_only_fields = ['id', 'created_at', 'student']

    def get_student_name(self, obj):
        if obj.is_anonymous:
            return 'Anonymous'
        return f"{obj.student.first_name} {obj.student.last_name}".strip() or obj.student.username


class AttendanceSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = AttendanceSession
        fields = ['id', 'course', 'date', 'sound_token', 'is_active', 'created_at', 'expires_at']
        read_only_fields = ['id', 'created_at', 'date', 'sound_token']
