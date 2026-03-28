from django.contrib import admin
from .models import Appointment


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ('mentor', 'student', 'start_time', 'end_time', 'status')
    search_fields = ('mentor__name', 'student__name', 'project__title')
    list_filter = ('status', 'start_time')
    readonly_fields = ('created_at', 'updated_at')
