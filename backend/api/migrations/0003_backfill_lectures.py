"""
Existing attendance records have no lecture. For every (course, date) that has
records, create a lecture (numbered 1, 2, ... by date within the course) and
attach those records to it.
"""
from django.db import migrations


def create_lectures_from_dates(apps, schema_editor):
    Attendance = apps.get_model('api', 'Attendance')
    Lecture = apps.get_model('api', 'Lecture')

    pairs = (
        Attendance.objects.filter(lecture__isnull=True)
        .values_list('course_id', 'date')
        .distinct()
        .order_by('course_id', 'date')
    )
    for course_id, day in pairs:
        last = Lecture.objects.filter(course_id=course_id).order_by('-number').first()
        lecture = Lecture.objects.create(
            course_id=course_id,
            number=(last.number + 1) if last else 1,
            date=day,
        )
        Attendance.objects.filter(course_id=course_id, date=day, lecture__isnull=True).update(lecture=lecture)


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0002_lecture'),
    ]

    operations = [
        migrations.RunPython(create_lectures_from_dates, migrations.RunPython.noop),
    ]
