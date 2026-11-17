"""
Seed script to populate the database with demo data.
Run: python manage.py shell < seed_data.py
"""
import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'smart_classroom.settings')
django.setup()

from api.models import User, Course, StudentCourse, Assignment

# Create lecturer
lecturer, _ = User.objects.get_or_create(
    username='lecturer1',
    defaults={
        'role': 'lecturer',
        'first_name': 'Dr. Sarah',
        'last_name': 'Cohen',
        'email': 'sarah@university.ac.il',
    }
)
lecturer.set_password('password123')
lecturer.save()

# Create students
students = []
student_data = [
    ('student1', 'Itamar', 'Levi', 'itamar@student.ac.il'),
    ('student2', 'Noa', 'Shapira', 'noa@student.ac.il'),
    ('student3', 'Amit', 'Goldberg', 'amit@student.ac.il'),
    ('student4', 'Maya', 'Ben-David', 'maya@student.ac.il'),
    ('student5', 'Omer', 'Friedman', 'omer@student.ac.il'),
]

for uname, first, last, email in student_data:
    s, _ = User.objects.get_or_create(
        username=uname,
        defaults={
            'role': 'student',
            'first_name': first,
            'last_name': last,
            'email': email,
        }
    )
    s.set_password('password123')
    s.save()
    students.append(s)

# Create courses
course1, _ = Course.objects.get_or_create(
    code='I2SE',
    defaults={
        'name': 'Introduction to Software Engineering',
        'lecturer': lecturer,
    }
)

course2, _ = Course.objects.get_or_create(
    code='OOP101',
    defaults={
        'name': 'Object Oriented Programming',
        'lecturer': lecturer,
    }
)

# Enroll students
for s in students:
    StudentCourse.objects.get_or_create(student=s, course=course1)
    if s.username in ['student1', 'student2', 'student3']:
        StudentCourse.objects.get_or_create(student=s, course=course2)

# Create sample assignments
Assignment.objects.get_or_create(
    course=course1,
    title='Ex1: Design Patterns',
    defaults={'prompt_text': 'Implement at least 3 design patterns in a small project. Include UML diagrams.'}
)

Assignment.objects.get_or_create(
    course=course1,
    title='Ex2: Web-based Teaching Tool',
    defaults={'prompt_text': 'Design an end-to-end web application for teaching in class.'}
)

Assignment.objects.get_or_create(
    course=course2,
    title='Lab 1: Classes and Objects',
    defaults={'prompt_text': 'Create a class hierarchy for a library management system.'}
)

print("✅ Seed data created successfully!")
print(f"  Lecturer: lecturer1 / password123")
print(f"  Students: student1-student5 / password123")
print(f"  Courses: {course1.code}, {course2.code}")
