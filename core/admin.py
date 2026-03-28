from django.contrib import admin
from .models import DuplicateFlag, MentorAssignment, AdminSettings


@admin.register(DuplicateFlag)
class DuplicateFlagAdmin(admin.ModelAdmin):
    list_display = ('project', 'matched_project', 'similarity_score', 'admin_action', 'created_at')
    search_fields = ('project__title', 'matched_project__title')
    list_filter = ('admin_action', 'similarity_score')
    readonly_fields = ('created_at',)


@admin.register(MentorAssignment)
class MentorAssignmentAdmin(admin.ModelAdmin):
    list_display = ('project', 'mentor', 'assignment_type', 'assigned_at')
    search_fields = ('project__title', 'mentor__name')
    list_filter = ('assignment_type',)
    readonly_fields = ('assigned_at',)


@admin.register(AdminSettings)
class AdminSettingsAdmin(admin.ModelAdmin):
    list_display = ('setting_key', 'setting_value', 'updated_at')
    search_fields = ('setting_key',)
    readonly_fields = ('updated_at',)
