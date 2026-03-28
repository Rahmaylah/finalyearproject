from django.contrib import admin
from .models import Project, ProjectStudent


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ('title', 'year', 'status', 'is_flagged_duplicate', 'created_at')
    search_fields = ('title', 'objectives')
    list_filter = ('year', 'status', 'is_flagged_duplicate')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(ProjectStudent)
class ProjectStudentAdmin(admin.ModelAdmin):
    list_display = ('student', 'project', 'role', 'joined_at')
    search_fields = ('student__name', 'project__title')
    list_filter = ('role',)
