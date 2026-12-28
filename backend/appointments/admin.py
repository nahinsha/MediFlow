from django.contrib import admin
from .models import Appointment

@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ("id", "patient", "doctor", "doctor_branch", "appointment_date", "start_time", "status")
    list_filter = ("status", "appointment_date")
    search_fields = ("patient__full_name", "doctor__user__name")
