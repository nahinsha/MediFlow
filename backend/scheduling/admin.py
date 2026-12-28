from django.contrib import admin
from .models import DoctorSchedule, ScheduleException

@admin.register(DoctorSchedule)
class DoctorScheduleAdmin(admin.ModelAdmin):
    list_display = ("doctor", "doctor_branch", "day_of_week", "start_time", "end_time", "is_active")
    list_filter = ("day_of_week", "is_active")

@admin.register(ScheduleException)
class ScheduleExceptionAdmin(admin.ModelAdmin):
    list_display = ("doctor_branch", "exception_date", "exception_type", "start_time", "end_time")
    list_filter = ("exception_type",)
