from django.contrib import admin

from .models import Mentor, Student

@admin.register(Mentor)
class MentorAdmin(admin.ModelAdmin):
    list_display = ('name', 'email', 'department', 'is_admin', 'max_students')
    search_fields = ('name', 'email', 'department')


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = ('name', 'email', 'registration_number', 'course_id', 'mentor')
    search_fields = ('name', 'email', 'registration_number', 'course_id')
